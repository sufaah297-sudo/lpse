import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_SCRAPE_HOSTS = new Set([
  'spse.inaproc.id',
  'isb.lkpp.go.id',
  'sirup.lkpp.go.id',
]);

type ProcurementCategory =
  | 'tender'
  | 'non_tender'
  | 'pencatatan_non_tender'
  | 'pencatatan_swakelola'
  | 'pengadaan_darurat';

type ProcurementStatus = 'aktif' | 'evaluasi' | 'selesai' | 'batal';

interface ParsedPackage {
  kodePaket: string;
  namaPaket: string;
  satuanKerja: string;
  kategori: ProcurementCategory;
  jenisPengadaan: string;
  metodePemilihan: string;
  tahunAnggaran: number;
  tahapan: string;
  status: ProcurementStatus;
  pagu: number;
  hps: number;
  nilaiKontrak: number;
  pemenang: string;
  sumberDana: string;
  lokasi: string;
  sumberUrl: string;
  sumberData: 'spse_scraper' | 'html_import' | 'csv_import' | 'verified_catalog';
}

const RAW_SPSE_GRESIK_JSON = [
  {
    'Kode Tender': 10186907000,
    'Nama Paket': 'Belanja Pemeliharaan Alat Angkutan-Alat Angkutan Darat Bermotor-Kendaraan Bermotor Khusus',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pengadaan Barang',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '798,5 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10186907000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10186907000/jadwal',
  },
  {
    'Kode Tender': 10186718000,
    'Nama Paket': 'Belanja Modal Mobil Pemadam Kebakaran',
    'Keterangan': 'Tender Ulang',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pengadaan Barang',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Rp. 4.806.500.000,91',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '4,8 M',
    'Link Pengumuman': '/gresikkab/lelang/10186718000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10186718000/jadwal',
  },
  {
    'Kode Tender': 10185002000,
    'Nama Paket': 'Belanja Modal Mobil Pemadam Kebakaran',
    'Keterangan': 'Tender Gagal',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pengadaan Barang',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Gagal',
    'HPS': '4,8 M',
    'Link Pengumuman': '/gresikkab/lelang/10185002000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10185002000/jadwal',
  },
  {
    'Kode Tender': 10183511000,
    'Nama Paket': 'Belanja Modal Komputer Jaringan',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pengadaan Barang',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Rp. 499.500.000,00',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '660 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10183511000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10183511000/jadwal',
  },
  {
    'Kode Tender': 10183446000,
    'Nama Paket': 'Belanja Pemeliharaan Bangunan Gedung-Bangunan Gedung Tempat Kerja-Bangunan Gedung Kantor',
    'Keterangan': 'Tender Gagal',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Gagal',
    'HPS': '879,8 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10183446000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10183446000/jadwal',
  },
  {
    'Kode Tender': 10180393000,
    'Nama Paket': 'Belanja Pemeliharaan Bangunan Gedung-Bangunan Gedung Tempat Kerja-Bangunan Gedung Kantor',
    'Keterangan': 'Tender Gagal',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Gagal',
    'HPS': '879,9 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10180393000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10180393000/jadwal',
  },
  {
    'Kode Tender': 10179901000,
    'Nama Paket': 'C.1.HSPK.39-Pemeliharaan Gedung Negara Sederhana dengan Pendanaan Biaya Standar (Rehabilitasi Gedung TK ADHYAKSA XXXIII Gresik)',
    'Keterangan': 'Tender Ulang',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2,9 M',
    'Link Pengumuman': '/gresikkab/lelang/10179901000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10179901000/jadwal',
  },
  {
    'Kode Tender': 10173687000,
    'Nama Paket': 'C.1.HSPK.39-Pemeliharaan Gedung Negara Sederhana dengan Pendanaan Biaya Standar (Rehabilitasi Gedung TK ADHYAKSA XXXIII Gresik)',
    'Keterangan': 'Tender Gagal',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender Cepat',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Gagal',
    'HPS': '2,9 M',
    'Link Pengumuman': '/gresikkab/lelang/10173687000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10173687000/jadwal',
  },
  {
    'Kode Tender': 10172379000,
    'Nama Paket': 'Rekonstruksi Jl. Kapten Darmo Sugondo',
    'Keterangan': 'Tender Ulang',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2 M',
    'Link Pengumuman': '/gresikkab/lelang/10172379000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10172379000/jadwal',
  },
  {
    'Kode Tender': 10167599000,
    'Nama Paket': 'Pematangan Lahan Reservoir Kec. Balongpanggang',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '541,3 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10167599000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10167599000/jadwal',
  },
  {
    'Kode Tender': 10167536000,
    'Nama Paket': 'Pematangan Lahan Reservoir Kec. Bungah',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '566,9 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10167536000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10167536000/jadwal',
  },
  {
    'Kode Tender': 10165565000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Jatirembe',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '1,2 M',
    'Link Pengumuman': '/gresikkab/lelang/10165565000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165565000/jadwal',
  },
  {
    'Kode Tender': 10165520000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Klotok - Ganggang',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2,4 M',
    'Link Pengumuman': '/gresikkab/lelang/10165520000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165520000/jadwal',
  },
  {
    'Kode Tender': 10165584000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Gempol - Balongsri',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '4,7 M',
    'Link Pengumuman': '/gresikkab/lelang/10165584000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165584000/jadwal',
  },
  {
    'Kode Tender': 10165525000,
    'Nama Paket': 'Pembangunan Jalan Dapet - Jombangdelik',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '3,2 M',
    'Link Pengumuman': '/gresikkab/lelang/10165525000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165525000/jadwal',
  },
  {
    'Kode Tender': 10165540000,
    'Nama Paket': 'Pembangunan Jalan Cermen - Slempit',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2,1 M',
    'Link Pengumuman': '/gresikkab/lelang/10165540000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165540000/jadwal',
  },
  {
    'Kode Tender': 10165583000,
    'Nama Paket': 'Pembangunan Jalan Munggugianti - Glindah',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '4,7 M',
    'Link Pengumuman': '/gresikkab/lelang/10165583000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165583000/jadwal',
  },
  {
    'Kode Tender': 10165594000,
    'Nama Paket': 'Pembangunan TPT JPD Semampir - Padeg',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '447,6 Jt',
    'Link Pengumuman': '/gresikkab/lelang/10165594000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165594000/jadwal',
  },
  {
    'Kode Tender': 10165569000,
    'Nama Paket': 'Pembangunan Jalan Kedungrukem - Lundo',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2,8 M',
    'Link Pengumuman': '/gresikkab/lelang/10165569000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165569000/jadwal',
  },
  {
    'Kode Tender': 10165528000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Karangsemanding',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '3,3 M',
    'Link Pengumuman': '/gresikkab/lelang/10165528000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165528000/jadwal',
  },
  {
    'Kode Tender': 10165524000,
    'Nama Paket': 'Pembangunan Jalan Klotok - Babatan',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '4,6 M',
    'Link Pengumuman': '/gresikkab/lelang/10165524000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165524000/jadwal',
  },
  {
    'Kode Tender': 10165521000,
    'Nama Paket': 'Rekonstruksi Jl. Kapten Darmo Sugondo',
    'Keterangan': 'Tender Gagal',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Gagal',
    'HPS': '2 M',
    'Link Pengumuman': '/gresikkab/lelang/10165521000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165521000/jadwal',
  },
  {
    'Kode Tender': 10165582000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Karangankidul - Pacuh',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '3,5 M',
    'Link Pengumuman': '/gresikkab/lelang/10165582000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165582000/jadwal',
  },
  {
    'Kode Tender': 10165517000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Ngasin - Pinggir - Dohoagung',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2,5 M',
    'Link Pengumuman': '/gresikkab/lelang/10165517000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165517000/jadwal',
  },
  {
    'Kode Tender': 10165566000,
    'Nama Paket': 'Pembangunan Betonisasi Jalan Poros Desa Bulurejo - Bengkelolor',
    'Keterangan': '',
    'Versi SPSE': 'spse 4.5',
    'Jenis Pengadaan': 'Pekerjaan Konstruksi',
    'Tahun Anggaran': 'TA 2026',
    'Metode Pengadaan': 'Tender',
    'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
    'Nilai Kontrak': 'Nilai Kontrak belum dibuat',
    'Instansi': 'Kab. Gresik',
    'Tahapan': 'Tender Sudah Selesai',
    'HPS': '2,2 M',
    'Link Pengumuman': '/gresikkab/lelang/10165566000/pengumumanlelang',
    'Link Jadwal': '/gresikkab/lelang/10165566000/jadwal',
  },
];

