import { ethers, network } from "hardhat";

async function main() {
  const block = await ethers.provider.getBlockNumber();
  const [signer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(signer.address);
  console.log(`OK network=${network.name} block=${block}`);
  console.log(`deployer=${signer.address} balanceETH=${ethers.formatEther(balance)}`);
}

main().catch((e) => {
  console.error("RPC CHECK FAILED:", (e as Error).message);
  process.exitCode = 1;
});
