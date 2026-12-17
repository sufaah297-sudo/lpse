import { ArrowUpRight, Building2, Database, ExternalLink, RefreshCw } from 'lucide-react';
import {
  CATEGORY_LABELS,
  ProcurementCategory,
  ProcurementPackage,
} from '../types/procurement';
import { formatCompactRupiah, formatRupiah } from '../utils/format';

interface OverviewSectionProps {
  packages: ProcurementPackage[];
  loading: boolean;
  isAdmin: boolean;
  onSelectCategory: (cat: ProcurementCategory | 'all') => void;
  onOpenScraper: () => void;
  onResetAndSeed: () => void;
  syncingVerified: boolean;
}

export function OverviewSection({
  packages,
  loading,
  isAdmin,
  onSelectCategory,
  onOpenScraper,
  onResetAndSeed,
  syncingVerified,
}: OverviewSectionProps) {
  const totalPagu = packages.reduce((acc, p) => acc + (p.pagu || 0), 0);
  const totalHps = packages.reduce((acc, p) => acc + (p.hps || 0), 0);
  const completedWithContract = packages.filter((p) => p.nilaiKontrak > 0 && p.hps > 0);
  const totalContract = completedWithContract.reduce((acc, p) => acc + p.nilaiKontrak, 0);
  const totalHpsContracted = completedWithContract.reduce((acc, p) => acc + p.hps, 0);
  const efficiencyPct =
    totalHpsContracted > 0
      ? (((totalHpsContracted - totalContract) / totalHpsContracted) * 100).toFixed(2)
      : '0.00';

  const categories: ProcurementCategory[] = [
    'tender',
    'non_tender',
    'pencatatan_non_tender',
    'pencatatan_swakelola',
    'pengadaan_darurat',
  ];

  const categoryCounts = categories.map((cat) => {
    const list = packages.filter((p) => p.kategori === cat);
    const sumPagu = list.reduce((acc, item) => acc + (item.pagu || 0), 0);
    return {
      key: cat,
      label: CATEGORY_LABELS[cat],
      count: list.length,
      sumPagu,
    };
  });

  const opdMap = new Map<string, { count: number; totalPagu: number }>();
  for (const p of packages) {
    const curr = opdMap.get(p.satuanKerja) || { count: 0, totalPagu: 0 };
    curr.count += 1;
    curr.totalPagu += p.pagu || 0;
    opdMap.set(p.satuanKerja, curr);
  }
  const topOpds = Array.from(opdMap.entries())
    .sort((a, b) => b[1].totalPagu - a[1].totalPagu)
    .slice(0, 6);
  const maxOpdPagu = topOpds[0]?.[1].totalPagu || 1;

  return (
    <div className="space-y-8">
      {/* Civic Hero Header */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-teal-700 tracking-wide">
              Bagian Pengadaan Barang dan Jasa · Pemerintah Kabupaten Gresik
            </p>
            <h1 className="mt-2 text-2xl md:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Portal Data Pengadaan SPSE Kabupaten Gresik
            </h1>
            <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed">
              Pantau daftar paket tender, nilai HPS, status tahapan, serta realisasi kontrak pengadaan barang dan jasa di lingkungan Pemerintah Kabupaten Gresik.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>Jl. Dr. Wahidin Sudirohusodo No. 245, Gresik</span>
              <span aria-hidden="true">·</span>
              <span>Telp. (031) 3953034</span>
              <span aria-hidden="true">·</span>
              <a
                href="https://spse.inaproc.id/gresikkab/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-medium underline underline-offset-2"
              >
                Sumber Resmi spse.inaproc.id/gresikkab
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onResetAndSeed}
                disabled={syncingVerified}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${syncingVerified ? 'animate-spin' : ''}`} />
                {syncingVerified ? 'Memproses...' : 'Reset & Isi 25 Data'}
              </button>
              <button
                type="button"
                onClick={onOpenScraper}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-white text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Database className="w-4 h-4 text-slate-600" />
                Scrape & Impor SPSE
              </button>
            </div>
          ) : (
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                Jelajahi Daftar Paket
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Paket di Firebase</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-num">
            {loading ? '...' : packages.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {packages.filter((p) => p.status === 'aktif').length} berjalan ·{' '}
            {packages.filter((p) => p.status === 'selesai').length} selesai
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Akumulasi Pagu Anggaran</div>
          <div
            className="mt-2 text-2xl font-bold text-slate-900 font-mono-num"
            title={formatRupiah(totalPagu)}
          >
            {loading ? '...' : formatCompactRupiah(totalPagu)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono-num">
            {formatRupiah(totalPagu)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Akumulasi Nilai HPS</div>
          <div
            className="mt-2 text-2xl font-bold text-slate-900 font-mono-num"
            title={formatRupiah(totalHps)}
          >
            {loading ? '...' : formatCompactRupiah(totalHps)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono-num">
            {formatRupiah(totalHps)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Efisiensi Kontrak vs HPS</div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 font-mono-num">
            {loading ? '...' : `${efficiencyPct}%`}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Dari {completedWithContract.length} paket berkontrak
          </div>
        </div>
      </section>

      {/* Split Grid: Categories & Top Satuan Kerja */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Kategori Paket SPSE
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
            >
              Lihat semua
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {categoryCounts.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => onSelectCategory(cat.key)}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 -mx-2 px-2 rounded transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-slate-800">{cat.label}</div>
                  <div className="text-xs text-slate-500 font-mono-num">
                    {formatCompactRupiah(cat.sumPagu)}
                  </div>
                </div>
                <div className="text-sm font-semibold text-slate-900 font-mono-num">
                  {cat.count} paket
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Satuan Kerja / OPD dengan Pagu Terbesar
            </h2>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          {topOpds.length === 0 ? (
            <div className="mt-6 py-8 text-center text-sm text-slate-500">
              {isAdmin
                ? 'Belum ada data Satuan Kerja tersimpan. Klik "Reset & Isi 25 Data" untuk memuat katalog Kabupaten Gresik.'
                : 'Belum ada data Satuan Kerja yang dipublikasikan.'}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {topOpds.map(([opdName, stats]) => {
                const widthPct = Math.max(6, Math.round((stats.totalPagu / maxOpdPagu) * 100));
                return (
                  <div key={opdName}>
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <span className="font-medium text-slate-800 truncate">{opdName}</span>
                      <span className="text-xs text-slate-600 font-mono-num whitespace-nowrap shrink-0">
                        {stats.count} paket · {formatCompactRupiah(stats.totalPagu)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-teal-700 rounded-sm transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