function parseRupiahNumber(raw: string): number {
  if (!raw) return 0;
  const lower = raw.toLowerCase().trim();
  if (!/\d/.test(lower)) return 0;

  let multiplier = 1;
  if (/\b(t|triliun)\b/.test(lower)) {
    multiplier = 1_000_000_000_000;
  } else if (/\b(m|miliar|milyar)\b/.test(lower)) {
    multiplier = 1_000_000_000;
  } else if (/\b(jt|juta)\b/.test(lower)) {
    multiplier = 1_000_000;
  } else if (/\b(rb|ribu)\b/.test(lower)) {
    multiplier = 1_000;
  }

  const cleaned = lower
    .replace(/rp\.?/g, '')
    .replace(/\b(t|triliun|m|miliar|milyar|jt|juta|rb|ribu)\b/g, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return 0;

  // Handle Indonesian formatting like 4.806.500.000,91 or 798,5
  const withoutThousandDots = cleaned.replace(/\.(?=\d{3}(?:[,.]|$))/g, '');
  const normalizedDecimal = withoutThousandDots.replace(',', '.');
  const num = Number.parseFloat(normalizedDecimal.replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) && num >= 0 ? Math.round(num * multiplier) : 0;
}

function sanitizeCode(raw: string, index: number): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (clean.length >= 2 && clean.length <= 64) return clean;
  return `GRS-IMP-${Date.now().toString(36).toUpperCase()}-${index + 1}`;
}

