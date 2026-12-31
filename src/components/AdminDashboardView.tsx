import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CalendarX2,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  ImagePlus,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { DEFAULT_SITE_SETTINGS } from '../data/defaultSeed';
import {
  blockDateManually,
  deleteBooking,
  deletePackage,
  getAdminBookings,
  getAllPackages,
  getAllPortfolioPhotos,
  isSupabaseConfigured,
  savePackage,
  signOutAdmin,
  subscribeToStudioChanges,
  syncExistingBookingToGoogleSheet,
  updateBooking,
  updateSiteSettings,
  uploadStudioImageFromGallery,
} from '../services/studioRepository';
import type {
  BookingRecord,
  BookingStatus,
  ExternalBookingMode,
  HeroPreset,
  PhotographyPackage,
  PortfolioShowcaseItem,
  PortalMode,
  SiteSettings,
} from '../types/studio';
import { formatIdrCurrency, formatIndonesianDate, getTodayWibDateString } from '../utils/dates';
import { isSafeHttpUrl, normalizePortalUrl } from '../utils/urlNormalizer';
import { sanitizeWhatsAppNumber } from '../utils/bookingValidation';
import { getPaymentOptionLabel, getPaymentStatusLabel } from '../utils/paymentSchedule';
import { buildSeparatedStudioLinks, isVercelPreviewHostname } from '../utils/appRouting';
import { AdminFinanceTab } from './AdminFinanceTab';
import { AdminGalleryTab } from './AdminGalleryTab';
import { AdminInvoiceTab } from './AdminInvoiceTab';
import { AdminSlotManager } from './AdminSlotManager';
import { BookingDetailModal, type BookingPaymentPatch } from './BookingDetailModal';
import { EditorialImage } from './EditorialImage';

type AdminTab = 'bookings' | 'finance' | 'invoice' | 'gallery' | 'appearance' | 'packages' | 'portals';

interface AdminDashboardViewProps {
  adminEmail: string;
  settings: SiteSettings;
  onSettingsUpdated: (next: SiteSettings) => void;
  onPackagesUpdated: () => Promise<void>;
  onPortfolioUpdated: () => Promise<void>;
  onCalendarUpdated: () => Promise<void>;
  onSignedOut: () => void;
}

const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Menunggu',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  blocked: 'Diblokir',
};

const HERO_PRESET_OPTIONS: Array<{
  id: HeroPreset;
  name: string;
  description: string;
}> = [
  {
    id: 'split',
    name: 'Asymmetric Editorial Split',
    description: 'Tipografi editorial di kiri berpasangan dengan bingkai potret tinggi di kanan.',
  },
  {
    id: 'cover',
    name: 'Full-Bleed Lookbook Cover',
    description: 'Foto sampul penuh berlatar gelap hangat dengan tipografi putih kontras tinggi.',
  },
  {
    id: 'trio',
    name: 'Curated 3-Frame Triptych',
    description: 'Judul pembuka di atas diikuti tiga bingkai kurasi foto berdampingan.',
  },
];

