import { ethers } from "hardhat";

const CHIP = "0x64C2e9B6972e6A9b6b463e8B57AB31a5D91A43f7";
const CASINO = "0x4aA35d53230C5BCdF97734a6E7C28269aE9682aa";

async function main() {
  const [signer] = await ethers.getSigners();
  const chip = await ethers.getContractAt("Chip", CHIP);
  const casino = await ethers.getContractAt("Casino", CASINO);

  const bet = ethers.parseEther("5");
  let ledger = await casino.balances(signer.address);
  if (ledger < bet) {
    const need = ethers.parseEther("50");
    if ((await chip.allowance(signer.address, CASINO)) < need) {
      console.log("approving...");
      await (await chip.approve(CASINO, need)).wait();
    }
    console.log("depositing 50 CHIP...");
    await (await casino.deposit(need)).wait();
    ledger = await casino.balances(signer.address);
  }
  console.log(`ledger before = ${ethers.formatEther(ledger)} CHIP`);

  console.log("placing bet (5 CHIP on heads)...");
  const tx = await casino.placeBet(bet, true);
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
  const betId = ev!.args.betId as bigint;
  const settleBlock = ev!.args.settleBlock as bigint;
  console.log(`betId=${betId} settleBlock=${settleBlock}`);

  console.log("waiting for settle block...");
  for (let i = 0; i < 30; i++) {
    const cur = await ethers.provider.getBlockNumber();
    if (BigInt(cur) > settleBlock) break;
    await new Promise((r) => setTimeout(r, 4000));
  }

  console.log("settling...");
  const st = await casino.settle(betId);
  const sr = await st.wait();
  const sev = sr!.logs
    .map((l) => {
      try {
        return casino.interface.parseLog(l);
      } catch {
        return null;
      }
    })
    .find((e) => e?.name === "BetSettled" || e?.name === "BetVoided");
  console.log(`settled event: ${sev?.name}`, sev?.args);
  const b = await casino.bets(betId);
  console.log(`bet.settled=${b.settled} bet.won=${b.won}`);
  console.log(`ledger after = ${ethers.formatEther(await casino.balances(signer.address))} CHIP`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