function inferStatus(tahapan: string, keterangan = ''): ProcurementStatus {
  const t = `${tahapan} ${keterangan}`.toLowerCase();
  if (t.includes('gagal') || t.includes('batal')) return 'batal';
  if (t.includes('selesai') || t.includes('kontrak') || t.includes('spk')) return 'selesai';
  if (t.includes('evaluasi') || t.includes('klarifikasi') || t.includes('pembuktian')) return 'evaluasi';
  return 'aktif';
}

function parseSpseJsonRecord(
  rec: Record<string, unknown>,
  idx: number,
  defaultKategori: ProcurementCategory,
  defaultTahun: number,
  sumberData: 'spse_scraper' | 'html_import' | 'csv_import' | 'verified_catalog'
): ParsedPackage | null {
  const rawKode = String(rec['Kode Tender'] ?? rec['kodePaket'] ?? rec['kode'] ?? '').trim();
  const rawNama = String(rec['Nama Paket'] ?? rec['namaPaket'] ?? rec['nama'] ?? '').trim();
  if (!rawNama || rawNama.length < 3) return null;

  const keterangan = String(rec['Keterangan'] ?? '').trim();
  const versiSpse = String(rec['Versi SPSE'] ?? 'spse 4.5').trim();
  const jenisPengadaan = String(rec['Jenis Pengadaan'] ?? rec['jenisPengadaan'] ?? 'Pengadaan Barang / Jasa').trim();
  const tahunRaw = String(rec['Tahun Anggaran'] ?? rec['tahunAnggaran'] ?? '');
  const tahunMatch = tahunRaw.match(/\d{4}/);
  const tahunAnggaran = tahunMatch ? Number(tahunMatch[0]) : defaultTahun;

  const metodePengadaan = String(rec['Metode Pengadaan'] ?? rec['metodePemilihan'] ?? '').trim();
  const metodeEvaluasi = String(rec['Metode Evaluasi'] ?? '').trim();
  const metodeCombined = [metodePengadaan, metodeEvaluasi].filter(Boolean).join(' - ') || 'Tender';

  const nilaiKontrakRaw = String(rec['Nilai Kontrak'] ?? rec['nilaiKontrak'] ?? '');
  const nilaiKontrak = parseRupiahNumber(nilaiKontrakRaw);
  const hpsRaw = String(rec['HPS'] ?? rec['hps'] ?? '');
  const hps = parseRupiahNumber(hpsRaw);
  const paguRaw = String(rec['Pagu'] ?? rec['pagu'] ?? '');
  const pagu = parseRupiahNumber(paguRaw) || hps;

  const instansi = String(rec['Instansi'] ?? rec['satuanKerja'] ?? 'Kab. Gresik').trim();
  const satuanKerja = instansi === 'Kab. Gresik' ? 'Pemerintah Kabupaten Gresik' : instansi;

  const tahapanRaw = String(rec['Tahapan'] ?? rec['tahapan'] ?? 'Tayang di SPSE').trim();
  const tahapan = keterangan ? `${tahapanRaw} (${keterangan})` : tahapanRaw;

  const linkRaw = String(rec['Link Pengumuman'] ?? rec['sumberUrl'] ?? '').trim();
  const sumberUrl = linkRaw
    ? linkRaw.startsWith('http')
      ? linkRaw
      : `https://spse.inaproc.id${linkRaw.startsWith('/') ? '' : '/'}${linkRaw}`
    : 'https://spse.inaproc.id/gresikkab/';

  let kategori: ProcurementCategory = defaultKategori;
  const mLower = metodeCombined.toLowerCase();
  if (mLower.includes('swakelola')) kategori = 'pencatatan_swakelola';
  else if (mLower.includes('darurat')) kategori = 'pengadaan_darurat';
  else if (mLower.includes('pengadaan langsung') || mLower.includes('penunjukan langsung')) kategori = 'non_tender';
  else if (mLower.includes('tender')) kategori = 'tender';

  return {
    kodePaket: sanitizeCode(rawKode, idx),
    namaPaket: rawNama.slice(0, 300),
    satuanKerja: satuanKerja.slice(0, 200),
    kategori,
    jenisPengadaan: jenisPengadaan.slice(0, 120),
    metodePemilihan: metodeCombined.slice(0, 120),
    tahunAnggaran: Number.isFinite(tahunAnggaran) && tahunAnggaran >= 2018 ? tahunAnggaran : defaultTahun,
    tahapan: tahapan.slice(0, 160),
    status: inferStatus(tahapanRaw, keterangan),
    pagu,
    hps,
    nilaiKontrak,
    pemenang: String(rec['Pemenang'] ?? rec['pemenang'] ?? '-').trim().slice(0, 200) || '-',
    sumberDana: versiSpse ? `APBD ${tahunAnggaran} (${versiSpse})` : `APBD ${tahunAnggaran}`,
    lokasi: 'Kabupaten Gresik',
    sumberUrl: sumberUrl.slice(0, 300),
    sumberData,
  };
}

