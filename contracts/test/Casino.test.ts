import { expect } from "chai";
import { ethers } from "hardhat";
import { mine } from "@nomicfoundation/hardhat-network-helpers";
import { Casino, Chip } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

const ONE = ethers.parseEther("1");

async function placeBetAndGetId(casino: Casino, player: SignerWithAddress, amount: bigint, choice: boolean) {
  const tx = await casino.connect(player).placeBet(amount, choice);
  const rc = await tx.wait();
  const ev = rc!.logs
    .map((l) => {
      try {
        return casino.interface.parseLog(l);
      } catch {
        return null;
      }
    })
    .find((e) => e?.name === "BetPlaced");
  return ev!.args.betId as bigint;
}

describe("Casino (Coin Flip, provably fair via future blockhash)", () => {
  let owner: SignerWithAddress;
  let player: SignerWithAddress;
  let chip: Chip;
  let casino: Casino;

  beforeEach(async () => {
    [owner, player] = await ethers.getSigners();

    chip = await (await ethers.getContractFactory("Chip")).deploy(ethers.parseEther("1000000"));
    casino = await (await ethers.getContractFactory("Casino")).deploy(await chip.getAddress());

    await chip.approve(await casino.getAddress(), ethers.parseEther("500000"));
    await casino.fundBankroll(ethers.parseEther("500000"));

    await chip.transfer(player.address, ethers.parseEther("1000"));
    await chip.connect(player).approve(await casino.getAddress(), ethers.parseEther("1000"));
    await casino.connect(player).deposit(ethers.parseEther("1000"));
  });

  it("faucet mints chips and enforces cooldown", async () => {
    const [, , fresh] = await ethers.getSigners();
    await chip.connect(fresh).faucet();
    expect(await chip.balanceOf(fresh.address)).to.equal(ethers.parseEther("1000"));
    await expect(chip.connect(fresh).faucet()).to.be.revertedWithCustomError(chip, "FaucetCooldown");
  });

  it("deposit and withdraw update the ledger", async () => {
    expect(await casino.balances(player.address)).to.equal(ethers.parseEther("1000"));
    await casino.connect(player).withdraw(ethers.parseEther("400"));
    expect(await casino.balances(player.address)).to.equal(ethers.parseEther("600"));
    expect(await chip.balanceOf(player.address)).to.equal(ethers.parseEther("400"));
  });

  it("reserves the stake while a bet is pending", async () => {
    const bet = ethers.parseEther("10");
    const before = await casino.balances(player.address);
    await placeBetAndGetId(casino, player, bet, true);
    // stake is removed from the ledger until settlement
    expect(await casino.balances(player.address)).to.equal(before - bet);
    expect(await casino.lockedLiability()).to.equal((bet * 19600n) / 10000n);
  });

  it("cannot settle before the settle block", async () => {
    const betId = await placeBetAndGetId(casino, player, ethers.parseEther("10"), true);
    await expect(casino.settle(betId)).to.be.revertedWithCustomError(casino, "TooEarly");
  });

  it("settles a bet and pays 1.96x on a win, nothing on a loss", async () => {
    const bet = ethers.parseEther("10");
    const before = await casino.balances(player.address); // already excludes 0; bet not placed yet
    const betId = await placeBetAndGetId(casino, player, bet, true);
    await mine(3); // pass the settle block

    await expect(casino.settle(betId)).to.emit(casino, "BetSettled");

    const after = await casino.balances(player.address);
    const b = await casino.bets(betId);
    expect(b.settled).to.equal(true);
    if (b.won) {
      expect(after).to.equal(before - bet + (bet * 19600n) / 10000n);
    } else {
      expect(after).to.equal(before - bet);
    }
    // liability released either way
    expect(await casino.lockedLiability()).to.equal(0n);
  });

  it("cannot settle the same bet twice", async () => {
    const betId = await placeBetAndGetId(casino, player, ethers.parseEther("10"), true);
    await mine(3);
    await casino.settle(betId);
    await expect(casino.settle(betId)).to.be.revertedWithCustomError(casino, "UnknownOrSettledBet");
  });

  it("voids and refunds if the settle block is too old (>256 blocks)", async () => {
    const bet = ethers.parseEther("10");
    const before = await casino.balances(player.address);
    const betId = await placeBetAndGetId(casino, player, bet, true);
    await mine(300); // settle block hash no longer available
    await expect(casino.settle(betId)).to.emit(casino, "BetVoided");
    expect(await casino.balances(player.address)).to.equal(before); // stake refunded
  });

  it("rejects bets outside [minBet, maxBet]", async () => {
    await expect(
      casino.connect(player).placeBet(ethers.parseEther("0.5"), true)
    ).to.be.revertedWithCustomError(casino, "BetOutOfRange");
    await expect(
      casino.connect(player).placeBet(ethers.parseEther("101"), true)
    ).to.be.revertedWithCustomError(casino, "BetOutOfRange");
  });

  it("owner cannot withdraw player funds (only free bankroll)", async () => {
    const free = await casino.freeBankroll();
    await expect(casino.withdrawBankroll(free + ONE)).to.be.revertedWithCustomError(
      casino,
      "BankrollTooLow"
    );
  });
});
