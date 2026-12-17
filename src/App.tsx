import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddEditPackageModal } from './components/AddEditPackageModal';
import { BookmarksView } from './components/BookmarksView';
import { OverviewSection } from './components/OverviewSection';
import { PackageDetailDrawer } from './components/PackageDetailDrawer';
import { PackageExplorer } from './components/PackageExplorer';
import { ScrapeAndImportPanel } from './components/ScrapeAndImportPanel';
import { useAuth } from './context/AuthContext';
import {
  createScrapeLog,
  deleteProcurementPackage,
  fetchPublicProcurements,
  fetchScrapeLogs,
  fetchUserBookmarks,
  removeBookmark,
  resetAndSeedProcurements,
  saveBatchProcurements,
  saveProcurementPackage,
  upsertBookmark,
} from './services/procurementService';
import {
  ProcurementCategory,
  ProcurementInput,
  ProcurementPackage,
  ScrapeLogEntry,
  UserBookmark,
} from './types/procurement';

type ActiveTab = 'beranda' | 'paket' | 'scrape' | 'pantauan';

export default function App() {
  const { user, authReady, isAdmin, authError, signInWithGoogle, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');
  const [selectedCategory, setSelectedCategory] = useState<ProcurementCategory | 'all'>('all');

  const [packages, setPackages] = useState<ProcurementPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [scrapeLogs, setScrapeLogs] = useState<ScrapeLogEntry[]>([]);
  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);

  const [detailPackage, setDetailPackage] = useState<ProcurementPackage | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<ProcurementPackage | null>(null);
  const [syncingVerified, setSyncingVerified] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (activeTab === 'scrape' && !isAdmin) {
      setActiveTab('beranda');
    }
  }, [activeTab, isAdmin]);

  const loadPublicData = useCallback(async () => {
    setLoadingPackages(true);
    try {
      const list = await fetchPublicProcurements();
      list.sort((a, b) => (b.tahunAnggaran - a.tahunAnggaran) || (b.pagu - a.pagu));
      setPackages(list);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat daftar paket dari Firestore.',
      });
    } finally {
      setLoadingPackages(false);
    }
  }, []);

  const loadUserPrivateData = useCallback(async () => {
    if (!authReady || !user) {
      setScrapeLogs([]);
      setBookmarks([]);
      return;
    }
    try {
      const bms = await fetchUserBookmarks(user.uid);
      setBookmarks(bms);
      if (isAdmin) {
        const logs = await fetchScrapeLogs(user.uid);
        setScrapeLogs(logs);
      } else {
        setScrapeLogs([]);
      }
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat data pengguna dari Firestore.',
      });
    }
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    loadUserPrivateData();
  }, [loadUserPrivateData]);

  const packagesById = useMemo(() => {
    const map = new Map<string, ProcurementPackage>();
    for (const p of packages) {
      map.set(p.id, p);
    }
    return map;
  }, [packages]);

  const bookmarksByPkgId = useMemo(() => {
    const map = new Map<string, UserBookmark>();
    for (const bm of bookmarks) {
      map.set(bm.packageId, bm);
    }
    return map;
  }, [bookmarks]);

  const bookmarkedIds = useMemo(
    () => new Set<string>(bookmarks.map((b) => b.packageId)),
    [bookmarks]
  );

  const handleSaveBatchToFirebase = async (
    items: ProcurementInput[],
    meta: {
      targetUrl: string;
      method: ScrapeLogEntry['method'];
      message: string;
    }
  ) => {
    const result = await saveBatchProcurements(items, isAdmin);
    if (isAdmin) {
      await createScrapeLog({
        targetUrl: meta.targetUrl,
        method: meta.method,
        status: 'success',
        recordsParsed: items.length,
        recordsSaved: result.created + result.updated,
        message: meta.message,
      });
    }
    await Promise.all([loadPublicData(), loadUserPrivateData()]);
    return result;
  };

  const handleRecordBlockedAttempt = async (meta: {
    targetUrl: string;
    method: ScrapeLogEntry['method'];
    status: ScrapeLogEntry['status'];
    message: string;
  }) => {
    if (!isAdmin) return;
    await createScrapeLog({
      targetUrl: meta.targetUrl,
      method: meta.method,
      status: meta.status,
      recordsParsed: 0,
      recordsSaved: 0,
      message: meta.message,
    });
    await loadUserPrivateData();
  };

  const handleResetAndSeed = async (): Promise<{ deleted: number; inserted: number }> => {
    if (!user || !isAdmin) {
      throw new Error('Hanya admin yang dapat mereset ulang database.');
    }
    setSyncingVerified(true);
    setBannerMsg(null);
    try {
      const res = await fetch('/api/verified-gresik-catalog');
      const data = await res.json();
      const items: ProcurementInput[] = data.packages || [];
      const result = await resetAndSeedProcurements(items, isAdmin);
      await createScrapeLog({
        targetUrl: 'https://spse.inaproc.id/gresikkab/',
        method: 'verified_sync',
        status: 'success',
        recordsParsed: items.length,
        recordsSaved: result.inserted,
        message: `Reset database: ${result.deleted} data lama dihapus, ${result.inserted} paket dimasukkan.`,
      });
      await Promise.all([loadPublicData(), loadUserPrivateData()]);
      setBannerMsg({
        type: 'info',
        text: `Reset ulang selesai: ${result.deleted} data lama dihapus dan ${result.inserted} paket tender TA 2026 berhasil dimasukkan ke Firebase.`,
      });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mereset database.';
      setBannerMsg({ type: 'error', text: msg });
      throw err;
    } finally {
      setSyncingVerified(false);
    }
  };

  const handleSaveManualOrEdit = async (input: ProcurementInput) => {
    await saveProcurementPackage(input, isAdmin);
    await loadPublicData();
    if (detailPackage && detailPackage.kodePaket === input.kodePaket) {
      setDetailPackage(null);
    }
    setBannerMsg({
      type: 'info',
      text: `Paket ${input.kodePaket} berhasil disimpan ke Firebase Firestore.`,
    });
  };

  const handleDeletePackage = async (pkg: ProcurementPackage) => {
    await deleteProcurementPackage(pkg.id);
    await loadPublicData();
    setBannerMsg({
      type: 'info',
      text: `Paket ${pkg.kodePaket} telah dihapus dari Firestore.`,
    });
  };

  const handleSaveBookmark = async (pkg: ProcurementPackage, note: string) => {
    await upsertBookmark({
      packageId: pkg.id,
      kodePaket: pkg.kodePaket,
      namaPaket: pkg.namaPaket,
      note,
    });
    await loadUserPrivateData();
    setBannerMsg({
      type: 'info',
      text: `Paket ${pkg.kodePaket} disimpan ke daftar pantauan Anda.`,
    });
  };

  const handleRemoveBookmark = async (bookmarkId: string) => {
    await removeBookmark(bookmarkId);
    await loadUserPrivateData();
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'beranda', label: 'Beranda' },
    { id: 'paket', label: 'Cari Paket' },
    ...(isAdmin ? [{ id: 'scrape' as const, label: 'Scrape & Impor' }] : []),
    { id: 'pantauan', label: 'Pantauan' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('beranda')}
            className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            SPSE Gresik
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-teal-700 text-slate-900 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {!authReady ? (
              <span className="text-xs text-slate-400 whitespace-nowrap">Memuat...</span>
            ) : user ? (
              <button
                type="button"
                onClick={signOut}
                title={user.email || 'Akun Google'}
                className="px-4 py-2 text-xs font-medium bg-slate-100 text-slate-800 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Keluar ({user.displayName?.split(' ')[0] || 'Akun'})
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                Masuk Google
              </button>
            )}
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 ${
                activeTab === item.id ? 'text-teal-700 font-semibold' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {(bannerMsg || authError) && (
          <div
            className={`px-4 py-3 rounded-md border text-xs sm:text-sm flex items-center justify-between gap-4 ${
              bannerMsg?.type === 'error' || authError
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-teal-50 border-teal-200 text-teal-900'
            }`}
          >
            <span>{authError || bannerMsg?.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="text-xs font-medium underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {activeTab === 'beranda' && (
          <OverviewSection
            packages={packages}
            loading={loadingPackages}
            isAdmin={isAdmin}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              setActiveTab('paket');
            }}
            onOpenScraper={() => {
              if (isAdmin) setActiveTab('scrape');
            }}
            onResetAndSeed={handleResetAndSeed}
            syncingVerified={syncingVerified}
          />
        )}

        {activeTab === 'paket' && (
          <PackageExplorer
            packages={packages}
            loading={loadingPackages}
            isAdmin={isAdmin}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            onSelectPackage={(pkg) => setDetailPackage(pkg)}
            onAddManual={() => {
              setEditingPackage(null);
              setModalOpen(true);
            }}
            onResetAndSeed={handleResetAndSeed}
            onOpenScraper={() => {
              if (isAdmin) setActiveTab('scrape');
            }}
            syncingVerified={syncingVerified}
            bookmarkedIds={bookmarkedIds}
          />
        )}

        {activeTab === 'scrape' && isAdmin && (
          <ScrapeAndImportPanel
            isSignedIn={Boolean(user)}
            onSignIn={signInWithGoogle}
            onSaveToFirebase={handleSaveBatchToFirebase}
            onResetAndSeed={handleResetAndSeed}
            onRecordBlockedAttempt={handleRecordBlockedAttempt}
            scrapeLogs={scrapeLogs}
          />
        )}

        {activeTab === 'pantauan' && (
          <BookmarksView
            isSignedIn={Boolean(user)}
            onSignIn={signInWithGoogle}
            bookmarks={bookmarks}
            packagesById={packagesById}
            onSelectPackage={(pkg) => setDetailPackage(pkg)}
            onRemoveBookmark={handleRemoveBookmark}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-slate-500">
          <div>
            Portal Data Pengadaan Kabupaten Gresik · Referensi{' '}
            <a
              href="https://spse.inaproc.id/gresikkab/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 hover:underline"
            >
              spse.inaproc.id/gresikkab
            </a>
          </div>
          <div>
            Helpdesk LPSE Kab. Gresik: (031) 3953034 · WhatsApp 0821-1344-5733
          </div>
        </div>
      </footer>

      <PackageDetailDrawer
        pkg={detailPackage}
        onClose={() => setDetailPackage(null)}
        canModify={Boolean(isAdmin && detailPackage)}
        isBookmarked={detailPackage ? bookmarkedIds.has(detailPackage.id) : false}
        existingBookmark={detailPackage ? bookmarksByPkgId.get(detailPackage.id) : undefined}
        isSignedIn={Boolean(user)}
        onSaveBookmark={handleSaveBookmark}
        onRemoveBookmark={handleRemoveBookmark}
        onEdit={(pkg) => {
          setDetailPackage(null);
          setEditingPackage(pkg);
          setModalOpen(true);
        }}
        onDelete={handleDeletePackage}
      />

      {isAdmin && (
        <AddEditPackageModal
          open={modalOpen}
          initialPackage={editingPackage}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveManualOrEdit}
        />
      )}
    </div>
  );
}