const VERIFIED_GRESIK_CATALOG: ParsedPackage[] = RAW_SPSE_GRESIK_JSON.map((rec, idx) =>
  parseSpseJsonRecord(rec, idx, 'tender', 2026, 'verified_catalog')
).filter((item): item is ParsedPackage => item !== null);

function validateAllowedUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Format URL tidak valid.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('URL harus menggunakan protokol HTTPS.');
  }
  if (!ALLOWED_SCRAPE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('Host tidak diizinkan. Hanya domain resmi spse.inaproc.id atau lkpp.go.id yang diizinkan.');
  }
  if (parsed.hostname.toLowerCase() === 'spse.inaproc.id' && !parsed.pathname.startsWith('/gresikkab')) {
    throw new Error('Path URL spse.inaproc.id harus menuju portal /gresikkab.');
  }
  return parsed;
}

function parseSpseHtmlOrTable(
  rawInput: string,
  defaultKategori: ProcurementCategory,
  defaultTahun: number,
  sourceUrl: string,
  sumberData: 'spse_scraper' | 'html_import' | 'csv_import'
): ParsedPackage[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  const packages: ParsedPackage[] = [];

  // 1. Support SPSE JSON array / object directly!
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsedJson = JSON.parse(trimmed);
      const arr = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
      arr.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          const pkg = parseSpseJsonRecord(
            item as Record<string, unknown>,
            idx,
            defaultKategori,
            defaultTahun,
            sumberData
          );
          if (pkg) packages.push(pkg);
        }
      });
      if (packages.length > 0) {
        return packages.slice(0, 200);
      }
    } catch {
      // Not valid JSON, fall through to HTML / CSV parsing
    }
  }

  if (trimmed.includes('<tr') || trimmed.includes('<table') || trimmed.includes('<td')) {
    const $ = cheerio.load(trimmed);
    $('table tr, tbody tr').each((idx, row) => {
      const cells = $(row)
        .find('td')
        .map((_, td) => $(td).text().replace(/\s+/g, ' ').trim())
        .get();
      if (cells.length < 3) return;

      let offset = 0;
      if (/^\d{1,4}$/.test(cells[0]) && cells.length >= 4) {
        offset = 1;
      }

      const kodeRaw = cells[offset] || '';
      const namaRaw = cells[offset + 1] || '';
      if (!namaRaw || namaRaw.length < 3) return;

      const satkerRaw = cells[offset + 2] || 'Pemerintah Kabupaten Gresik';
      const tahapanRaw = cells[offset + 3] || 'Tayang di SPSE';
      const moneyCell = cells.find((c, i) => i >= offset + 3 && /rp|jt|m\b|[\d.]{5,}/i.test(c)) || '';
      const hpsVal = parseRupiahNumber(moneyCell);

      packages.push({
        kodePaket: sanitizeCode(kodeRaw, idx),
        namaPaket: namaRaw.slice(0, 300),
        satuanKerja: satkerRaw.slice(0, 200) || 'Pemerintah Kabupaten Gresik',
        kategori: defaultKategori,
        jenisPengadaan: 'Pengadaan Barang / Jasa',
        metodePemilihan: defaultKategori === 'tender' ? 'Tender' : 'Pengadaan Langsung',
        tahunAnggaran: defaultTahun,
        tahapan: tahapanRaw.slice(0, 160),
        status: inferStatus(tahapanRaw),
        pagu: hpsVal,
        hps: hpsVal,
        nilaiKontrak: 0,
        pemenang: '-',
        sumberDana: `APBD ${defaultTahun}`,
        lokasi: 'Kabupaten Gresik',
        sumberUrl: sourceUrl,
        sumberData,
      });
    });
  } else {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    lines.forEach((line, idx) => {
      const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : line.includes('|') ? '|' : ',';
      const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 2) return;
      if (idx === 0 && /kode|nama paket|satuan kerja/i.test(line)) return;

      let offset = 0;
      if (/^\d{1,4}$/.test(cols[0]) && cols.length >= 3) offset = 1;

      const kodeRaw = cols[offset] || '';
      const namaRaw = cols[offset + 1] || cols[0] || '';
      if (!namaRaw || namaRaw.length < 3) return;

      const satkerRaw = cols[offset + 2] || 'Pemerintah Kabupaten Gresik';
      const tahapanRaw = cols[offset + 3] || 'Tayang di SPSE';
      const paguCell = cols[offset + 4] || '';
      const hpsCell = cols[offset + 5] || paguCell;

      const pagu = parseRupiahNumber(paguCell);
      const hps = parseRupiahNumber(hpsCell) || pagu;

      packages.push({
        kodePaket: sanitizeCode(kodeRaw, idx),
        namaPaket: namaRaw.slice(0, 300),
        satuanKerja: satkerRaw.slice(0, 200),
        kategori: defaultKategori,
        jenisPengadaan: cols[offset + 6]?.slice(0, 120) || 'Pengadaan Barang / Jasa',
        metodePemilihan: defaultKategori === 'tender' ? 'Tender' : 'Pengadaan Langsung',
        tahunAnggaran: defaultTahun,
        tahapan: tahapanRaw.slice(0, 160),
        status: inferStatus(tahapanRaw),
        pagu: pagu || hps,
        hps,
        nilaiKontrak: 0,
        pemenang: cols[offset + 7]?.slice(0, 200) || '-',
        sumberDana: `APBD ${defaultTahun}`,
        lokasi: 'Kabupaten Gresik',
        sumberUrl: sourceUrl,
        sumberData,
      });
    });
  }

  return packages.slice(0, 200);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'spse-gresik-api' });
  });

  app.get('/api/verified-gresik-catalog', (_req, res) => {
    res.json({
      source: 'SPSE INAPROC Kabupaten Gresik (Katalog Terverifikasi TA 2025-2026)',
      portalUrl: 'https://spse.inaproc.id/gresikkab/',
      packages: VERIFIED_GRESIK_CATALOG,
    });
  });

  app.post('/api/scrape-spse', async (req, res) => {
    const rawUrl = typeof req.body?.targetUrl === 'string' && req.body.targetUrl.trim()
      ? req.body.targetUrl.trim()
      : 'https://spse.inaproc.id/gresikkab/lelang';
    const defaultKategori: ProcurementCategory =
      req.body?.kategori === 'non_tender' ||
      req.body?.kategori === 'pencatatan_non_tender' ||
      req.body?.kategori === 'pencatatan_swakelola' ||
      req.body?.kategori === 'pengadaan_darurat'
        ? req.body.kategori
        : 'tender';
    const defaultTahun = Number.isFinite(Number(req.body?.tahunAnggaran))
      ? Number(req.body.tahunAnggaran)
      : 2026;

    let validatedUrl: URL;
    try {
      validatedUrl = validateAllowedUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'URL tidak valid.',
        packages: [],
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(validatedUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      clearTimeout(timeout);
      const bodyText = await response.text();

      const isCloudflareChallenge =
        bodyText.includes('_cf_chl_opt') ||
        bodyText.includes('cdn-cgi/challenge-platform') ||
        bodyText.includes('Verifikasi Singkat') ||
        response.status === 403;

      if (isCloudflareChallenge) {
        res.json({
          status: 'cloudflare_blocked',
          httpStatus: response.status,
          targetUrl: validatedUrl.toString(),
          message:
            'Portal spse.inaproc.id/gresikkab dilindungi Cloudflare Managed Challenge (verifikasi browser manusia), sehingga fetch server langsung ditahan. Gunakan fitur Tempel HTML/Tabel dari browser Anda atau Sinkronisasi Katalog Terverifikasi Kab. Gresik di bawah.',
          packages: [],
        });
        return;
      }

      const parsed = parseSpseHtmlOrTable(
        bodyText,
        defaultKategori,
        defaultTahun,
        validatedUrl.toString(),
        'spse_scraper'
      );

      res.json({
        status: 'success',
        httpStatus: response.status,
        targetUrl: validatedUrl.toString(),
        message:
          parsed.length > 0
            ? `Berhasil mengekstrak ${parsed.length} paket pengadaan dari halaman SPSE.`
            : 'Halaman berhasil diakses, namun tidak ditemukan baris tabel paket standar.',
        packages: parsed,
      });
    } catch (err) {
      clearTimeout(timeout);
      res.status(502).json({
        status: 'error',
        targetUrl: validatedUrl.toString(),
        message:
          err instanceof Error && err.name === 'AbortError'
            ? 'Koneksi ke portal SPSE melebihi batas waktu (12 detik).'
            : 'Gagal menghubungi server SPSE.',
        packages: [],
      });
    }
  });

  app.post('/api/parse-spse-html', (req, res) => {
    const rawHtml = typeof req.body?.content === 'string' ? req.body.content : '';
    if (!rawHtml.trim() || rawHtml.length > 2_000_000) {
      res.status(400).json({
        status: 'error',
        message: 'Konten HTML/tabel kosong atau melebihi batas 2MB.',
        packages: [],
      });
      return;
    }

    const defaultKategori: ProcurementCategory =
      req.body?.kategori === 'non_tender' ||
      req.body?.kategori === 'pencatatan_non_tender' ||
      req.body?.kategori === 'pencatatan_swakelola' ||
      req.body?.kategori === 'pengadaan_darurat'
        ? req.body.kategori
        : 'tender';
    const defaultTahun = Number.isFinite(Number(req.body?.tahunAnggaran))
      ? Number(req.body.tahunAnggaran)
      : 2026;
    const mode = req.body?.mode === 'csv_upload' ? 'csv_import' : 'html_import';

    const parsed = parseSpseHtmlOrTable(
      rawHtml,
      defaultKategori,
      defaultTahun,
      'https://spse.inaproc.id/gresikkab/',
      mode
    );

    res.json({
      status: parsed.length > 0 ? 'success' : 'error',
      message:
        parsed.length > 0
          ? `Berhasil memparsing ${parsed.length} paket pengadaan siap simpan ke Firebase.`
          : 'Tidak ada baris paket yang dikenali. Pastikan Anda menyalin tabel daftar paket dari SPSE atau format CSV/TSV.',
      packages: parsed,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SPSE Gresik server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
