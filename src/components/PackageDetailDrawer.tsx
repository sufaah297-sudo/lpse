import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  ProcurementPackage,
  STATUS_LABELS,
  UserBookmark,
} from '../types/procurement';
import { formatRupiah } from '../utils/format';

interface PackageDetailDrawerProps {
  pkg: ProcurementPackage | null;
  onClose: () => void;
  canModify: boolean;
  isBookmarked: boolean;
  existingBookmark?: UserBookmark;
  isSignedIn: boolean;
  onSaveBookmark: (pkg: ProcurementPackage, note: string) => Promise<void>;
  onRemoveBookmark: (bookmarkId: string) => Promise<void>;
  onEdit: (pkg: ProcurementPackage) => void;
  onDelete: (pkg: ProcurementPackage) => Promise<void>;
}

export function PackageDetailDrawer({
  pkg,
  onClose,
  canModify,
  isBookmarked,
  existingBookmark,
  isSignedIn,
  onSaveBookmark,
  onRemoveBookmark,
  onEdit,
  onDelete,
}: PackageDetailDrawerProps) {
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setNote(existingBookmark?.note || '');
  }, [existingBookmark, pkg?.id]);

  if (!pkg) return null;

  const hpsToContractDiff =
    pkg.nilaiKontrak > 0 && pkg.hps > 0
      ? (((pkg.hps - pkg.nilaiKontrak) / pkg.hps) * 100).toFixed(2)
      : null;

  const handleBookmarkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNote(true);
    try {
      await onSaveBookmark(pkg, note);
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteClick = async () => {
    setDeleting(true);
    try {
      await onDelete(pkg);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div
        className="w-full max-w-xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="Rincian Paket Pengadaan"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <div className="text-xs font-mono-num text-slate-500">
              {pkg.kodePaket} · TA {pkg.tahunAnggaran}
            </div>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 leading-snug">
              {pkg.namaPaket}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            aria-label="Tutup panel rincian"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Status + Link */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-medium">
              {pkg.status === 'selesai' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              ) : pkg.status === 'batal' ? (
                <XCircle className="w-4 h-4 text-red-600" />
              ) : (
                <Clock className="w-4 h-4 text-amber-600" />
              )}
              <span
                className={
                  pkg.status === 'selesai'
                    ? 'text-emerald-700'
                    : pkg.status === 'batal'
                    ? 'text-red-600'
                    : 'text-amber-700'
                }
              >
                {STATUS_LABELS[pkg.status]}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-700">{pkg.tahapan}</span>
            </div>

            {pkg.sumberUrl && (
              <div className="flex items-center gap-3">
                <a
                  href={pkg.sumberUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 underline underline-offset-2"
                >
                  Pengumuman SPSE
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {pkg.sumberUrl.endsWith('/pengumumanlelang') && (
                  <a
                    href={pkg.sumberUrl.replace('/pengumumanlelang', '/jadwal')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
                  >
                    Jadwal
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Financial Numbers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-md p-4">
            <div>
              <div className="text-xs text-slate-500">Nilai Pagu</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 font-mono-num">
                {formatRupiah(pkg.pagu)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Nilai HPS</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 font-mono-num">
                {formatRupiah(pkg.hps)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Nilai Kontrak</div>
              <div className="mt-1 text-sm font-semibold text-emerald-700 font-mono-num">
                {formatRupiah(pkg.nilaiKontrak, true)}
              </div>
              {hpsToContractDiff !== null && (
                <div className="text-xs text-emerald-700 font-mono-num mt-0.5">
                  Hemat {hpsToContractDiff}% dari HPS
                </div>
              )}
            </div>
          </div>

          {/* Metadata Table */}
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Satuan Kerja</dt>
              <dd className="col-span-2 font-medium text-slate-900">{pkg.satuanKerja}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Kategori SPSE</dt>
              <dd className="col-span-2 text-slate-900">{CATEGORY_LABELS[pkg.kategori]}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Jenis Pengadaan</dt>
              <dd className="col-span-2 text-slate-900">{pkg.jenisPengadaan}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Metode Pemilihan</dt>
              <dd className="col-span-2 text-slate-900">{pkg.metodePemilihan}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Penyedia Pemenang</dt>
              <dd className="col-span-2 font-medium text-slate-900">
                {pkg.pemenang && pkg.pemenang !== '-' ? pkg.pemenang : 'Belum ditetapkan'}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Sumber Dana</dt>
              <dd className="col-span-2 text-slate-900">{pkg.sumberDana || '-'}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Lokasi Pekerjaan</dt>
              <dd className="col-span-2 text-slate-900">{pkg.lokasi || 'Kabupaten Gresik'}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-4">
              <dt className="text-slate-500">Asal Sinkronisasi</dt>
              <dd className="col-span-2 text-slate-600 font-mono-num text-xs">
                {pkg.sumberData}
              </dd>
            </div>
          </dl>

          {/* Bookmark / Pantauan Section */}
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-teal-700" />
              Pantauan & Catatan Pribadi
            </h3>
            {isSignedIn ? (
              <form onSubmit={handleBookmarkSubmit} className="mt-3 space-y-3">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={400}
                  rows={2}
                  placeholder="Tambahkan catatan evaluasi, jadwal upload dokumen, atau syarat kualifikasi..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingNote}
                    className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors"
                  >
                    {savingNote
                      ? 'Menyimpan...'
                      : isBookmarked
                      ? 'Perbarui Catatan Pantauan'
                      : 'Simpan ke Pantauan Saya'}
                  </button>
                  {isBookmarked && existingBookmark && (
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(existingBookmark.id)}
                      className="px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors"
                    >
                      Hapus Pantauan
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Masuk dengan akun Google untuk menyimpan paket ini ke daftar pantauan Anda di Firebase.
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        {canModify && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onEdit(pkg)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-100 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah Data Paket
            </button>
            <button
              type="button"
              onClick={handleDeleteClick}
              disabled={deleting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {deleting ? 'Menghapus...' : 'Hapus dari Firebase'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
