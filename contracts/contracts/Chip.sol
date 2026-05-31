// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title Casino Chip
/// @notice ERC-20 test token used to play the casino. Anyone can mint a fixed
///         amount through a cooldown-gated faucet so reviewers can play freely.
contract Chip is ERC20 {
    uint256 public constant FAUCET_AMOUNT = 1_000 ether;
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    mapping(address => uint256) public lastFaucetAt;

    error FaucetCooldown(uint256 retryAt);

    event FaucetClaimed(address indexed to, uint256 amount);

    /// @param initialBankroll Amount minted to the deployer to seed the casino bankroll.
    constructor(uint256 initialBankroll) ERC20("Casino Chip", "CHIP") {
        if (initialBankroll > 0) {
            _mint(msg.sender, initialBankroll);
        }
    }

    /// @notice Mint FAUCET_AMOUNT to the caller, at most once per FAUCET_COOLDOWN.
    function faucet() external {
        uint256 last = lastFaucetAt[msg.sender];
        if (last != 0) {
            uint256 retryAt = last + FAUCET_COOLDOWN;
            if (block.timestamp < retryAt) revert FaucetCooldown(retryAt);
        }
        lastFaucetAt[msg.sender] = block.timestamp;
        _mint(msg.sender, FAUCET_AMOUNT);
        emit FaucetClaimed(msg.sender, FAUCET_AMOUNT);
    }
}
