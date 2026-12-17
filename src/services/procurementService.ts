import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  ProcurementCategory,
  ProcurementInput,
  ProcurementPackage,
  ProcurementStatus,
  ScrapeLogEntry,
  UserBookmark,
} from '../types/procurement';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_KODE_REGEX = /^[a-zA-Z0-9_-]{2,64}$/;

const VALID_CATEGORIES = new Set<ProcurementCategory>([
  'tender',
  'non_tender',
  'pencatatan_non_tender',
  'pencatatan_swakelola',
  'pengadaan_darurat',
]);

const VALID_STATUSES = new Set<ProcurementStatus>(['aktif', 'evaluasi', 'selesai', 'batal']);

export function sanitizeKodePaket(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  if (VALID_KODE_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `GRS-${Date.now().toString(36).toUpperCase()}`;
}

function normalizeProcurementPayload(input: ProcurementInput) {
  const kodePaket = sanitizeKodePaket(input.kodePaket);
  const tahun = Number(input.tahunAnggaran);
  const tahunAnggaran =
    Number.isFinite(tahun) && tahun >= 2018 && tahun <= 2035 ? Math.round(tahun) : 2026;
  const kategori: ProcurementCategory = VALID_CATEGORIES.has(input.kategori)
    ? input.kategori
    : 'tender';
  const status: ProcurementStatus = VALID_STATUSES.has(input.status) ? input.status : 'aktif';

  const toMoney = (v: number) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : 0);

  return {
    kodePaket,
    namaPaket: (input.namaPaket || 'Paket Pengadaan Kabupaten Gresik').trim().slice(0, 300),
    satuanKerja: (input.satuanKerja || 'Pemerintah Kabupaten Gresik').trim().slice(0, 200),
    kategori,
    jenisPengadaan: (input.jenisPengadaan || 'Pengadaan Barang').trim().slice(0, 120),
    metodePemilihan: (input.metodePemilihan || 'Tender').trim().slice(0, 120),
    tahunAnggaran,
    tahapan: (input.tahapan || 'Tayang di SPSE').trim().slice(0, 160),
    status,
    pagu: toMoney(input.pagu),
    hps: toMoney(input.hps),
    nilaiKontrak: toMoney(input.nilaiKontrak),
    pemenang: (input.pemenang || '-').trim().slice(0, 200),
    sumberDana: (input.sumberDana || `APBD ${tahunAnggaran}`).trim().slice(0, 80),
    lokasi: (input.lokasi || 'Kabupaten Gresik').trim().slice(0, 200),
    sumberUrl: (input.sumberUrl || 'https://spse.inaproc.id/gresikkab/').trim().slice(0, 300),
    sumberData: input.sumberData || 'manual_entry',
    visibility: 'public' as const,
  };
}

