import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "MATIC");

  const minterAddress = process.env.MINTER_ADDRESS || deployer.address;

  const BioLToken = await ethers.getContractFactory("BioLToken");
  const token = await BioLToken.deploy(minterAddress);
  await token.waitForDeployment();

  const address = await token.getAddress();
  console.log("✅ BioLToken deployed to:", address);
  console.log("   Minter (backend wallet):", minterAddress);
  console.log("\nAjoute dans backend/.env :");
  console.log(`BIOL_CONTRACT_ADDRESS=${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
