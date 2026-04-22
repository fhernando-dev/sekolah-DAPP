const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const { ethers } = require('ethers');
require('dotenv').config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ----- KONEKSI BLOCKCHAIN (HARDHAT LOKAL) -----
const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
const CONTRACT_ADDRESS = '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512'; 

// ABI dari kontrak (copy dari artifacts/contracts/SekolahHybrid.sol/SekolahHybrid.json)
const CONTRACT_ABI = [
  "function tambahGuru(address) external",
  "function simpanHashSiswa(address, bytes32) external",
  "function simpanHashNilai(bytes32, address) external",
  "function verifikasiHashSiswa(address, bytes32) view returns (bool)",
  "function verifikasiHashNilai(bytes32) view returns (bool)",
  "function hashSiswa(address) view returns (bytes32)",
  "event GuruDitambahkan(address indexed)",
  "event SiswaHashDisimpan(address indexed, bytes32)",
  "event NilaiHashDisimpan(bytes32 indexed, address indexed)"
];

const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);

// Fungsi untuk mendapatkan signer (menggunakan private key dari .env)
const getSigner = () => {
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) throw new Error('PRIVATE_KEY tidak di-set di .env');
  return new ethers.Wallet(privateKey, provider);
};

// Fungsi hash (keccak256)
const hashData = (dataString) => {
  return ethers.keccak256(ethers.toUtf8Bytes(dataString));
};

// ----- API ENDPOINTS -----

// 1. Tambah Guru (Admin only)
app.post('/api/guru', async (req, res) => {
  try {
    const { alamat } = req.body;
    const signer = getSigner();
    const contractWithSigner = contract.connect(signer);
    const tx = await contractWithSigner.tambahGuru(alamat);
    await tx.wait();
    res.json({ success: true, txHash: tx.hash });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Tambah Siswa (Admin only, Hybrid)
app.post('/api/siswa', async (req, res) => {
  try {
    const { alamat, nis, nama } = req.body;

    // a. Simpan detail ke PostgreSQL
    const siswa = await prisma.siswa.create({
      data: { alamat, nis, nama }
    });

    // b. Hitung hash & simpan ke Blockchain
    const dataString = `${alamat}:${nis}:${nama}`;
    const hash = hashData(dataString);
    const signer = getSigner();
    const contractWithSigner = contract.connect(signer);
    const tx = await contractWithSigner.simpanHashSiswa(alamat, hash);
    await tx.wait();

    res.json({ success: true, siswa, txHash: tx.hash });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Input Nilai (Guru only, Hybrid)
app.post('/api/nilai', async (req, res) => {
  try {
    const { alamatSiswa, mapel, nilaiAngka } = req.body;
    const timestamp = Math.floor(Date.now() / 1000);
    const idNilai = 'nilai_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    
    // Hitung predikat
    let predikat;
    if (nilaiAngka >= 90) predikat = 'A';
    else if (nilaiAngka >= 80) predikat = 'B';
    else if (nilaiAngka >= 70) predikat = 'C';
    else predikat = 'D';

    // a. Simpan detail ke PostgreSQL
    const nilai = await prisma.nilai.create({
      data: {
        idNilai,
        alamatSiswa,
        mapel,
        nilaiAngka,
        predikat,
        timestamp
      }
    });

    // b. Hitung hash & simpan ke Blockchain
    const dataString = `${idNilai}:${alamatSiswa}:${mapel}:${nilaiAngka}:${timestamp}`;
    const hash = hashData(dataString);
    const signer = getSigner();
    const contractWithSigner = contract.connect(signer);
    const tx = await contractWithSigner.simpanHashNilai(hash, alamatSiswa);
    await tx.wait();

    res.json({ success: true, nilai, txHash: tx.hash });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Lihat Data Siswa + Nilai + Verifikasi (Read only)
app.get('/api/siswa/:alamat', async (req, res) => {
  try {
    const { alamat } = req.params;

    // a. Ambil data dari PostgreSQL
    const siswa = await prisma.siswa.findUnique({
      where: { alamat },
      include: { nilai: true }
    });

    if (!siswa) {
      return res.status(404).json({ error: 'Siswa tidak ditemukan' });
    }

    // b. Verifikasi data siswa dengan Blockchain
    const dataSiswaString = `${siswa.alamat}:${siswa.nis}:${siswa.nama}`;
    const hashSiswaOffchain = hashData(dataSiswaString);
    const isValidSiswa = await contract.verifikasiHashSiswa(alamat, hashSiswaOffchain);

    // c. Verifikasi setiap nilai dengan Blockchain
    const nilaiDenganVerifikasi = await Promise.all(siswa.nilai.map(async (n) => {
      const dataNilaiString = `${n.idNilai}:${n.alamatSiswa}:${n.mapel}:${n.nilaiAngka}:${n.timestamp}`;
      const hashNilaiOffchain = hashData(dataNilaiString);
      const isValidNilai = await contract.verifikasiHashNilai(hashNilaiOffchain);
      return {
        idNilai: n.idNilai,
        mapel: n.mapel,
        nilaiAngka: n.nilaiAngka,
        predikat: n.predikat,
        timestamp: n.timestamp,
        isValid: isValidNilai
      };
    }));

    res.json({
      siswa: {
        alamat: siswa.alamat,
        nis: siswa.nis,
        nama: siswa.nama,
        aktif: siswa.aktif,
        isValid: isValidSiswa
      },
      nilai: nilaiDenganVerifikasi
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Endpoint tambahan: cek status guru
app.get('/api/guru/:alamat', async (req, res) => {
  try {
    const { alamat } = req.params;
    const status = await contract.isGuru(alamat);
    res.json({ alamat, isGuru: status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Backend API berjalan di http://localhost:${PORT}`);
});