export async function fetchPublicProcurements(): Promise<ProcurementPackage[]> {
  const path = 'procurements';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProcurementPackage, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProcurementPackage(
  input: ProcurementInput,
  isAdmin: boolean
): Promise<{ id: string; action: 'created' | 'updated' | 'skipped' }> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }

  const normalized = normalizeProcurementPayload(input);
  const docId = VALID_ID_REGEX.test(normalized.kodePaket)
    ? normalized.kodePaket
    : sanitizeKodePaket(normalized.kodePaket);
  const path = `procurements/${docId}`;
  const docRef = doc(db, 'procurements', docId);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(docRef, {
        ...normalized,
        importedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: docId, action: 'created' };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const existingData = existingSnap.data() as ProcurementPackage;
  const canEdit =
    isAdmin || (existingData.importedBy === uid && existingData.status !== 'selesai');

  if (!canEdit) {
    return { id: docId, action: 'skipped' };
  }

  try {
    await updateDoc(docRef, {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
    return { id: docId, action: 'updated' };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveBatchProcurements(
  items: ProcurementInput[],
  isAdmin: boolean
): Promise<{ created: number; updated: number; skipped: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }

  const existingList = await fetchPublicProcurements();
  const existingMap = new Map<string, ProcurementPackage>();
  for (const pkg of existingList) {
    existingMap.set(pkg.id, pkg);
  }

  let created = 0;
  let updated = 0;
  let skipped = 0;

  const dedupedById = new Map<string, ReturnType<typeof normalizeProcurementPayload>>();
  for (const item of items) {
    const normalized = normalizeProcurementPayload(item);
    const docId = VALID_ID_REGEX.test(normalized.kodePaket)
      ? normalized.kodePaket
      : sanitizeKodePaket(normalized.kodePaket);
    dedupedById.set(docId, normalized);
  }

  const batch = writeBatch(db);
  let pendingWrites = 0;

  for (const [docId, normalized] of dedupedById.entries()) {
    const docRef = doc(db, 'procurements', docId);
    const existingData = existingMap.get(docId);

    if (!existingData) {
      batch.set(docRef, {
        ...normalized,
        importedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created += 1;
      pendingWrites += 1;
    } else if (
      isAdmin ||
      (existingData.importedBy === uid && existingData.status !== 'selesai')
    ) {
      batch.update(docRef, {
        ...normalized,
        updatedAt: serverTimestamp(),
      });
      updated += 1;
      pendingWrites += 1;
    } else {
      skipped += 1;
    }
  }

  if (pendingWrites > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'procurements');
    }
  }

  return { created, updated, skipped };
}

export async function resetAndSeedProcurements(
  items: ProcurementInput[],
  isAdmin: boolean
): Promise<{ deleted: number; inserted: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid || !isAdmin) {
    throw new Error('Hanya admin terverifikasi yang dapat mereset ulang database.');
  }

  const existingList = await fetchPublicProcurements();
  const dedupedById = new Map<string, ReturnType<typeof normalizeProcurementPayload>>();
  for (const item of items) {
    const normalized = normalizeProcurementPayload(item);
    const docId = VALID_ID_REGEX.test(normalized.kodePaket)
      ? normalized.kodePaket
      : sanitizeKodePaket(normalized.kodePaket);
    dedupedById.set(docId, normalized);
  }

  const batch = writeBatch(db);
  let deleted = 0;
  let inserted = 0;

  for (const existingDoc of existingList) {
    if (!dedupedById.has(existingDoc.id)) {
      batch.delete(doc(db, 'procurements', existingDoc.id));
      deleted += 1;
    }
  }

  for (const [docId, normalized] of dedupedById.entries()) {
    batch.set(doc(db, 'procurements', docId), {
      ...normalized,
      importedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    inserted += 1;
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'procurements');
  }

  return { deleted, inserted };
}

export async function deleteProcurementPackage(packageId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(packageId)) {
    throw new Error('ID paket tidak valid.');
  }
  const path = `procurements/${packageId}`;
  try {
    await deleteDoc(doc(db, 'procurements', packageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchScrapeLogs(uid: string): Promise<ScrapeLogEntry[]> {
  const path = 'scrapeLogs';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ScrapeLogEntry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createScrapeLog(entry: {
  targetUrl: string;
  method: ScrapeLogEntry['method'];
  status: ScrapeLogEntry['status'];
  recordsParsed: number;
  recordsSaved: number;
  message: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `scrapeLogs/${logId}`;
  try {
    await setDoc(doc(db, 'scrapeLogs', logId), {
      ownerId: uid,
      targetUrl: entry.targetUrl.slice(0, 300),
      method: entry.method,
      status: entry.status,
      recordsParsed: Math.max(0, Math.round(entry.recordsParsed)),
      recordsSaved: Math.max(0, Math.round(entry.recordsSaved)),
      message: entry.message.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserBookmarks(uid: string): Promise<UserBookmark[]> {
  const path = 'bookmarks';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<UserBookmark, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertBookmark(params: {
  packageId: string;
  kodePaket: string;
  namaPaket: string;
  note: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }
  const bookmarkId = `${uid}_${params.packageId}`.slice(0, 128);
  const path = `bookmarks/${bookmarkId}`;
  const ref = doc(db, 'bookmarks', bookmarkId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        userId: uid,
        packageId: params.packageId,
        kodePaket: params.kodePaket.slice(0, 64),
        namaPaket: params.namaPaket.slice(0, 300),
        note: params.note.slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        note: params.note.slice(0, 400),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function removeBookmark(bookmarkId: string): Promise<void> {
  const path = `bookmarks/${bookmarkId}`;
  try {
    await deleteDoc(doc(db, 'bookmarks', bookmarkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
