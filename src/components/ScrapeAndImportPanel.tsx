import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Globe,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  ProcurementCategory,
  ProcurementInput,
  ScrapeLogEntry,
} from '../types/procurement';
import { formatRupiah } from '../utils/format';

interface ScrapeAndImportPanelProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  onSaveToFirebase: (
    items: ProcurementInput[],
    meta: {
      targetUrl: string;
      method: ScrapeLogEntry['method'];
      message: string;
    }
  ) => Promise<{ created: number; updated: number; skipped: number }>;
  onResetAndSeed: () => Promise<{ deleted: number; inserted: number }>;
  onRecordBlockedAttempt: (meta: {
    targetUrl: string;
    method: ScrapeLogEntry['method'];
    status: ScrapeLogEntry['status'];
    message: string;
  }) => Promise<void>;
  scrapeLogs: ScrapeLogEntry[];
}

export function ScrapeAndImportPanel({
  isSignedIn,
  onSignIn,
  onSaveToFirebase,
  onResetAndSeed,
  onRecordBlockedAttempt,
  scrapeLogs,
}: ScrapeAndImportPanelProps) {
  const [targetUrl, setTargetUrl] = useState('https://spse.inaproc.id/gresikkab/lelang');
  const [kategori, setKategori] = useState<ProcurementCategory>('tender');
  const [tahunAnggaran, setTahunAnggaran] = useState<number>(2026);

  const [scraping, setScraping] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncingVerified, setSyncingVerified] = useState(false);

  const [pasteContent, setPasteContent] = useState('');
  const [previewPackages, setPreviewPackages] = useState<ProcurementInput[]>([]);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const presets = [
    { label: 'Tender', url: 'https://spse.inaproc.id/gresikkab/lelang', kat: 'tender' as const },
    { label: 'Non Tender', url: 'https://spse.inaproc.id/gresikkab/nontender', kat: 'non_tender' as const },
    { label: 'Pencatatan', url: 'https://spse.inaproc.id/gresikkab/pencatatan', kat: 'pencatatan_non_tender' as const },
    { label: 'Swakelola', url: 'https://spse.inaproc.id/gresikkab/swakelola', kat: 'pencatatan_swakelola' as const },
  ];

  const handleLiveScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    setScraping(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/scrape-spse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUrl, kategori, tahunAnggaran }),
      });
      const data = await res.json();

      if (data.status === 'cloudflare_blocked') {
        setFeedback({
          type: 'warning',
          text: data.message,
        });
        if (isSignedIn) {
          await onRecordBlockedAttempt({
            targetUrl,
            method: 'live_fetch',
            status: 'cloudflare_blocked',
            message: data.message,
          });
        }
      } else if (data.status === 'success') {
        const list: ProcurementInput[] = data.packages || [];
        setPreviewPackages(list);
        setFeedback({
          type: list.length > 0 ? 'success' : 'warning',
          text: data.message,
        });
      } else {
        setFeedback({
          type: 'error',
          text: data.message || 'Gagal melakukan scraping URL.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Tidak dapat terhubung ke endpoint scraper backend.',
      });
    } finally {
      setScraping(false);
    }
  };

  const handleParseHtmlOrTable = async (mode: 'html_paste' | 'csv_upload', rawText?: string) => {
    const content = rawText ?? pasteContent;
    if (!content.trim()) {
      setFeedback({
        type: 'warning',
        text: 'Tempel kode HTML <table> atau salinan baris tabel dari spse.inaproc.id/gresikkab terlebih dahulu.',
      });
      return;
    }
    setParsing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/parse-spse-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, kategori, tahunAnggaran, mode }),
      });
      const data = await res.json();
      const list: ProcurementInput[] = data.packages || [];
      setPreviewPackages(list);
      setFeedback({
        type: list.length > 0 ? 'success' : 'warning',
        text: data.message,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Gagal memparsing konten HTML/tabel.',
      });
    } finally {
      setParsing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setPasteContent(text);
      handleParseHtmlOrTable('csv_upload', text);
    };
    reader.readAsText(file);
  };

  const handleSavePreview = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (previewPackages.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const result = await onSaveToFirebase(previewPackages, {
        targetUrl,
        method: previewPackages[0]?.sumberData === 'csv_import' ? 'csv_upload' : 'html_paste',
        message: `Menyimpan ${resultCountText(previewPackages.length)} hasil parsing ke Firestore.`,
      });
      setFeedback({
        type: 'success',
        text: `Berhasil disimpan ke Firebase Firestore: ${result.created} paket baru, ${result.updated} diperbarui, ${result.skipped} dilewati.`,
      });
      setPreviewPackages([]);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan ke Firestore.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDatabase = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSyncingVerified(true);
    setFeedback(null);
    try {
      const result = await onResetAndSeed();
      setFeedback({
        type: 'success',
        text: `Database berhasil direset ulang: ${result.deleted} data lama dihapus, ${result.inserted} paket tender TA 2026 berhasil dimasukkan ke Firebase.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mereset database.',
      });
    } finally {
      setSyncingVerified(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Admin: Scraping & Sinkronisasi SPSE ke Firebase
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ambil data langsung dari portal SPSE Kabupaten Gresik, impor JSON/HTML/CSV, atau reset ulang database dengan 25 data tender terbaru.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDatabase}
          disabled={syncingVerified}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${syncingVerified ? 'animate-spin' : ''}`} />
          {syncingVerified ? 'Mereset...' : 'Reset Ulang & Isi 25 Data'}
        </button>
      </div>

      {!isSignedIn && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm text-amber-900">
            Untuk menulis atau menyimpan hasil scraping ke <strong>Firebase Firestore</strong>, masuk terlebih dahulu menggunakan akun Google Anda.
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Masuk dengan Google
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`border rounded-lg p-4 flex items-start gap-3 text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div className="leading-relaxed">{feedback.text}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Method 1: Live URL Scraper */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              1. Scraping URL Langsung SPSE
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Menguji pengambilan HTML dari endpoint resmi <span className="font-mono-num">spse.inaproc.id/gresikkab/</span>. Catatan: portal INAPROC sering mengaktifkan tantangan anti-bot Cloudflare untuk permintaan server langsung.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.url}
                type="button"
                onClick={() => {
                  setTargetUrl(p.url);
                  setKategori(p.kat);
                }}
                className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleLiveScrape} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                URL Portal SPSE Gresik
              </label>
              <input
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kategori Default
                </label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value as ProcurementCategory)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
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
                  min={2018}
                  max={2035}
                  value={tahunAnggaran}
                  onChange={(e) => setTahunAnggaran(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono-num border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={scraping}
              className="w-full py-2.5 px-4 text-sm font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              {scraping ? 'Mengambil Data...' : 'Jalankan Scraper URL'}
            </button>
          </form>
        </section>

        {/* Method 2: JSON / HTML / Table Paste or File Upload */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">
                2. Impor JSON Scraper / HTML / Tabel SPSE
              </h2>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Unggah JSON / CSV / HTML
              <input
                type="file"
                accept=".json,.csv,.tsv,.txt,.html,.htm"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Tempelkan hasil JSON scraper SPSE (<span className="font-mono-num">[&#123;&quot;Kode Tender&quot;: ...&#125;]</span>), elemen <span className="font-mono-num">&lt;table&gt;</span>, atau salinan baris tabel dari <span className="font-mono-num">https://spse.inaproc.id/gresikkab/</span> di bawah ini:
          </p>

          <textarea
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
            rows={7}
            placeholder={'Tempel JSON SPSE ([{ "Kode Tender": 10186907000, "Nama Paket": "...", "HPS": "798,5 Jt", ... }]), HTML <table>, atau baris CSV/TSV...'}
            className="w-full p-3 text-xs font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setPasteContent(
                  JSON.stringify(
                    [
                      {
                        'Kode Tender': 10186718000,
                        'Nama Paket': 'Belanja Modal Mobil Pemadam Kebakaran',
                        Keterangan: 'Tender Ulang',
                        'Versi SPSE': 'spse 4.5',
                        'Jenis Pengadaan': 'Pengadaan Barang',
                        'Tahun Anggaran': 'TA 2026',
                        'Metode Pengadaan': 'Tender Cepat',
                        'Metode Evaluasi': 'Pascakualifikasi Satu File Harga Terendah Sistem Gugur',
                        'Nilai Kontrak': 'Rp. 4.806.500.000,91',
                        Instansi: 'Kab. Gresik',
                        Tahapan: 'Tender Sudah Selesai',
                        HPS: '4,8 M',
                        'Link Pengumuman': '/gresikkab/lelang/10186718000/pengumumanlelang',
                      },
                    ],
                    null,
                    2
                  )
                )
              }
              className="text-xs font-medium text-teal-700 hover:text-teal-800 underline underline-offset-2"
            >
              Isi Contoh JSON SPSE
            </button>

            <button
              type="button"
              onClick={() => handleParseHtmlOrTable('html_paste')}
              disabled={parsing}
              className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              {parsing ? 'Memparsing...' : 'Ekstrak & Pratinjau Paket'}
            </button>
          </div>
        </section>
      </div>

      {/* Preview Table before saving to Firebase */}
      {previewPackages.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Pratinjau Hasil Ekstraksi ({previewPackages.length} Paket)
              </h3>
              <p className="text-xs text-slate-500">
                Periksa hasil parsing sebelum disimpan ke Firebase Firestore.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewPackages([])}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
              >
                Bersihkan
              </button>
              <button
                type="button"
                onClick={handleSavePreview}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan ke Firebase...' : 'Simpan Semua ke Firebase'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Kode</th>
                  <th className="py-2.5 px-3">Nama Paket</th>
                  <th className="py-2.5 px-3">Satuan Kerja</th>
                  <th className="py-2.5 px-3">Tahapan</th>
                  <th className="py-2.5 px-3 text-right">HPS / Pagu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewPackages.map((item, i) => (
                  <tr key={`${item.kodePaket}-${i}`}>
                    <td className="py-2.5 px-3 font-mono-num text-slate-600">{item.kodePaket}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{item.namaPaket}</td>
                    <td className="py-2.5 px-3 text-slate-600">{item.satuanKerja}</td>
                    <td className="py-2.5 px-3 text-slate-600">{item.tahapan}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-900">
                      {formatRupiah(item.hps || item.pagu)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Scrape Logs History */}
      {isSignedIn && (
        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <h3 className="text-base font-semibold text-slate-900">
            Riwayat Scraping & Impor Anda (Firestore)
          </h3>
          {scrapeLogs.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              Belum ada aktivitas scraping atau impor yang tercatat untuk akun ini.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2 pr-4">Metode</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Target</th>
                    <th className="py-2 pr-4 text-right">Tersimpan</th>
                    <th className="py-2">Ringkasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scrapeLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-4 font-mono-num text-slate-700">{log.method}</td>
                      <td className="py-2 pr-4 font-medium">
                        <span
                          className={
                            log.status === 'success'
                              ? 'text-emerald-700'
                              : log.status === 'cloudflare_blocked'
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2 pr-4 font-mono-num text-slate-500 max-w-[200px] truncate">
                        {log.targetUrl}
                      </td>
                      <td className="py-2 pr-4 text-right font-mono-num text-slate-900">
                        {log.recordsSaved} / {log.recordsParsed}
                      </td>
                      <td className="py-2 text-slate-600">{log.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function resultCountText(n: number): string {
  return `${n} paket`;
}
