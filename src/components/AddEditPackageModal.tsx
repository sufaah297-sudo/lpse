import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  ProcurementCategory,
  ProcurementInput,
  ProcurementPackage,
  ProcurementStatus,
  STATUS_LABELS,
} from '../types/procurement';

interface AddEditPackageModalProps {
  open: boolean;
  initialPackage: ProcurementPackage | null;
  onClose: () => void;
  onSave: (input: ProcurementInput) => Promise<void>;
}

export function AddEditPackageModal({
  open,
  initialPackage,
  onClose,
  onSave,
}: AddEditPackageModalProps) {
  const [kodePaket, setKodePaket] = useState('');
  const [namaPaket, setNamaPaket] = useState('');
  const [satuanKerja, setSatuanKerja] = useState('Dinas Pekerjaan Umum dan Tata Ruang Kabupaten Gresik');
  const [kategori, setKategori] = useState<ProcurementCategory>('tender');
  const [jenisPengadaan, setJenisPengadaan] = useState('Pekerjaan Konstruksi');
  const [metodePemilihan, setMetodePemilihan] = useState('Tender - Pascakualifikasi Satu File');
  const [tahunAnggaran, setTahunAnggaran] = useState(2026);
  const [tahapan, setTahapan] = useState('Upload Dokumen Penawaran');
  const [status, setStatus] = useState<ProcurementStatus>('aktif');
  const [pagu, setPagu] = useState(0);
  const [hps, setHps] = useState(0);
  const [nilaiKontrak, setNilaiKontrak] = useState(0);
  const [pemenang, setPemenang] = useState('-');
  const [sumberDana, setSumberDana] = useState('APBD 2026');
  const [lokasi, setLokasi] = useState('Kabupaten Gresik');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialPackage) {
      setKodePaket(initialPackage.kodePaket);
      setNamaPaket(initialPackage.namaPaket);
      setSatuanKerja(initialPackage.satuanKerja);
      setKategori(initialPackage.kategori);
      setJenisPengadaan(initialPackage.jenisPengadaan);
      setMetodePemilihan(initialPackage.metodePemilihan);
      setTahunAnggaran(initialPackage.tahunAnggaran);
      setTahapan(initialPackage.tahapan);
      setStatus(initialPackage.status);
      setPagu(initialPackage.pagu);
      setHps(initialPackage.hps);
      setNilaiKontrak(initialPackage.nilaiKontrak);
      setPemenang(initialPackage.pemenang);
      setSumberDana(initialPackage.sumberDana);
      setLokasi(initialPackage.lokasi);
    } else {
      setKodePaket(`GRS-2026-${Math.floor(10000 + Math.random() * 89999)}`);
      setNamaPaket('');
      setSatuanKerja('Dinas Pekerjaan Umum dan Tata Ruang Kabupaten Gresik');
      setKategori('tender');
      setJenisPengadaan('Pekerjaan Konstruksi');
      setMetodePemilihan('Tender');
      setTahunAnggaran(2026);
      setTahapan('Upload Dokumen Penawaran');
      setStatus('aktif');
      setPagu(0);
      setHps(0);
      setNilaiKontrak(0);
      setPemenang('-');
      setSumberDana('APBD 2026');
      setLokasi('Kabupaten Gresik');
    }
    setErrorMsg(null);
  }, [initialPackage, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        kodePaket,
        namaPaket,
        satuanKerja,
        kategori,
        jenisPengadaan,
        metodePemilihan,
        tahunAnggaran,
        tahapan,
        status,
        pagu,
        hps,
        nilaiKontrak,
        pemenang,
        sumberDana,
        lokasi,
        sumberUrl: initialPackage?.sumberUrl || 'https://spse.inaproc.id/gresikkab/',
        sumberData: initialPackage?.sumberData || 'manual_entry',
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data paket.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg max-h-[90vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
          <h2 className="text-base font-semibold text-slate-900">
            {initialPackage ? 'Ubah Data Paket Pengadaan' : 'Tambah Paket Pengadaan Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-sm">
          {errorMsg && (
            <div className="p-3 text-xs bg-red-50 border border-red-200 text-red-800 rounded">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kode Paket
              </label>
              <input
                type="text"
                required
                maxLength={64}
                pattern="^[a-zA-Z0-9_\-]{2,64}$"
                value={kodePaket}
                disabled={Boolean(initialPackage)}
                onChange={(e) => setKodePaket(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-md disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kategori SPSE
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as ProcurementCategory)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Anggaran
              </label>
              <input
                type="number"
                required
                min={2018}
                max={2035}
                value={tahunAnggaran}
                onChange={(e) => setTahunAnggaran(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Paket Pekerjaan
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={300}
              value={namaPaket}
              onChange={(e) => setNamaPaket(e.target.value)}
              placeholder="Contoh: Rehabilitasi Jaringan Irigasi Wilayah Kecamatan Cerme"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Satuan Kerja / OPD
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={satuanKerja}
              onChange={(e) => setSatuanKerja(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jenis Pengadaan
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={jenisPengadaan}
                onChange={(e) => setJenisPengadaan(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Metode Pemilihan
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={metodePemilihan}
                onChange={(e) => setMetodePemilihan(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahapan Saat Ini
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={tahapan}
                onChange={(e) => setTahapan(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status Paket
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProcurementStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nilai Pagu (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={pagu}
                onChange={(e) => setPagu(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nilai HPS (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={hps}
                onChange={(e) => setHps(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nilai Kontrak (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={nilaiKontrak}
                onChange={(e) => setNilaiKontrak(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pemenang Berkontrak
              </label>
              <input
                type="text"
                maxLength={200}
                value={pemenang}
                onChange={(e) => setPemenang(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sumber Dana
              </label>
              <input
                type="text"
                maxLength={80}
                value={sumberDana}
                onChange={(e) => setSumberDana(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lokasi Pekerjaan
              </label>
              <input
                type="text"
                maxLength={200}
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan ke Firebase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
