export type ProcurementCategory =
  | 'tender'
  | 'non_tender'
  | 'pencatatan_non_tender'
  | 'pencatatan_swakelola'
  | 'pengadaan_darurat';

export type ProcurementStatus = 'aktif' | 'evaluasi' | 'selesai' | 'batal';

export type DataSourceType =
  | 'spse_scraper'
  | 'html_import'
  | 'csv_import'
  | 'verified_catalog'
  | 'manual_entry';

export interface ProcurementPackage {
  id: string;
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
  sumberData: DataSourceType;
  visibility: 'public';
  importedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProcurementInput {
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
  sumberData: DataSourceType;
}

export interface ScrapeLogEntry {
  id: string;
  ownerId: string;
  targetUrl: string;
  method: 'live_fetch' | 'html_paste' | 'csv_upload' | 'verified_sync';
  status: 'success' | 'cloudflare_blocked' | 'error';
  recordsParsed: number;
  recordsSaved: number;
  message: string;
  createdAt?: unknown;
}

export interface UserBookmark {
  id: string;
  userId: string;
  packageId: string;
  kodePaket: string;
  namaPaket: string;
  note: string;
  createdAt?: unknown;
}

export const CATEGORY_LABELS: Record<ProcurementCategory, string> = {
  tender: 'Tender',
  non_tender: 'Non Tender',
  pencatatan_non_tender: 'Pencatatan Non Tender',
  pencatatan_swakelola: 'Pencatatan Swakelola',
  pengadaan_darurat: 'Pengadaan Darurat',
};

export const STATUS_LABELS: Record<ProcurementStatus, string> = {
  aktif: 'Berjalan',
  evaluasi: 'Evaluasi',
  selesai: 'Selesai',
  batal: 'Batal',
};