export function AdminDashboardView({
  adminEmail,
  settings,
  onSettingsUpdated,
  onPackagesUpdated,
  onPortfolioUpdated,
  onCalendarUpdated,
  onSignedOut,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [packages, setPackages] = useState<PhotographyPackage[]>([]);
  const [portfolioPhotos, setPortfolioPhotos] = useState<PortfolioShowcaseItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Bookings filter & manual block state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [blockDateInput, setBlockDateInput] = useState('');
  const [blockNoteInput, setBlockNoteInput] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [invoicePrefillBooking, setInvoicePrefillBooking] = useState<BookingRecord | null>(null);
  const [confirmDeleteBookingId, setConfirmDeleteBookingId] = useState<string | null>(null);
  const [deletingBookingId, setDeletingBookingId] = useState<string | null>(null);

  // Settings & Portal form state
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingHeroKey, setUploadingHeroKey] = useState<string | null>(null);

  // Package create/edit state
  const [packageFilterCat, setPackageFilterCat] = useState<string>('Semua');
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgCategory, setPkgCategory] = useState('Graduation');
  const [pkgDuration, setPkgDuration] = useState('1 Jam Sesi');
  const [pkgPrice, setPkgPrice] = useState('400000');
  const [pkgDeliverables, setPkgDeliverables] = useState('');
  const [pkgSortOrder, setPkgSortOrder] = useState('1');
  const [pkgActive, setPkgActive] = useState(true);

  const todayWib = getTodayWibDateString();

  const loadAdminData = async (silent = false) => {
    if (!silent) setLoadingData(true);
    try {
      const [bkList, pkgList, photoList] = await Promise.all([
        getAdminBookings(),
        getAllPackages(),
        getAllPortfolioPhotos().catch(() => []),
      ]);
      setBookings(bkList);
      setPackages(pkgList);
      setPortfolioPhotos(photoList);
      setNoteDrafts((prev) => {
        const next: Record<string, string> = {};
        for (const b of bkList) {
          next[b.id] = prev[b.id] !== undefined ? prev[b.id] : b.admin_note ?? '';
        }
        return next;
      });
    } catch {
      if (!silent) {
        setFeedback({ type: 'error', text: 'Gagal memuat data admin. Periksa sesi Anda.' });
      }
    } finally {
      if (!silent) setLoadingData(false);
    }
  };

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    void loadAdminData();

    const unsubscribe = subscribeToStudioChanges({
      includeAdminBookings: true,
      onSync: (scope) => {
        if (scope === 'bookings' || scope === 'packages' || scope === 'portfolio' || scope === 'all') {
          void loadAdminData(true);
        }
        if (scope === 'bookings' || scope === 'all') {
          void onCalendarUpdated();
        }
      },
    });

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadAdminData(true);
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleStatusChange = async (id: string, nextStatus: BookingStatus) => {
    try {
      const updated = await updateBooking(id, { status: nextStatus });
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
      await onCalendarUpdated();
      showToast('success', `Status booking ${updated.booking_code} diperbarui menjadi ${STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'DATE_ALREADY_BOOKED') {
        showToast('error', 'Tanggal tersebut sudah terisi oleh booking aktif lainnya.');
      } else {
        showToast('error', 'Gagal memperbarui status booking.');
      }
    }
  };

  const handleSaveAdminNote = async (id: string, overrideNote?: string) => {
    const nextNote = overrideNote !== undefined ? overrideNote : noteDrafts[id] ?? '';
    try {
      const updated = await updateBooking(id, { admin_note: nextNote });
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
      setNoteDrafts((prev) => ({ ...prev, [id]: updated.admin_note ?? nextNote }));
      showToast('success', `Catatan admin untuk ${updated.booking_code} disimpan.`);
    } catch {
      showToast('error', 'Gagal menyimpan catatan admin.');
    }
  };

  const handleUpdatePaymentInfo = async (id: string, patch: BookingPaymentPatch) => {
    try {
      const updated = await updateBooking(id, patch);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
      showToast(
        'success',
        `Pembayaran ${updated.booking_code} diperbarui (${getPaymentStatusLabel(updated.payment_status)}).`
      );
    } catch {
      showToast('error', 'Gagal memperbarui status pembayaran booking.');
    }
  };

  const handleCreateInvoiceFromBooking = (booking: BookingRecord) => {
    setSelectedBookingId(null);
    setInvoicePrefillBooking(booking);
    setActiveTab('invoice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteBooking = async (booking: BookingRecord) => {
    setDeletingBookingId(booking.id);
    try {
      await deleteBooking(booking.id);
      setBookings((prev) => prev.filter((b) => b.id !== booking.id));
      setNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[booking.id];
        return next;
      });
      if (selectedBookingId === booking.id) {
        setSelectedBookingId(null);
      }
      if (invoicePrefillBooking?.id === booking.id) {
        setInvoicePrefillBooking(null);
      }
      setConfirmDeleteBookingId((prev) => (prev === booking.id ? null : prev));
      await onCalendarUpdated();
      showToast(
        'success',
        `Booking ${booking.booking_code} dihapus dari daftar web (data di Google Sheet tetap aman).`
      );
    } catch {
      showToast('error', 'Gagal menghapus booking dari daftar pemesanan.');
    } finally {
      setDeletingBookingId((prev) => (prev === booking.id ? null : prev));
    }
  };

  const handleSyncBookingToSheet = async (booking: BookingRecord) => {
    const ok = await syncExistingBookingToGoogleSheet(booking);
    if (ok) {
      showToast(
        'success',
        `Data booking ${booking.booking_code} (${booking.client_name}) dikirim ke Google Sheet.`
      );
    } else {
      showToast(
        'error',
        `Gagal mengirim ${booking.booking_code} ke Google Sheet. Coba ulangi beberapa detik lagi.`
      );
    }
  };

  const handleBlockDate = async (e: FormEvent) => {
    e.preventDefault();
    if (!blockDateInput) {
      showToast('error', 'Pilih tanggal yang ingin diblokir.');
      return;
    }
    try {
      const created = await blockDateManually(blockDateInput, blockNoteInput);
      setBookings((prev) => [...prev, created].sort((a, b) => a.booking_date.localeCompare(b.booking_date)));
      setBlockDateInput('');
      setBlockNoteInput('');
      setShowBlockForm(false);
      await onCalendarUpdated();
      showToast('success', `Tanggal ${formatIndonesianDate(created.booking_date, false)} berhasil diblokir.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'DATE_ALREADY_BOOKED') {
        showToast('error', 'Tanggal ini sudah memiliki jadwal aktif/diblokir.');
      } else {
        showToast('error', 'Gagal memblokir tanggal.');
      }
    }
  };

  const handleSaveSettingsForm = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const saved = await updateSiteSettings(draftSettings);
      onSettingsUpdated(saved);
      showToast('success', 'Pengaturan situs dan opening layout berhasil disimpan.');
    } catch {
      showToast('error', 'Gagal menyimpan pengaturan situs.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadHeroPhotoFromGallery = async (
    fieldKey: 'hero_image_main' | 'hero_image_secondary' | 'hero_image_tertiary',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingHeroKey(fieldKey);
    try {
      const uploadedSrc = await uploadStudioImageFromGallery(file, 'hero');
      const nextDraft = { ...draftSettings, [fieldKey]: uploadedSrc };
      setDraftSettings(nextDraft);
      const saved = await updateSiteSettings({ [fieldKey]: uploadedSrc });
      onSettingsUpdated(saved);
      showToast('success', 'Foto hero baru dari galeri berhasil diunggah dan disimpan permanen.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto hero.';
      showToast('error', msg);
    } finally {
      setUploadingHeroKey(null);
    }
  };

  const handleResetHeroPhoto = async (
    fieldKey: 'hero_image_main' | 'hero_image_secondary' | 'hero_image_tertiary'
  ) => {
    const defaultVal = DEFAULT_SITE_SETTINGS[fieldKey];
    setDraftSettings((prev) => ({ ...prev, [fieldKey]: defaultVal }));
    try {
      const saved = await updateSiteSettings({ [fieldKey]: defaultVal });
      onSettingsUpdated(saved);
      showToast('success', 'Foto hero dikembalikan ke foto bawaan studio.');
    } catch {
      showToast('error', 'Gagal mengembalikan foto bawaan.');
    }
  };

  const resetPkgForm = () => {
    setEditingPkgId(null);
    setPkgName('');
    setPkgCategory('Wedding');
    setPkgDuration('8 Jam Liputan');
    setPkgPrice('5000000');
    setPkgDeliverables('');
    setPkgSortOrder(String(packages.length + 1));
    setPkgActive(true);
  };

  const handleEditPackage = (pkg: PhotographyPackage) => {
    setEditingPkgId(pkg.id);
    setPkgName(pkg.name);
    setPkgCategory(pkg.category);
    setPkgDuration(pkg.duration_label);
    setPkgPrice(String(pkg.price_idr));
    setPkgDeliverables(pkg.deliverables);
    setPkgSortOrder(String(pkg.sort_order));
    setPkgActive(pkg.is_active);
  };

  const handleSavePackageForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) {
      showToast('error', 'Nama paket wajib diisi.');
      return;
    }
    try {
      const saved = await savePackage({
        id: editingPkgId ?? undefined,
        name: pkgName.trim(),
        category: pkgCategory.trim() || 'Wedding',
        duration_label: pkgDuration.trim() || '8 Jam Liputan',
        price_idr: Number(pkgPrice) || 0,
        deliverables: pkgDeliverables.trim(),
        sort_order: Number(pkgSortOrder) || 0,
        is_active: pkgActive,
      });
      setPackages((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const list = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
        return list.sort((a, b) => a.sort_order - b.sort_order);
      });
      await onPackagesUpdated();
      resetPkgForm();
      showToast('success', `Paket "${saved.name}" berhasil disimpan.`);
    } catch {
      showToast('error', 'Gagal menyimpan paket.');
    }
  };

  const handleDeletePackage = async (pkg: PhotographyPackage) => {
    try {
      await deletePackage(pkg.id);
      setPackages((prev) => prev.filter((p) => p.id !== pkg.id));
      await onPackagesUpdated();
      showToast('success', `Paket "${pkg.name}" dihapus.`);
    } catch {
      showToast('error', 'Gagal menghapus paket.');
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    onSignedOut();
  };

  const { clientUrl, adminUrl } = buildSeparatedStudioLinks(
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const isPreviewHost =
    typeof window !== 'undefined' && isVercelPreviewHostname(window.location.hostname);

  const handleCopyLink = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('success', `${label} berhasil disalin ke clipboard.`);
    } catch {
      showToast('error', `Salin manual tautan ini: ${url}`);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.booking_code.toLowerCase().includes(q) ||
      b.client_name.toLowerCase().includes(q) ||
      b.event_location.toLowerCase().includes(q) ||
      b.package_name.toLowerCase().includes(q)
    );
  });

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;
  const blockedCount = bookings.filter((b) => b.status === 'blocked').length;

  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#F5F5F5]">
      {/* Workspace Top Bar */}
      <header className="border-b border-[#F5F5F5]/12 bg-[#141414]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-8">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-editorial text-xl font-medium text-[#F5F5F5]">
              {settings.vendor_name}
            </span>
            <span className="text-[#9A9893]" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-[#F5F5F5]">Panel Studio</span>
            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] text-[#C9A982]">
              {isSupabaseConfigured() ? 'Supabase' : 'Lokal'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden md:inline text-xs text-[#9A9893] mr-1">{adminEmail}</span>
            <button
              type="button"
              onClick={() => handleCopyLink(clientUrl, 'Link khusus Client')}
              className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/16 bg-[#0D0D0D] px-3 py-2 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:border-[#C9A982] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-[#C9A982]" aria-hidden="true" />
              <span>Salin Link</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/16 px-3 py-2 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:border-[#C9A982]"
            >
              <span>Web Klien</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 bg-[#F5F5F5] px-3.5 py-2 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-[1280px] px-5 md:px-8">
          <div
            role="tablist"
            aria-label="Menu admin"
            className="flex items-center gap-6 overflow-x-auto dark-scroll"
          >
            {(
              [
                { id: 'bookings', label: 'Booking & Slot' },
                { id: 'finance', label: 'Keuangan' },
                { id: 'invoice', label: 'Invoice' },
                { id: 'gallery', label: 'Galeri' },
                { id: 'appearance', label: 'Tampilan' },
                { id: 'packages', label: 'Paket' },
                { id: 'portals', label: 'Portal' },
              ] as Array<{ id: AdminTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 border-b-2 py-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#C9A982] text-[#F5F5F5]'
                      : 'border-transparent text-[#9A9893] hover:text-[#F5F5F5]'
                  }`}
                >
                  {tab.id === 'finance' && <Wallet className="h-3.5 w-3.5 text-[#C9A982]" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-5 py-8 md:px-8">
        {feedback && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between gap-4 border px-4 py-3 text-xs ${
              feedback.type === 'success'
                ? 'border-[#C9A982]/35 bg-[#141414] text-[#F5F5F5]'
                : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Prominent Separated Studio Links Card (Always accessible to Admin, never on Client pages) */}
        <section
          aria-label="Tautan resmi client dan admin"
          className="mb-6 border border-[#F5F5F5]/12 bg-[#141414] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#C9A982]">
                Tautan Resmi Terpisah · Otomatis Mengikuti Domain Deploy
              </p>
              <p className="mt-1 text-xs text-[#9A9893]">
                Bagikan hanya <strong>Link Khusus Client</strong> ke calon klien (tanpa akses admin).
                Simpan <strong>Link Khusus Admin</strong> untuk pengelolaan studio.
              </p>
            </div>
            {!isSupabaseConfigured() && (
              <span className="border border-[#C9A982]/35 bg-[#1B1B1B] px-2.5 py-1 text-[11px] font-medium text-[#9A9893]">
                Mode Lokal (Belum Sinkron Antar Perangkat)
              </span>
            )}
          </div>

          {isPreviewHost && (
            <div className="mt-3 flex items-start gap-2 border border-[#C9A982]/45 bg-[#1B1B1B] px-3.5 py-2.5 text-xs text-[#F5F5F5]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A982]" />
              <span>
                Anda sedang membuka URL Preview Vercel. Jangan kirim URL Preview ke klien karena
                Vercel mewajibkan login Vercel—buka domain produksi utama Anda dan pastikan Vercel
                Deployment Protection tidak mengunci produksi.
              </span>
            </div>
          )}

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F5F5F5]/10 bg-[#0D0D0D] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                  Link Khusus Client (Publik)
                </p>
                <p className="tabular-nums-mono mt-0.5 truncate text-xs text-[#F5F5F5]">
                  {clientUrl}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyLink(clientUrl, 'Link khusus Client')}
                  className="inline-flex items-center gap-1.5 bg-[#F5F5F5] px-3 py-1.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] cursor-pointer"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Salin</span>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Halo! Silakan cek portofolio, pricelist, dan ketersediaan tanggal ${settings.vendor_name} di sini: ${clientUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border border-[#F5F5F5]/15 px-2.5 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B]"
                >
                  Bagikan WA
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F5F5F5]/10 bg-[#0D0D0D] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9A9893]">
                  Link Khusus Admin (Privat)
                </p>
                <p className="tabular-nums-mono mt-0.5 truncate text-xs text-[#F5F5F5]">
                  {adminUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyLink(adminUrl, 'Link khusus Admin')}
                className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/25 px-3 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] shrink-0 cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Salin</span>
              </button>
            </div>
          </div>

          {!isSupabaseConfigured() && (
            <details className="mt-3 border border-[#F5F5F5]/10 bg-[#0D0D0D] px-4 py-2.5 text-xs text-[#9A9893]">
              <summary className="cursor-pointer font-medium text-[#F5F5F5]">
                Cara agar booking klien &amp; foto galeri tersinkron otomatis ke semua HP/perangkat
              </summary>
              <ol className="mt-2 list-decimal space-y-1 pl-4 leading-relaxed">
                <li>
                  Jalankan isi berkas <strong>supabase/schema.sql</strong> di Supabase SQL Editor
                  proyek Anda, lalu buat 1 akun Admin dan tambahkan{' '}
                  <code>{`{"role":"admin"}`}</code> pada <em>app_metadata</em> di Supabase Auth.
                </li>
                <li>
                  Di Vercel Dashboard → <strong>Settings → Environment Variables</strong>, isi{' '}
                  <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> lalu
                  Redeploy proyek Vercel Anda.
                </li>
                <li>
                  Di Vercel → <strong>Settings → Deployment Protection</strong>, matikan proteksi
                  pada domain produksi agar klien dapat membuka Link Client tanpa login Vercel.
                </li>
              </ol>
            </details>
          )}
        </section>

        {/* TAB 1: BOOKINGS */}
        {activeTab === 'bookings' && (
          <div className="space-y-6">
            {/* Multi-Booking Slot & Capacity Manager */}
            <AdminSlotManager
              bookings={bookings}
              settings={settings}
              todayWib={todayWib}
              onSaveSettings={async (patch) => {
                const saved = await updateSiteSettings(patch);
                onSettingsUpdated(saved);
              }}
              onBlockSlot={async (dateIso, note, slotKey) => {
                const created = await blockDateManually(dateIso, note, slotKey);
                setBookings((prev) =>
                  [...prev, created].sort((a, b) => a.booking_date.localeCompare(b.booking_date))
                );
                await onCalendarUpdated();
              }}
              onUnblockBooking={async (bookingId) => {
                const updated = await updateBooking(bookingId, { status: 'cancelled' });
                setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
                await onCalendarUpdated();
              }}
            />

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 gap-px border border-[#F5F5F5]/12 bg-[#F5F5F5]/12 md:grid-cols-4 rounded-[2px] overflow-hidden">
              <div className="bg-[#141414] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893]">
                  Menunggu
                </p>
                <p className="tabular-nums-mono mt-1 text-3xl font-medium text-[#C9A982]">
                  {pendingCount}
                </p>
              </div>
              <div className="bg-[#141414] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893]">
                  Terkonfirmasi
                </p>
                <p className="tabular-nums-mono mt-1 text-3xl font-medium text-[#F5F5F5]">
                  {confirmedCount}
                </p>
              </div>
              <div className="bg-[#141414] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893]">
                  Selesai
                </p>
                <p className="tabular-nums-mono mt-1 text-3xl font-medium text-[#F5F5F5]">
                  {completedCount}
                </p>
              </div>
              <div className="bg-[#141414] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893]">
                  Diblokir
                </p>
                <p className="tabular-nums-mono mt-1 text-3xl font-medium text-[#9A9893]">
                  {blockedCount}
                </p>
              </div>
            </div>

            {/* Filter & Block Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F5F5F5]/12 bg-[#141414] p-4 rounded-[2px]">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode booking, nama klien, paket, atau kota..."
                  aria-label="Cari booking"
                  className="w-full sm:w-80 border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | BookingStatus)}
                  aria-label="Filter status booking"
                  className="border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
                >
                  <option value="all">Semua Status</option>
                  <option value="pending">Menunggu</option>
                  <option value="confirmed">Terkonfirmasi</option>
                  <option value="completed">Selesai</option>
                  <option value="cancelled">Dibatalkan</option>
                  <option value="blocked">Diblokir Manual</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void loadAdminData();
                    void onCalendarUpdated();
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#C9A982]" aria-hidden="true" />
                  <span>Segarkan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBlockForm((prev) => !prev)}
                  className="inline-flex items-center gap-2 border border-[#F5F5F5]/25 bg-[#F5F5F5] px-4 py-2 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] hover:border-[#C9A982] cursor-pointer"
                >
                  <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showBlockForm ? 'Tutup Form Blokir' : 'Blokir Tanggal Manual'}</span>
                </button>
              </div>
            </div>

            {showBlockForm && (
              <form
                onSubmit={handleBlockDate}
                className="grid gap-4 border border-[#C9A982]/35 bg-[#141414] p-5 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-3">
                  <label htmlFor="block-date-input" className="block text-xs font-medium">
                    Tanggal yang Diblokir
                  </label>
                  <input
                    id="block-date-input"
                    type="date"
                    min={todayWib}
                    value={blockDateInput}
                    onChange={(e) => setBlockDateInput(e.target.value)}
                    className="tabular-nums-mono mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-xs rounded-[2px]"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label htmlFor="block-note-input" className="block text-xs font-medium">
                    Alasan / Catatan Internal
                  </label>
                  <input
                    id="block-note-input"
                    type="text"
                    value={blockNoteInput}
                    onChange={(e) => setBlockNoteInput(e.target.value)}
                    placeholder="Contoh: Jadwal libur tim / sesi privat"
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-xs rounded-[2px]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    className="w-full bg-[#C9A982] px-4 py-2.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#F5F5F5] cursor-pointer"
                  >
                    Kunci Tanggal
                  </button>
                </div>
              </form>
            )}

            {/* Bookings List */}
            {loadingData ? (
              <div className="border border-[#F5F5F5]/12 bg-[#141414] p-8 text-center text-xs text-[#9A9893]">
                Memuat daftar reservasi...
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="border border-[#F5F5F5]/12 bg-[#141414] p-10 text-center text-sm text-[#9A9893]">
                Belum ada booking yang cocok dengan filter saat ini.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBookings.map((item) => {
                  const waDigits = sanitizeWhatsAppNumber(item.client_whatsapp);
                  const matchedPkg = item.package_id
                    ? packages.find((p) => p.id === item.package_id)
                    : packages.find((p) => p.name === item.package_name);
                  return (
                    <article
                      key={item.id}
                      className="border border-[#F5F5F5]/12 bg-[#141414] p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F5F5F5]/10 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9893]">
                            <span className="tabular-nums-mono font-medium text-[#F5F5F5]">
                              {item.booking_code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums-mono text-[#C9A982] font-medium">
                              {formatIndonesianDate(item.booking_date)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.session_time}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(item.id)}
                            className="mt-1 text-left font-editorial text-2xl font-normal text-[#F5F5F5] underline-offset-4 hover:text-[#C9A982] hover:underline cursor-pointer"
                            title="Klik untuk melihat detail lengkap pemesanan"
                          >
                            {item.client_name}
                            {item.partner_or_brand ? ` & ${item.partner_or_brand}` : ''}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#9A9893]">
                            {matchedPkg && (
                              <>
                                <span className="font-medium text-[#C9A982]">
                                  {matchedPkg.category}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="font-medium text-[#F5F5F5]">{item.package_name}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.event_location}</span>
                            {item.client_instagram && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.client_instagram}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="border border-[#F5F5F5]/15 bg-[#0D0D0D] px-2.5 py-1 text-xs font-medium text-[#F5F5F5]">
                            Status: {STATUS_LABELS[item.status]}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(item.id)}
                            aria-label={`Detail pemesanan ${item.client_name}`}
                            className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/25 bg-[#0D0D0D] px-2.5 py-1 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                          >
                            <Eye className="h-3 w-3 text-[#C9A982]" aria-hidden="true" />
                            <span>Detail Pemesanan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCreateInvoiceFromBooking(item)}
                            aria-label={`Buat faktur invoice untuk ${item.client_name}`}
                            className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/18 bg-[#0D0D0D] px-2.5 py-1 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                          >
                            <FileText className="h-3 w-3 text-[#C9A982]" aria-hidden="true" />
                            <span>Invoice</span>
                          </button>
                          {waDigits && (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 border border-[#F5F5F5]/15 px-2.5 py-1 text-xs font-medium text-[#F5F5F5] hover:bg-[#1B1B1B]"
                            >
                              <span>WhatsApp</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 md:grid-cols-12 md:items-end">
                        <div className="md:col-span-5 text-xs text-[#9A9893] space-y-1">
                          {item.client_email && <p>Email: {item.client_email}</p>}
                          {item.client_whatsapp && (
                            <p className="tabular-nums-mono">WA: {item.client_whatsapp}</p>
                          )}
                          {item.status !== 'blocked' && (
                            <p className="text-[#F5F5F5]">
                              Pembayaran:{' '}
                              <span className="font-medium">
                                {getPaymentOptionLabel(item.payment_option)}
                              </span>
                              {(item.dp_amount_idr ?? 0) > 0 && (
                                <>
                                  {' · '}
                                  <span className="tabular-nums-mono">
                                    {formatIdrCurrency(item.dp_amount_idr ?? 0)}
                                  </span>
                                </>
                              )}
                              {' · '}
                              <span className="font-medium text-[#C9A982]">
                                {getPaymentStatusLabel(item.payment_status)}
                              </span>
                              {item.payment_proof_url && isSafeHttpUrl(item.payment_proof_url) && (
                                <>
                                  {' · '}
                                  <a
                                    href={item.payment_proof_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-[#F5F5F5] underline underline-offset-2 hover:text-[#C9A982]"
                                  >
                                    Lihat Bukti TF
                                  </a>
                                </>
                              )}
                            </p>
                          )}
                          {item.notes && <p className="text-[#F5F5F5]">Catatan klien: {item.notes}</p>}
                        </div>

                        <div className="md:col-span-4 flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Catatan admin untuk ${item.booking_code}`}
                            value={noteDrafts[item.id] ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Catatan internal admin..."
                            className="w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-1.5 text-xs rounded-[2px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveAdminNote(item.id)}
                            className="border border-[#F5F5F5]/18 px-3 py-1.5 text-xs font-medium hover:bg-[#1B1B1B] whitespace-nowrap cursor-pointer"
                          >
                            Simpan
                          </button>
                        </div>

                        <div className="md:col-span-3 flex flex-wrap justify-start md:justify-end gap-2">
                          {item.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, 'confirmed')}
                              className="bg-[#F5F5F5] px-3 py-1.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] cursor-pointer"
                            >
                              Konfirmasi
                            </button>
                          )}
                          {item.status === 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, 'completed')}
                              className="bg-[#C9A982] px-3 py-1.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#F5F5F5] cursor-pointer"
                            >
                              Tandai Selesai
                            </button>
                          )}
                          {(item.status === 'pending' ||
                            item.status === 'confirmed' ||
                            item.status === 'blocked') && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, 'cancelled')}
                              className="border border-rose-400/30 px-3 py-1.5 text-xs font-medium text-rose-200 rounded-[2px] hover:bg-rose-500/12 cursor-pointer"
                            >
                              {item.status === 'blocked' ? 'Buka Blokir' : 'Batalkan'}
                            </button>
                          )}
                          {item.status === 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, 'pending')}
                              className="border border-[#F5F5F5]/18 px-3 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                            >
                              Aktifkan Lagi
                            </button>
                          )}
                          {confirmDeleteBookingId === item.id ? (
                            <div className="flex flex-wrap items-center gap-1.5 border border-rose-400/30 bg-rose-500/12 px-2 py-1 rounded-[2px]">
                              <span className="text-[11px] font-medium text-rose-200">
                                Hapus? (Sheet aman)
                              </span>
                              <button
                                type="button"
                                disabled={deletingBookingId === item.id}
                                onClick={() => handleDeleteBooking(item)}
                                aria-label={`Konfirmasi hapus booking ${item.booking_code}`}
                                className="bg-[#991B1B] px-2.5 py-1 text-[11px] font-medium text-white rounded-[2px] hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                              >
                                {deletingBookingId === item.id ? 'Menghapus...' : 'Ya, Hapus'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingBookingId === item.id}
                                onClick={() => setConfirmDeleteBookingId(null)}
                                className="border border-[#F5F5F5]/18 bg-[#0D0D0D] px-2 py-1 text-[11px] font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={deletingBookingId === item.id}
                              onClick={() => setConfirmDeleteBookingId(item.id)}
                              aria-label={`Hapus booking ${item.booking_code}`}
                              className="inline-flex items-center gap-1 border border-rose-400/30 bg-[#0D0D0D] px-2.5 py-1.5 text-xs font-medium text-rose-200 rounded-[2px] hover:bg-rose-500/12 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 1F: FINANCE DASHBOARD */}
        {activeTab === 'finance' && (
          <AdminFinanceTab
            bookings={bookings}
            packages={packages}
            todayWib={todayWib}
            onUpdatePayment={async (bookingId, patch) => {
              await handleUpdatePaymentInfo(bookingId, patch);
            }}
            onOpenBooking={(bk) => setSelectedBookingId(bk.id)}
          />
        )}

        {/* TAB 1B: INVOICE GENERATOR */}
        {activeTab === 'invoice' && (
          <AdminInvoiceTab
            settings={settings}
            bookings={bookings}
            packages={packages}
            prefillBooking={invoicePrefillBooking}
            onPrefillConsumed={() => setInvoicePrefillBooking(null)}
            onNotify={showToast}
          />
        )}

        {/* TAB 2: PERSONAL GALLERY & WEB PHOTOS */}
        {activeTab === 'gallery' && (
          <AdminGalleryTab
            photos={portfolioPhotos}
            onPhotosChange={setPortfolioPhotos}
            onPortfolioUpdated={onPortfolioUpdated}
            onNotify={showToast}
          />
        )}

        {/* TAB 3: OPENING LAYOUT & SITE SETTINGS */}
        {activeTab === 'appearance' && (
          <form onSubmit={handleSaveSettingsForm} className="space-y-8">
            {/* Opening Layout Preset Selector */}
            <section className="border border-[#F5F5F5]/12 bg-[#141414] p-6">
              <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                Preset Opening Layout (Hero Halaman Utama)
              </h2>
              <p className="mt-1 text-xs text-[#9A9893]">
                Pilih komposisi pembuka yang tampil saat klien pertama kali membuka situs.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {HERO_PRESET_OPTIONS.map((preset) => {
                  const selected = draftSettings.hero_preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({ ...prev, hero_preset: preset.id }))
                      }
                      aria-pressed={selected}
                      className={`flex flex-col justify-between border p-5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#C9A982] bg-[#1B1B1B]/80'
                          : 'border-[#F5F5F5]/12 bg-[#0D0D0D] hover:border-[#F5F5F5]/25/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="tabular-nums-mono text-xs uppercase text-[#C9A982]">
                            {preset.id}
                          </span>
                          {selected && <Check className="h-4 w-4 text-[#C9A982]" />}
                        </div>
                        <h3 className="mt-2 font-editorial text-xl text-[#F5F5F5]">{preset.name}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#9A9893]">
                          {preset.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Copy & Images */}
            <section className="border border-[#F5F5F5]/12 bg-[#141414] p-6">
              <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                Teks Editorial &amp; Foto Hero
              </h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="set-vendor-name" className="block text-xs font-medium">
                    Nama Studio / Wordmark
                  </label>
                  <input
                    id="set-vendor-name"
                    type="text"
                    value={draftSettings.vendor_name}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, vendor_name: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-hero-eyebrow" className="block text-xs font-medium">
                    Kicker / Eyebrow Hero
                  </label>
                  <input
                    id="set-hero-eyebrow"
                    type="text"
                    value={draftSettings.hero_eyebrow}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, hero_eyebrow: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="set-hero-headline" className="block text-xs font-medium">
                    Judul Utama (Headline)
                  </label>
                  <input
                    id="set-hero-headline"
                    type="text"
                    value={draftSettings.hero_headline}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, hero_headline: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-hero-accent" className="block text-xs font-medium">
                    Kata Sorotan (Italic Perunggu)
                  </label>
                  <input
                    id="set-hero-accent"
                    type="text"
                    value={draftSettings.hero_accent_word}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, hero_accent_word: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-studio-note" className="block text-xs font-medium">
                    Catatan Lokasi Studio
                  </label>
                  <input
                    id="set-studio-note"
                    type="text"
                    value={draftSettings.studio_note}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, studio_note: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="set-hero-sub" className="block text-xs font-medium">
                    Subjudul Deskriptif
                  </label>
                  <textarea
                    id="set-hero-sub"
                    rows={2}
                    value={draftSettings.hero_subheadline}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, hero_subheadline: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-cta-primary" className="block text-xs font-medium">
                    Teks Tombol Utama
                  </label>
                  <input
                    id="set-cta-primary"
                    type="text"
                    value={draftSettings.hero_primary_cta}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, hero_primary_cta: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-cta-secondary" className="block text-xs font-medium">
                    Teks Tombol Sekunder
                  </label>
                  <input
                    id="set-cta-secondary"
                    type="text"
                    value={draftSettings.hero_secondary_cta}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, hero_secondary_cta: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                  />
                </div>
              </div>

              {/* Hero Image Gallery Upload + URLs + Preview */}
              <div className="mt-6 grid gap-5 md:grid-cols-3 border-t border-[#F5F5F5]/10 pt-6">
                {[
                  { key: 'hero_image_main' as const, label: 'Foto Hero Utama' },
                  { key: 'hero_image_secondary' as const, label: 'Foto Triptych 2' },
                  { key: 'hero_image_tertiary' as const, label: 'Foto Triptych 3' },
                ].map((field) => (
                  <div key={field.key} className="space-y-2.5">
                    <label htmlFor={`set-${field.key}`} className="block text-xs font-medium">
                      {field.label}
                    </label>
                    <div className="h-40 overflow-hidden border border-[#F5F5F5]/12 bg-[#1B1B1B]">
                      <EditorialImage
                        src={draftSettings[field.key]}
                        alt={field.label}
                        className="h-full"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex flex-1 items-center justify-center gap-1.5 border border-[#F5F5F5]/25 bg-[#0D0D0D] px-3 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer">
                        <ImagePlus className="h-3.5 w-3.5 text-[#C9A982]" aria-hidden="true" />
                        <span>
                          {uploadingHeroKey === field.key ? 'Mengunggah...' : 'Pilih dari Galeri'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={uploadingHeroKey === field.key}
                          onChange={(e) => handleUploadHeroPhotoFromGallery(field.key, e)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleResetHeroPhoto(field.key)}
                        className="border border-[#F5F5F5]/15 px-2.5 py-1.5 text-xs text-[#9A9893] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                      >
                        Default
                      </button>
                    </div>
                    <input
                      id={`set-${field.key}`}
                      type="text"
                      value={draftSettings[field.key]}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-1.5 text-xs rounded-[2px]"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Section Toggles & Contact */}
            <section className="border border-[#F5F5F5]/12 bg-[#141414] p-6">
              <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                Visibilitas Seksi &amp; Kontak Studio
              </h2>
              <div className="mt-4 flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.show_quick_hub}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, show_quick_hub: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#C9A982]"
                  />
                  <span>Tampilkan Quick Hub 4 Pilar</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.show_pricelist_highlights}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        show_pricelist_highlights: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#C9A982]"
                  />
                  <span>Tampilkan Ringkasan Pricelist</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.show_calendar_section}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        show_calendar_section: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#C9A982]"
                  />
                  <span>Tampilkan Kalender &amp; Booking di Beranda</span>
                </label>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-3">
                <div>
                  <label htmlFor="set-wa" className="block text-xs font-medium">
                    WhatsApp Admin (awalan 62)
                  </label>
                  <input
                    id="set-wa"
                    type="text"
                    value={draftSettings.admin_whatsapp}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, admin_whatsapp: e.target.value }))
                    }
                    className="tabular-nums-mono mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-email" className="block text-xs font-medium">
                    Email Studio
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    value={draftSettings.admin_email}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, admin_email: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-ig" className="block text-xs font-medium">
                    Tautan Instagram
                  </label>
                  <input
                    id="set-ig"
                    type="url"
                    value={draftSettings.instagram_url}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, instagram_url: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="set-terms" className="block text-xs font-medium">
                    Ketentuan Penguncian Jadwal
                  </label>
                  <input
                    id="set-terms"
                    type="text"
                    value={draftSettings.booking_terms}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, booking_terms: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
              </div>
            </section>

            {/* Rekening Bank & Ketentuan DP */}
            <section className="border border-[#F5F5F5]/12 bg-[#141414] p-6">
              <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                Rekening Transfer Bank Studio
              </h2>
              <p className="mt-1 text-xs text-[#9A9893]">
                Ditampilkan pada formulir booking klien, instruksi transfer DP, dan catatan faktur
                invoice.
              </p>
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                <div>
                  <label htmlFor="set-bank-name" className="block text-xs font-medium">
                    Nama Bank
                  </label>
                  <input
                    id="set-bank-name"
                    type="text"
                    value={draftSettings.bank_name}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, bank_name: e.target.value }))
                    }
                    placeholder="Bank Nagari"
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-bank-number" className="block text-xs font-medium">
                    Nomor Rekening
                  </label>
                  <input
                    id="set-bank-number"
                    type="text"
                    value={draftSettings.bank_account_number}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        bank_account_number: e.target.value,
                      }))
                    }
                    placeholder="03030210022066"
                    className="tabular-nums-mono mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="set-bank-holder" className="block text-xs font-medium">
                    Atas Nama Pemilik Rekening
                  </label>
                  <input
                    id="set-bank-holder"
                    type="text"
                    value={draftSettings.bank_account_holder}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        bank_account_holder: e.target.value,
                      }))
                    }
                    placeholder="Habibullah"
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="bg-[#F5F5F5] px-6 py-3 text-sm font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Situs'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: PACKAGES */}
        {activeTab === 'packages' && (
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <form
              onSubmit={handleSavePackageForm}
              className="lg:col-span-5 border border-[#F5F5F5]/12 bg-[#141414] p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#F5F5F5]/10 pb-3">
                <h2 className="font-editorial text-2xl text-[#F5F5F5]">
                  {editingPkgId ? 'Edit Paket' : 'Tambah Paket Baru'}
                </h2>
                {editingPkgId && (
                  <button
                    type="button"
                    onClick={resetPkgForm}
                    className="text-xs text-[#C9A982] underline cursor-pointer"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="pkg-name" className="block text-xs font-medium">
                  Nama Paket *
                </label>
                <input
                  id="pkg-name"
                  type="text"
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  placeholder="Contoh: Intimate Wedding Archive"
                  className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pkg-category" className="block text-xs font-medium">
                    Kategori
                  </label>
                  <input
                    id="pkg-category"
                    type="text"
                    value={pkgCategory}
                    onChange={(e) => setPkgCategory(e.target.value)}
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="pkg-duration" className="block text-xs font-medium">
                    Durasi
                  </label>
                  <input
                    id="pkg-duration"
                    type="text"
                    value={pkgDuration}
                    onChange={(e) => setPkgDuration(e.target.value)}
                    className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pkg-price" className="block text-xs font-medium">
                    Harga (IDR)
                  </label>
                  <input
                    id="pkg-price"
                    type="number"
                    min={0}
                    value={pkgPrice}
                    onChange={(e) => setPkgPrice(e.target.value)}
                    className="tabular-nums-mono mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
                <div>
                  <label htmlFor="pkg-order" className="block text-xs font-medium">
                    Urutan Tampil
                  </label>
                  <input
                    id="pkg-order"
                    type="number"
                    value={pkgSortOrder}
                    onChange={(e) => setPkgSortOrder(e.target.value)}
                    className="tabular-nums-mono mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pkg-deliverables" className="block text-xs font-medium">
                  Cakupan / Deliverables
                </label>
                <textarea
                  id="pkg-deliverables"
                  rows={3}
                  value={pkgDeliverables}
                  onChange={(e) => setPkgDeliverables(e.target.value)}
                  placeholder="2 Fotografer, 300+ Foto Terkurasi, Galeri Online"
                  className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-sm rounded-[2px]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkgActive}
                  onChange={(e) => setPkgActive(e.target.checked)}
                  className="h-4 w-4 accent-[#C9A982]"
                />
                <span>Paket aktif (tampil di formulir booking klien)</span>
              </label>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 bg-[#F5F5F5] px-5 py-2.5 text-sm font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingPkgId ? 'Perbarui Paket' : 'Tambah Paket'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 border border-[#F5F5F5]/12 bg-[#141414]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5F5F5]/10 px-5 py-4">
                <p className="text-xs font-medium text-[#F5F5F5]">
                  Daftar Paket Studio ({packages.length})
                </p>
                <select
                  aria-label="Filter kategori paket admin"
                  value={packageFilterCat}
                  onChange={(e) => setPackageFilterCat(e.target.value)}
                  className="border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-1.5 text-xs rounded-[2px]"
                >
                  <option value="Semua">Semua Kategori</option>
                  {Array.from(new Set(packages.map((p) => p.category))).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="divide-y divide-[#F5F5F5]/10">
                {(packageFilterCat === 'Semua'
                  ? packages
                  : packages.filter((p) => p.category === packageFilterCat)
                ).map((pkg) => (
                  <div key={pkg.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="max-w-md">
                      <div className="flex items-center gap-2 text-xs text-[#9A9893]">
                        <span className="tabular-nums-mono">#{pkg.sort_order}</span>
                        <span aria-hidden="true">·</span>
                        <span>{pkg.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{pkg.duration_label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={pkg.is_active ? 'text-[#C9A982]' : 'text-rose-200'}>
                          {pkg.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <h3 className="mt-1 font-editorial text-2xl text-[#F5F5F5]">{pkg.name}</h3>
                      <p className="mt-1 text-xs text-[#9A9893]">{pkg.deliverables}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="tabular-nums-mono text-sm font-medium">
                        {formatIdrCurrency(pkg.price_idr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEditPackage(pkg)}
                        className="border border-[#F5F5F5]/15 px-3 py-1.5 text-xs font-medium hover:bg-[#1B1B1B] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePackage(pkg)}
                        aria-label={`Hapus paket ${pkg.name}`}
                        className="flex h-8 w-8 items-center justify-center border border-rose-400/25 text-rose-200 hover:bg-rose-500/12 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PORTAL INTEGRATIONS & CANVA */}
        {activeTab === 'portals' && (
          <form onSubmit={handleSaveSettingsForm} className="space-y-6">
            <div className="border border-[#F5F5F5]/12 bg-[#141414] p-6">
              <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                Tautan Resmi Client &amp; Admin (Terpisah)
              </h2>
              <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#9A9893]">
                Halaman Client tidak memiliki tautan atau akses ke panel Admin. Bagikan hanya
                Link Khusus Client kepada calon klien Anda.
              </p>

              {isPreviewHost && (
                <div className="mt-4 flex items-start gap-2 border border-[#C9A982]/45 bg-[#1B1B1B] px-4 py-3 text-xs text-[#F5F5F5]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A982]" />
                  <span>
                    Anda sedang membuka URL Preview Vercel. Jangan bagikan URL Preview ke klien
                    karena Vercel meminta login Vercel secara bawaan—gunakan domain produksi utama
                    Anda dan pastikan Deployment Protection tidak mengunci halaman produksi.
                  </span>
                </div>
              )}

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="border border-[#F5F5F5]/10 bg-[#0D0D0D] p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                    Link Khusus Client (Publik Tanpa Login)
                  </p>
                  <p className="tabular-nums-mono mt-1.5 break-all text-xs text-[#F5F5F5]">
                    {clientUrl}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(clientUrl, 'Link khusus Client')}
                      className="inline-flex items-center gap-1.5 bg-[#F5F5F5] px-3 py-1.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Salin Link Client</span>
                    </button>
                    <a
                      href="/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/15 px-3 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B]"
                    >
                      <span>Buka</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="border border-[#F5F5F5]/10 bg-[#0D0D0D] p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#9A9893]">
                    Link Khusus Admin (Privat Studio)
                  </p>
                  <p className="tabular-nums-mono mt-1.5 break-all text-xs text-[#F5F5F5]">
                    {adminUrl}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(adminUrl, 'Link khusus Admin')}
                      className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/25 px-3 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Salin Link Admin</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-[#F5F5F5]/12 bg-[#141414] p-6">
              <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                Integrasi Tautan Eksternal &amp; Canva Embed
              </h2>
              <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#9A9893]">
                Satukan web portofolio, pricelist Canva, atau tautan sortir foto ke dalam navigasi{' '}
                {settings.vendor_name}. Untuk pricelist Canva agar tampil mulus di dalam iframe,
                gunakan tautan dari menu Share → More → Embed (/view?embed). Tautan{' '}
                *.my.canva.site dan folder Google Drive otomatis terdeteksi agar memakai mode Kartu
                Portal.
              </p>

              <div className="mt-6 space-y-6 divide-y divide-[#F5F5F5]/10">
                {[
                  {
                    title: 'Portal Portofolio',
                    urlKey: 'portfolio_url' as const,
                    modeKey: 'portfolio_mode' as const,
                    modes: ['embed', 'card'] as PortalMode[],
                  },
                  {
                    title: 'Portal Pricelist (Canva / PDF Drive)',
                    urlKey: 'pricelist_url' as const,
                    modeKey: 'pricelist_mode' as const,
                    modes: ['embed', 'card'] as PortalMode[],
                  },
                  {
                    title: 'Portal Sortir Foto Klien',
                    urlKey: 'photo_sorting_url' as const,
                    modeKey: 'photo_sorting_mode' as const,
                    modes: ['embed', 'card'] as PortalMode[],
                  },
                ].map((item) => {
                  const analysis = normalizePortalUrl(draftSettings[item.urlKey]);
                  return (
                    <div key={item.urlKey} className="pt-5 first:pt-0 grid gap-4 md:grid-cols-12">
                      <div className="md:col-span-7">
                        <label htmlFor={`portal-${item.urlKey}`} className="block text-xs font-medium">
                          {item.title}
                        </label>
                        <input
                          id={`portal-${item.urlKey}`}
                          type="url"
                          value={draftSettings[item.urlKey]}
                          onChange={(e) =>
                            setDraftSettings((prev) => ({
                              ...prev,
                              [item.urlKey]: e.target.value,
                            }))
                          }
                          placeholder="https://www.canva.com/design/.../view?embed"
                          className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                        />
                        {analysis.valid && analysis.embedUrl !== analysis.originalUrl && (
                          <p className="mt-1.5 text-[11px] text-[#C9A982]">
                            URL otomatis dinormalisasi ke: {analysis.embedUrl}
                          </p>
                        )}
                        {analysis.warning && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-rose-200">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{analysis.warning}</span>
                          </p>
                        )}
                      </div>

                      <div className="md:col-span-5">
                        <label
                          htmlFor={`portal-mode-${item.modeKey}`}
                          className="block text-xs font-medium"
                        >
                          Mode Tampilan
                        </label>
                        <select
                          id={`portal-mode-${item.modeKey}`}
                          value={draftSettings[item.modeKey]}
                          onChange={(e) =>
                            setDraftSettings((prev) => ({
                              ...prev,
                              [item.modeKey]: e.target.value as PortalMode,
                            }))
                          }
                          className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                        >
                          <option value="embed">Smart Embed (Iframe di dalam web)</option>
                          <option value="card">Kartu Portal Editorial + Tab Baru</option>
                        </select>
                      </div>
                    </div>
                  );
                })}

                {/* External Booking Mode */}
                <div className="pt-5 grid gap-4 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <label htmlFor="portal-ext-booking" className="block text-xs font-medium">
                      Tautan Booking Eksternal (Opsional)
                    </label>
                    <input
                      id="portal-ext-booking"
                      type="url"
                      value={draftSettings.external_booking_url}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          external_booking_url: e.target.value,
                        }))
                      }
                      placeholder="Kosongkan untuk memakai formulir booking bawaan"
                      className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                    />
                  </div>
                  <div className="md:col-span-5">
                    <label htmlFor="portal-ext-booking-mode" className="block text-xs font-medium">
                      Mode Halaman Booking
                    </label>
                    <select
                      id="portal-ext-booking-mode"
                      value={draftSettings.external_booking_mode}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          external_booking_mode: e.target.value as ExternalBookingMode,
                        }))
                      }
                      className="mt-1.5 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3.5 py-2 text-sm rounded-[2px]"
                    >
                      <option value="native">Formulir &amp; Kalender Bawaan (Direkomendasikan)</option>
                      <option value="embed">Smart Embed Eksternal</option>
                      <option value="card">Kartu Portal Eksternal</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="bg-[#F5F5F5] px-6 py-3 text-sm font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi Portal'}
              </button>
            </div>
          </form>
        )}
      </main>

      <BookingDetailModal
        booking={
          selectedBookingId ? bookings.find((b) => b.id === selectedBookingId) ?? null : null
        }
        packages={packages}
        vendorName={settings.vendor_name}
        initialAdminNote={selectedBookingId ? noteDrafts[selectedBookingId] ?? '' : ''}
        onClose={() => setSelectedBookingId(null)}
        onSaveAdminNote={handleSaveAdminNote}
        onStatusChange={handleStatusChange}
        onUpdatePayment={handleUpdatePaymentInfo}
        onDeleteBooking={handleDeleteBooking}
        onSyncToSheet={handleSyncBookingToSheet}
        onCreateInvoice={handleCreateInvoiceFromBooking}
        onCopyText={handleCopyLink}
      />
    </div>
  );
}
