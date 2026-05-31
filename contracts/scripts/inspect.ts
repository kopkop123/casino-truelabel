import { ethers } from "hardhat";

const CHIP = "0x0D132c20cDe5C9B7713a71869A8C3749cb003fC3";
const CASINO = "0x31041B80204a21F82aF757e58EBb16eEC68458E6";

async function main() {
  const target = process.env.ACCOUNT ?? (await ethers.getSigners())[0].address;

  const chip = await ethers.getContractAt("Chip", CHIP);
  const casino = await ethers.getContractAt("Casino", CASINO);

  const [bal, allowance, ledger, free, minBet, maxBet] = await Promise.all([
    chip.balanceOf(target),
    chip.allowance(target, CASINO),
    casino.balances(target),
    casino.freeBankroll(),
    casino.minBet(),
    casino.maxBet(),
  ]);

  console.log(`account        = ${target}`);
  console.log(`CHIP wallet    = ${ethers.formatEther(bal)}`);
  console.log(`allowance->cas = ${ethers.formatEther(allowance)}`);
  console.log(`casino ledger  = ${ethers.formatEther(ledger)}`);
  console.log(`free bankroll  = ${ethers.formatEther(free)}`);
  console.log(`bet limits     = ${ethers.formatEther(minBet)} .. ${ethers.formatEther(maxBet)}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
