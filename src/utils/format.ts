import { CATEGORY_LABELS, ProcurementPackage, STATUS_LABELS } from '../types/procurement';

export function formatRupiah(amount: number, dashIfZero = false): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return dashIfZero ? '—' : 'Rp 0';
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Rp 0';
  if (amount >= 1_000_000_000_000) {
    return `Rp ${(amount / 1_000_000_000_000).toFixed(2).replace('.', ',')} T`;
  }
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  return formatRupiah(amount);
}

export function exportPackagesToCsv(packages: ProcurementPackage[]): void {
  const headers = [
    'Kode Paket',
    'Nama Paket',
    'Satuan Kerja',
    'Kategori',
    'Jenis Pengadaan',
    'Metode Pemilihan',
    'Tahun Anggaran',
    'Tahapan',
    'Status',
    'Pagu (Rp)',
    'HPS (Rp)',
    'Nilai Kontrak (Rp)',
    'Pemenang',
    'Sumber Dana',
    'Lokasi',
    'Sumber Data',
  ];

  const escapeCell = (value: unknown) => {
    const str = String(value ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = packages.map((p) =>
    [
      p.kodePaket,
      p.namaPaket,
      p.satuanKerja,
      CATEGORY_LABELS[p.kategori] || p.kategori,
      p.jenisPengadaan,
      p.metodePemilihan,
      p.tahunAnggaran,
      p.tahapan,
      STATUS_LABELS[p.status] || p.status,
      p.pagu,
      p.hps,
      p.nilaiKontrak,
      p.pemenang,
      p.sumberDana,
      p.lokasi,
      p.sumberData,
    ]
      .map(escapeCell)
      .join(',')
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spse-gresik-paket-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
