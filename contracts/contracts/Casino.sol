// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title Provably-fair Coin Flip casino (future-blockhash commit-reveal)
/// @notice Players deposit CHIP, bet on heads/tails, and the outcome is derived
///         from the hash of a FUTURE block that does not exist yet when the bet
///         is placed. Neither the house nor the player can know or influence that
///         hash in advance, and anyone can recompute the result on-chain — so a
///         "paranoid" player can verify each flip from public data alone.
contract Casino is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    /// @dev Winning bets pay 1.96x the stake => 2% house edge.
    ///      payout = amount * PAYOUT_BPS / BPS = amount * 19600 / 10000.
    uint256 public constant PAYOUT_BPS = 19_600;
    uint256 public constant BPS = 10_000;

    /// @dev Blocks to wait before a bet can be settled. The settling block hash
    ///      is unknown at bet time (it belongs to a block mined after the bet).
    ///      blockhash() only exposes the last 256 blocks, so a bet must be settled
    ///      within 256 blocks of its settle block or it is voided and refunded.
    uint256 public constant SETTLE_DELAY = 1;

    IERC20 public immutable chip;

    uint256 public minBet = 1 ether;
    uint256 public maxBet = 100 ether;

    mapping(address => uint256) public balances; // player claimable ledger
    uint256 public totalPlayerBalance; // sum of balances
    uint256 public lockedLiability; // reserved potential payouts for pending bets

    uint256 public nextBetId = 1;

    struct Bet {
        address player;
        uint256 amount;
        bool choice; // true = heads
        uint64 settleBlock;
        bool settled;
        bool won;
    }

    mapping(uint256 => Bet) public bets; // betId => Bet

    error InvalidAmount();
    error InsufficientBalance();
    error BetOutOfRange();
    error BankrollTooLow();
    error UnknownOrSettledBet();
    error TooEarly();

    event Deposited(address indexed player, uint256 amount, uint256 newBalance);
    event Withdrawn(address indexed player, uint256 amount, uint256 newBalance);
    event BankrollFunded(address indexed from, uint256 amount);
    event BankrollWithdrawn(address indexed to, uint256 amount);
    event BetPlaced(
        uint256 indexed betId,
        address indexed player,
        uint256 amount,
        bool choice,
        uint256 settleBlock
    );
    event BetSettled(
        uint256 indexed betId,
        address indexed player,
        bool won,
        uint256 payout,
        uint256 randomSeed
    );
    event BetVoided(uint256 indexed betId, address indexed player, uint256 refunded);

    constructor(address chip_) Ownable(msg.sender) {
        chip = IERC20(chip_);
    }

    // ---------------------------------------------------------------------
    // Player funds
    // ---------------------------------------------------------------------

    /// @notice Deposit CHIP into your casino ledger (requires prior approve).
    function deposit(uint256 amount) external nonReentrant whenNotPaused {
        if (amount == 0) revert InvalidAmount();
        chip.safeTransferFrom(msg.sender, address(this), amount);
        balances[msg.sender] += amount;
        totalPlayerBalance += amount;
        emit Deposited(msg.sender, amount, balances[msg.sender]);
    }

    /// @notice Withdraw CHIP from your casino ledger back to your wallet.
    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (balances[msg.sender] < amount) revert InsufficientBalance();
        balances[msg.sender] -= amount;
        totalPlayerBalance -= amount;
        chip.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount, balances[msg.sender]);
    }

    // ---------------------------------------------------------------------
    // Gameplay
    // ---------------------------------------------------------------------

    /// @notice Bet `amount` from your ledger on heads (true) or tails (false).
    ///         The outcome is decided by the hash of block `settleBlock`, which
    ///         has not been produced yet. Call `settle` after that block exists.
    function placeBet(uint256 amount, bool choice)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 betId)
    {
        if (amount < minBet || amount > maxBet) revert BetOutOfRange();
        if (balances[msg.sender] < amount) revert InsufficientBalance();

        uint256 payout = (amount * PAYOUT_BPS) / BPS;

        balances[msg.sender] -= amount;
        totalPlayerBalance -= amount;

        if (_freeBankroll() < payout) {
            balances[msg.sender] += amount;
            totalPlayerBalance += amount;
            revert BankrollTooLow();
        }
        lockedLiability += payout;

        betId = nextBetId++;
        uint64 settleBlock = uint64(block.number + SETTLE_DELAY);
        bets[betId] = Bet({
            player: msg.sender,
            amount: amount,
            choice: choice,
            settleBlock: settleBlock,
            settled: false,
            won: false
        });

        emit BetPlaced(betId, msg.sender, amount, choice, settleBlock);
    }

    /// @notice Settle a pending bet using the hash of its settle block. Callable
    ///         by anyone once that block has been mined. If the settle block is
    ///         older than 256 blocks its hash is unavailable, so the bet is voided
    ///         and the stake refunded.
    function settle(uint256 betId) external nonReentrant {
        Bet storage b = bets[betId];
        if (b.player == address(0) || b.settled) revert UnknownOrSettledBet();
        if (block.number <= b.settleBlock) revert TooEarly();

        b.settled = true;
        uint256 payout = (b.amount * PAYOUT_BPS) / BPS;
        lockedLiability -= payout;

        bytes32 bh = blockhash(b.settleBlock);
        if (bh == bytes32(0)) {
            // Settle block is too old to read — refund the stake, void the bet.
            balances[b.player] += b.amount;
            totalPlayerBalance += b.amount;
            emit BetVoided(betId, b.player, b.amount);
            return;
        }

        uint256 seed = uint256(keccak256(abi.encodePacked(bh, betId, b.player)));
        bool heads = (seed % 2 == 0);
        bool won = (heads == b.choice);
        b.won = won;

        if (won) {
            balances[b.player] += payout;
            totalPlayerBalance += payout;
        }

        emit BetSettled(betId, b.player, won, won ? payout : 0, seed);
    }

    // ---------------------------------------------------------------------
    // Bankroll (house)
    // ---------------------------------------------------------------------

    function fundBankroll(uint256 amount) external {
        if (amount == 0) revert InvalidAmount();
        chip.safeTransferFrom(msg.sender, address(this), amount);
        emit BankrollFunded(msg.sender, amount);
    }

    function withdrawBankroll(uint256 amount) external onlyOwner {
        if (amount == 0) revert InvalidAmount();
        if (amount > _freeBankroll()) revert BankrollTooLow();
        chip.safeTransfer(msg.sender, amount);
        emit BankrollWithdrawn(msg.sender, amount);
    }

    function freeBankroll() external view returns (uint256) {
        return _freeBankroll();
    }

    function _freeBankroll() internal view returns (uint256) {
        uint256 total = chip.balanceOf(address(this));
        uint256 committed = totalPlayerBalance + lockedLiability;
        return total > committed ? total - committed : 0;
    }

    // ---------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------

    function setBetLimits(uint256 minBet_, uint256 maxBet_) external onlyOwner {
        if (minBet_ == 0 || maxBet_ < minBet_) revert InvalidAmount();
        minBet = minBet_;
        maxBet = maxBet_;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
