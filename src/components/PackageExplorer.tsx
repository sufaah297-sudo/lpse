import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  ProcurementCategory,
  ProcurementPackage,
  ProcurementStatus,
  STATUS_LABELS,
} from '../types/procurement';
import { exportPackagesToCsv, formatRupiah } from '../utils/format';

interface PackageExplorerProps {
  packages: ProcurementPackage[];
  loading: boolean;
  isAdmin: boolean;
  selectedCategory: ProcurementCategory | 'all';
  onCategoryChange: (cat: ProcurementCategory | 'all') => void;
  onSelectPackage: (pkg: ProcurementPackage) => void;
  onAddManual: () => void;
  onResetAndSeed: () => void;
  onOpenScraper: () => void;
  syncingVerified: boolean;
  bookmarkedIds: Set<string>;
}

type SortKey = 'tahunAnggaran' | 'pagu' | 'hps' | 'nilaiKontrak' | 'namaPaket';

export function PackageExplorer({
  packages,
  loading,
  isAdmin,
  selectedCategory,
  onCategoryChange,
  onSelectPackage,
  onAddManual,
  onResetAndSeed,
  onOpenScraper,
  syncingVerified,
  bookmarkedIds,
}: PackageExplorerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedOpd, setSelectedOpd] = useState<string>('all');
  const [selectedJenis, setSelectedJenis] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [sortKey, setSortKey] = useState<SortKey>('tahunAnggaran');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const years = useMemo(() => {
    const set = new Set<number>(packages.map((p) => p.tahunAnggaran));
    return Array.from(set).sort((a, b) => b - a);
  }, [packages]);

  const opds = useMemo(() => {
    const set = new Set<string>(packages.map((p) => p.satuanKerja));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [packages]);

  const jenisList = useMemo(() => {
    const set = new Set<string>(packages.map((p) => p.jenisPengadaan));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [packages]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return packages
      .filter((p) => {
        if (selectedCategory !== 'all' && p.kategori !== selectedCategory) return false;
        if (selectedYear !== 'all' && String(p.tahunAnggaran) !== selectedYear) return false;
        if (selectedOpd !== 'all' && p.satuanKerja !== selectedOpd) return false;
        if (selectedJenis !== 'all' && p.jenisPengadaan !== selectedJenis) return false;
        if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;
        if (q) {
          const hay = `${p.kodePaket} ${p.namaPaket} ${p.satuanKerja} ${p.pemenang} ${p.lokasi}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'namaPaket') {
          cmp = a.namaPaket.localeCompare(b.namaPaket, 'id');
        } else {
          cmp = (a[sortKey] || 0) - (b[sortKey] || 0);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    packages,
    selectedCategory,
    selectedYear,
    selectedOpd,
    selectedJenis,
    selectedStatus,
    searchQuery,
    sortKey,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedYear('all');
    setSelectedOpd('all');
    setSelectedJenis('all');
    setSelectedStatus('all');
    onCategoryChange('all');
    setCurrentPage(1);
  };

  const categoryTabs: { id: ProcurementCategory | 'all'; label: string }[] = [
    { id: 'all', label: 'Semua Paket' },
    { id: 'tender', label: 'Tender' },
    { id: 'non_tender', label: 'Non Tender' },
    { id: 'pencatatan_non_tender', label: 'Pencatatan Non Tender' },
    { id: 'pencatatan_swakelola', label: 'Pencatatan Swakelola' },
    { id: 'pengadaan_darurat', label: 'Pengadaan Darurat' },
  ];

  const renderStatusText = (status: ProcurementStatus) => {
    if (status === 'selesai') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {STATUS_LABELS[status]}
        </span>
      );
    }
    if (status === 'batal') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          {STATUS_LABELS[status]}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        {STATUS_LABELS[status]}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Table Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Cari Paket Pengadaan — Kabupaten Gresik
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Struktur daftar paket mengikuti portal SPSE INAPROC Kabupaten Gresik. Klik baris untuk rincian lengkap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportPackagesToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={onAddManual}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Paket
            </button>
          )}
        </div>
      </div>

      {/* SPSE Segmented Category Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg overflow-x-auto">
        {categoryTabs.map((tab) => {
          const active = selectedCategory === tab.id;
          const count =
            tab.id === 'all'
              ? packages.length
              : packages.filter((p) => p.kategori === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onCategoryChange(tab.id);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Filter Panel */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari kode paket, nama paket, OPD, atau penyedia..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter Tahun Anggaran"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="all">Semua Tahun</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  TA {y}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedOpd}
              onChange={(e) => {
                setSelectedOpd(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter Satuan Kerja"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="all">Semua Satuan Kerja / OPD</option>
              {opds.map((opd) => (
                <option key={opd} value={opd}>
                  {opd}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <select
              value={selectedJenis}
              onChange={(e) => {
                setSelectedJenis(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter Jenis Pengadaan"
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="all">Semua Jenis</option>
              {jenisList.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter Status Paket"
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="all">Semua Status</option>
              <option value="aktif">Berjalan</option>
              <option value="evaluasi">Evaluasi</option>
              <option value="selesai">Selesai</option>
              <option value="batal">Batal</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
          <div>
            Menampilkan <span className="font-mono-num font-semibold text-slate-800">{filtered.length}</span> dari{' '}
            <span className="font-mono-num font-semibold text-slate-800">{packages.length}</span> paket di Firestore
          </div>
          <div className="flex items-center gap-3">
            {(searchQuery ||
              selectedYear !== 'all' ||
              selectedOpd !== 'all' ||
              selectedJenis !== 'all' ||
              selectedStatus !== 'all' ||
              selectedCategory !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-teal-700 hover:text-teal-800 font-medium underline underline-offset-2"
              >
                Reset Filter
              </button>
            )}
            <label className="inline-flex items-center gap-1.5">
              <span>Baris:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 border border-slate-300 rounded bg-white text-slate-700 font-mono-num"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Data Table / States */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="px-4 py-3.5 flex items-center gap-4 animate-pulse">
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-4 flex-1 bg-slate-200 rounded" />
                <div className="h-4 w-28 bg-slate-200 rounded" />
                <div className="h-4 w-28 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : packages.length === 0 ? (
          <div className="p-10 text-center max-w-lg mx-auto">
            <h3 className="text-base font-semibold text-slate-900">
              Belum Ada Data Paket Pengadaan
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {isAdmin
                ? 'Database paket masih kosong. Jalankan reset & muat 25 data tender Kabupaten Gresik atau impor data JSON/HTML dari SPSE.'
                : 'Belum ada paket pengadaan Kabupaten Gresik yang dipublikasikan oleh administrator.'}
            </p>
            {isAdmin && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onResetAndSeed}
                  disabled={syncingVerified}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingVerified ? 'animate-spin' : ''}`} />
                  {syncingVerified ? 'Memproses...' : 'Reset & Isi 25 Data'}
                </button>
                <button
                  type="button"
                  onClick={onOpenScraper}
                  className="px-4 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors"
                >
                  Buka Scrape & Impor
                </button>
              </div>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              Tidak ada paket yang cocok dengan filter pencarian Anda.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors"
            >
              Tampilkan Semua Paket
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-3 whitespace-nowrap">Kode</th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('namaPaket')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Nama Paket & Satuan Kerja
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Kategori & Jenis</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Tahapan & Status</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('pagu')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Pagu
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('hps')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        HPS
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('nilaiKontrak')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Kontrak
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((pkg) => (
                    <tr
                      key={pkg.id}
                      onClick={() => onSelectPackage(pkg)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 align-top font-mono-num text-xs text-slate-600 whitespace-nowrap">
                        <div>{pkg.kodePaket}</div>
                        <div className="text-[11px] text-slate-400">TA {pkg.tahunAnggaran}</div>
                      </td>
                      <td className="py-2.5 px-3 align-top min-w-[260px] max-w-md">
                        <div className="font-medium text-slate-900 leading-snug">
                          {pkg.namaPaket}
                          {bookmarkedIds.has(pkg.id) && (
                            <span className="ml-2 text-[11px] font-medium text-teal-700">
                              [Dipantau]
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {pkg.satuanKerja}
                          {pkg.pemenang && pkg.pemenang !== '-' ? ` · Pemenang: ${pkg.pemenang}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top text-xs text-slate-700 whitespace-nowrap">
                        <div className="font-medium">{CATEGORY_LABELS[pkg.kategori]}</div>
                        <div className="text-slate-500">{pkg.jenisPengadaan}</div>
                      </td>
                      <td className="py-2.5 px-3 align-top min-w-[180px]">
                        <div>{renderStatusText(pkg.status)}</div>
                        <div className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                          {pkg.tahapan}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono-num text-xs text-slate-800 whitespace-nowrap">
                        {formatRupiah(pkg.pagu)}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono-num text-xs text-slate-800 whitespace-nowrap">
                        {formatRupiah(pkg.hps)}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono-num text-xs font-medium text-emerald-700 whitespace-nowrap">
                        {formatRupiah(pkg.nilaiKontrak, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                <div>
                  Halaman <span className="font-mono-num font-semibold">{safePage}</span> dari{' '}
                  <span className="font-mono-num font-semibold">{totalPages}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
