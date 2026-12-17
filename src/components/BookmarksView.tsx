import { Bookmark, Trash2 } from 'lucide-react';
import { ProcurementPackage, UserBookmark } from '../types/procurement';
import { formatRupiah } from '../utils/format';

interface BookmarksViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  bookmarks: UserBookmark[];
  packagesById: Map<string, ProcurementPackage>;
  onSelectPackage: (pkg: ProcurementPackage) => void;
  onRemoveBookmark: (bookmarkId: string) => Promise<void>;
}

export function BookmarksView({
  isSignedIn,
  onSignIn,
  bookmarks,
  packagesById,
  onSelectPackage,
  onRemoveBookmark,
}: BookmarksViewProps) {
  if (!isSignedIn) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center max-w-lg mx-auto">
        <Bookmark className="w-8 h-8 text-teal-700 mx-auto" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          Daftar Pantauan Paket Pengadaan
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Masuk dengan akun Google untuk menyimpan paket tender maupun non-tender Kabupaten Gresik beserta catatan evaluasi pribadi Anda.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-5 px-5 py-2.5 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors"
        >
          Masuk dengan Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pantauan Paket Saya</h1>
        <p className="mt-1 text-sm text-slate-600">
          Paket pengadaan yang Anda tandai dan catat di Firebase Firestore.
        </p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <p className="text-sm text-slate-600">
            Belum ada paket yang dipantau. Buka tab <strong>Cari Paket</strong> lalu klik paket mana saja untuk menambahkan catatan pantauan.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          {bookmarks.map((bm) => {
            const pkg = packagesById.get(bm.packageId);
            return (
              <div
                key={bm.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div
                  className="flex-1 cursor-pointer"
                  onClick={() => pkg && onSelectPackage(pkg)}
                >
                  <div className="text-xs font-mono-num text-slate-500">
                    {bm.kodePaket}
                    {pkg ? ` · ${pkg.satuanKerja} · HPS ${formatRupiah(pkg.hps)}` : ''}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {bm.namaPaket}
                  </div>
                  {bm.note && (
                    <div className="mt-1.5 text-xs text-slate-600">
                      Catatan: {bm.note}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {pkg && (
                    <button
                      type="button"
                      onClick={() => onSelectPackage(pkg)}
                      className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-100"
                    >
                      Lihat Rincian
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                    aria-label="Hapus pantauan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
