const hre = require("hardhat");

async function main() {
  // 1. Dapatkan contract factory
  const SekolahHybrid = await hre.ethers.getContractFactory("SekolahHybrid");

  // 2. Deploy contract
  const contract = await SekolahHybrid.deploy();

  // 3. Tunggu sampai selesai deploy (Hardhat v2 pakai .deployed())
  await contract.deployed();

  // 4. Ambil alamat contract (Hardhat v2 pakai .address)
  console.log(`✅ Kontrak SekolahHybrid di-deploy ke: ${contract.address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});