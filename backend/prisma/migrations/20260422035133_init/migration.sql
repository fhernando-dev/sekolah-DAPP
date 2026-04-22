-- CreateTable
CREATE TABLE "siswa" (
    "id" SERIAL NOT NULL,
    "alamat" VARCHAR(42) NOT NULL,
    "nis" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "siswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nilai" (
    "id" TEXT NOT NULL,
    "idNilai" TEXT NOT NULL,
    "alamatSiswa" VARCHAR(42) NOT NULL,
    "mapel" TEXT NOT NULL,
    "nilaiAngka" INTEGER NOT NULL,
    "predikat" TEXT NOT NULL,
    "timestamp" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nilai_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "siswa_alamat_key" ON "siswa"("alamat");

-- CreateIndex
CREATE UNIQUE INDEX "nilai_idNilai_key" ON "nilai"("idNilai");

-- AddForeignKey
ALTER TABLE "nilai" ADD CONSTRAINT "nilai_alamatSiswa_fkey" FOREIGN KEY ("alamatSiswa") REFERENCES "siswa"("alamat") ON DELETE RESTRICT ON UPDATE CASCADE;
