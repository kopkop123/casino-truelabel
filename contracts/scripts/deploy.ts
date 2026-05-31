import { ethers, network, run } from "hardhat";
import * as dotenv from "dotenv";

dotenv.config();

/**
 * Deploys Chip + Casino to the configured network (Sepolia), seeds the house
 * bankroll, and verifies both contracts on Etherscan. Randomness is on-chain
 * (future blockhash), so no Chainlink subscription is required.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Network: ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);

  const initialBankroll = ethers.parseEther("1000000");
  const Chip = await ethers.getContractFactory("Chip");
  const chip = await Chip.deploy(initialBankroll);
  await chip.waitForDeployment();
  const chipAddr = await chip.getAddress();
  console.log(`Chip deployed: ${chipAddr}`);

  const Casino = await ethers.getContractFactory("Casino");
  const casino = await Casino.deploy(chipAddr);
  await casino.waitForDeployment();
  const casinoAddr = await casino.getAddress();
  console.log(`Casino deployed: ${casinoAddr}`);

  const seed = ethers.parseEther("500000");
  await (await chip.approve(casinoAddr, seed)).wait();
  await (await casino.fundBankroll(seed)).wait();
  console.log(`Bankroll seeded with ${ethers.formatEther(seed)} CHIP`);

  const deployBlock = await ethers.provider.getBlockNumber();

  if (network.name !== "hardhat" && network.name !== "localhost") {
    console.log("Waiting before verification...");
    await new Promise((r) => setTimeout(r, 30_000));
    try {
      await run("verify:verify", { address: chipAddr, constructorArguments: [initialBankroll] });
    } catch (e) {
      console.warn("Chip verify failed:", (e as Error).message);
    }
    try {
      await run("verify:verify", { address: casinoAddr, constructorArguments: [chipAddr] });
    } catch (e) {
      console.warn("Casino verify failed:", (e as Error).message);
    }
  }

  console.log("\n=== Put these in web/.env.local ===");
  console.log(`NEXT_PUBLIC_CHIP_ADDRESS=${chipAddr}`);
  console.log(`NEXT_PUBLIC_CASINO_ADDRESS=${casinoAddr}`);
  console.log(`NEXT_PUBLIC_DEPLOY_BLOCK=${deployBlock}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
