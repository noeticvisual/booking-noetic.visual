import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Check,
  Download,
  Plus,
  PlusCircle,
  RefreshCw,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import type { BookingRecord, PhotographyPackage, SiteSettings } from '../types/studio';
import { formatIdrCurrency, getTodayWibDateString, addDaysToIsoDate } from '../utils/dates';
import { compressGalleryImageFile } from '../utils/imageMedia';
import {
  buildDefaultInvoiceNotes,
  buildInvoiceDraftFromBooking,
  calculateInvoiceTotals,
  DEFAULT_NV_LOGO_SVG,
  formatInvoiceDateLong,
  formatInvoiceMoney,
  getPresetPackageEstimate,
  getTerbilangRupiah,
  PRESET_SERVICE_OPTIONS,
  PRESET_TIER_OPTIONS,
  type InvoiceCurrency,
  type InvoiceCustomerOption,
  type InvoiceLineItem,
  type InvoiceParty,
  type InvoiceStatus,
} from '../utils/invoiceUtils';

const INVOICE_LOGO_STORAGE_KEY = 'noetic_visual_invoice_logo_v1';
const INVOICE_CLIENTS_STORAGE_KEY = 'noetic_visual_invoice_clients_v1';

interface AdminInvoiceTabProps {
  settings: SiteSettings;
  bookings: BookingRecord[];
  packages: PhotographyPackage[];
  prefillBooking: BookingRecord | null;
  onPrefillConsumed: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const DEFAULT_PRESET_CLIENTS: InvoiceCustomerOption[] = [
  {
    id: 'c1',
    source: 'preset',
    name: 'Klien Premium / Pasangan Bahagia',
    address: 'Lokasi Resepsi / Kediaman Utama Klien, Padang',
    email: 'klien.noetic@gmail.com',
    phone: '0812-3456-7890',
  },
  {
    id: 'c2',
    source: 'preset',
    name: 'Graduation Group Session',
    address: 'Kampus Universitas Andalas, Padang',
    email: 'grad.noetic@gmail.com',
    phone: '0823-8899-1122',
  },
];

function readSavedInvoiceLogo(): { src: string; filename: string } {
  try {
    const raw = window.localStorage.getItem(INVOICE_LOGO_STORAGE_KEY);
    if (!raw) return { src: DEFAULT_NV_LOGO_SVG, filename: 'NV Logo (Official)' };
    const parsed = JSON.parse(raw) as { src?: string; filename?: string };
    if (parsed?.src && parsed.src.startsWith('data:image/')) {
      return {
        src: parsed.src,
        filename: parsed.filename || 'Logo Studio Kustom',
      };
    }
  } catch {
    // Ignore storage error
  }
  return { src: DEFAULT_NV_LOGO_SVG, filename: 'NV Logo (Official)' };
}

function readSavedCustomClients(): InvoiceCustomerOption[] {
  try {
    const raw = window.localStorage.getItem(INVOICE_CLIENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as InvoiceCustomerOption[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AdminInvoiceTab({
  settings,
  bookings,
  packages,
  prefillBooking,
  onPrefillConsumed,
  onNotify,
}: AdminInvoiceTabProps) {
  const todayIso = useMemo(() => getTodayWibDateString(), []);
  const defaultDueIso = useMemo(() => addDaysToIsoDate(todayIso, 14), [todayIso]);

  const initialLogo = useMemo(() => readSavedInvoiceLogo(), []);
  const [logoSrc, setLogoSrc] = useState(initialLogo.src);
  const [logoFilename, setLogoFilename] = useState(initialLogo.filename);

  const [invoiceNo, setInvoiceNo] = useState(`NV/${todayIso.slice(0, 4)}/013`);
  const [currency, setCurrency] = useState<InvoiceCurrency>('IDR');
  const [status, setStatus] = useState<InvoiceStatus>('UNPAID');
  const [issueDate, setIssueDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(defaultDueIso);

  const [seller, setSeller] = useState<InvoiceParty>({
    name: settings.vendor_name || 'noetic.visual',
    address: 'Batusangkar, Sumatera Barat, Indonesia',
    email: settings.admin_email || 'noeticvisual@gmail.com',
    phone: settings.admin_whatsapp || '089504693849',
  });

  const [savedClients, setSavedClients] = useState<InvoiceCustomerOption[]>(readSavedCustomClients);
  const [selectedClientKey, setSelectedClientKey] = useState('c1');
  const [customer, setCustomer] = useState<InvoiceParty>({
    name: DEFAULT_PRESET_CLIENTS[0].name,
    address: DEFAULT_PRESET_CLIENTS[0].address,
    email: DEFAULT_PRESET_CLIENTS[0].email,
    phone: DEFAULT_PRESET_CLIENTS[0].phone,
  });

  const [items, setItems] = useState<InvoiceLineItem[]>([
    { id: 1, paket: 'Wedding - Gold Package (Cinematic Story)', harga: 7500000, dp: 2500000 },
    { id: 2, paket: 'Candid Wedding - Silver Package', harga: 2500000, dp: 1000000 },
  ]);

  const [presetService, setPresetService] = useState<string>('Wedding');
  const [presetTier, setPresetTier] = useState<string>('Gold');
  const [selectedStudioPackageId, setSelectedStudioPackageId] = useState<string>('');
  const [notes, setNotes] = useState(() => buildDefaultInvoiceNotes(settings));
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [previewHeight, setPreviewHeight] = useState(1123);

  useEffect(() => {
    const stageEl = previewStageRef.current;
    const sheetEl = previewRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') return;

    const updateMetrics = () => {
      const available = stageEl.clientWidth;
      if (available > 0) {
        setPreviewScale(Math.min(1, available / 794));
      }
      if (sheetEl) {
        setPreviewHeight(Math.max(1123, sheetEl.scrollHeight));
      }
    };

    updateMetrics();
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(stageEl);
    if (sheetEl) ro.observe(sheetEl);
    return () => ro.disconnect();
  }, [items, notes, customer, seller]);

  const activeBookingsForInvoice = useMemo(
    () => bookings.filter((b) => b.status !== 'blocked'),
    [bookings]
  );

  const customerDropdownOptions = useMemo<InvoiceCustomerOption[]>(() => {
    const fromBookings: InvoiceCustomerOption[] = activeBookingsForInvoice.map((b) => ({
      id: `booking:${b.id}`,
      source: 'booking',
      bookingId: b.id,
      name: b.partner_or_brand ? `${b.client_name} & ${b.partner_or_brand}` : b.client_name,
      address: b.event_location || '-',
      email: b.client_email || '-',
      phone: b.client_whatsapp || '-',
    }));
    return [...fromBookings, ...savedClients, ...DEFAULT_PRESET_CLIENTS];
  }, [activeBookingsForInvoice, savedClients]);

  const applyBookingToInvoice = (booking: BookingRecord) => {
    const draft = buildInvoiceDraftFromBooking(booking, packages, todayIso);
    setInvoiceNo(draft.invoiceNo);
    setStatus(draft.status);
    setIssueDate(draft.issueDate);
    setDueDate(draft.dueDate);
    setCustomer(draft.customer);
    setItems(draft.items);
    setSelectedClientKey(`booking:${booking.id}`);
  };

  useEffect(() => {
    if (prefillBooking) {
      applyBookingToInvoice(prefillBooking);
      onPrefillConsumed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillBooking?.id]);

  const handleSelectClientDropdown = (value: string) => {
    setSelectedClientKey(value);
    if (value === 'custom') {
      setCustomer({ name: '', address: '', email: '', phone: '' });
      return;
    }
    if (value.startsWith('booking:')) {
      const bookingId = value.replace('booking:', '');
      const foundBooking = bookings.find((b) => b.id === bookingId);
      if (foundBooking) {
        applyBookingToInvoice(foundBooking);
        onNotify('success', `Data booking ${foundBooking.booking_code} dimuat ke Faktur Invoice.`);
        return;
      }
    }
    const found = customerDropdownOptions.find((c) => c.id === value);
    if (found) {
      setCustomer({
        name: found.name,
        address: found.address,
        email: found.email,
        phone: found.phone,
      });
    }
  };

  const handleSaveCustomerToDirectory = () => {
    if (!customer.name.trim()) {
      onNotify('error', 'Harap isi nama klien terlebih dahulu sebelum menyimpan.');
      return;
    }
    const nextRecord: InvoiceCustomerOption = {
      id: `saved_${Date.now()}`,
      source: 'saved',
      name: customer.name.trim(),
      address: customer.address.trim(),
      email: customer.email.trim(),
      phone: customer.phone.trim(),
    };
    const nextList = [nextRecord, ...savedClients];
    setSavedClients(nextList);
    setSelectedClientKey(nextRecord.id);
    try {
      window.localStorage.setItem(INVOICE_CLIENTS_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore storage quota error
    }
    onNotify('success', `Klien "${nextRecord.name}" disimpan ke daftar cepat invoice.`);
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Format berkas salah. Harap unggah gambar PNG/JPG/WebP.');
      return;
    }
    try {
      const compressed = await compressGalleryImageFile(file, {
        maxDimension: 512,
        quality: 0.9,
      });
      setLogoSrc(compressed.dataUrl);
      setLogoFilename(file.name);
      try {
        window.localStorage.setItem(
          INVOICE_LOGO_STORAGE_KEY,
          JSON.stringify({ src: compressed.dataUrl, filename: file.name })
        );
      } catch {
        // Ignore storage quota error
      }
      onNotify('success', 'Logo studio untuk faktur invoice berhasil diperbarui.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses logo.');
    }
  };

  const handleResetLogo = () => {
    setLogoSrc(DEFAULT_NV_LOGO_SVG);
    setLogoFilename('NV Logo (Official)');
    try {
      window.localStorage.removeItem(INVOICE_LOGO_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    if (logoInputRef.current) logoInputRef.current.value = '';
    onNotify('success', 'Logo dikembalikan ke NV Official Logo.');
  };

  const handleAddPresetPackage = () => {
    const preset = getPresetPackageEstimate(presetService, presetTier, packages);
    setItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        paket: preset.paket,
        harga: preset.harga,
        dp: preset.dp,
      },
    ]);
    onNotify('success', `Paket "${presetService} - ${presetTier}" ditambahkan ke invoice.`);
  };

  const handleAddStudioPackage = (pkgId: string) => {
    setSelectedStudioPackageId(pkgId);
    const pkg = packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    const harga = Math.max(0, pkg.price_idr);
    setItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        paket: `${pkg.name} (${pkg.duration_label})`,
        harga,
        dp: Math.round(harga * 0.3),
      },
    ]);
    onNotify('success', `Paket studio "${pkg.name}" ditambahkan ke invoice.`);
  };

  const handleAddManualItem = () => {
    setItems((prev) => [...prev, { id: Date.now(), paket: '', harga: 0, dp: 0 }]);
  };

  const handleUpdateItem = (id: number, key: 'paket' | 'harga' | 'dp', value: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (key === 'paket') return { ...item, paket: value };
        const parsed = parseFloat(value);
        return { ...item, [key]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0 };
      })
    );
  };

  const handleRemoveItem = (id: number) => {
    setItems((prev) => {
      if (prev.length <= 1) {
        return [{ id: Date.now(), paket: '', harga: 0, dp: 0 }];
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const validItems = useMemo(
    () => items.filter((item) => item.paket.trim() !== '' || item.harga > 0),
    [items]
  );

  const totals = useMemo(() => calculateInvoiceTotals(validItems), [validItems]);
  const terbilangText = useMemo(
    () => getTerbilangRupiah(totals.totalSisa, currency),
    [totals.totalSisa, currency]
  );

  const handleExportPdf = async () => {
    if (!previewRef.current) return;
    setExportingPdf(true);
    setPdfSuccess(false);

    const original = previewRef.current;
    const clone = original.cloneNode(true) as HTMLElement;
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '794px';
    container.style.minHeight = '1123px';
    container.style.zIndex = '-1';
    container.style.overflow = 'hidden';

    clone.style.width = '794px';
    clone.style.minHeight = '1123px';
    clone.style.transform = 'none';
    clone.style.boxShadow = 'none';
    clone.style.margin = '0';
    clone.style.padding = '48px';

    container.appendChild(clone);
    document.body.appendChild(container);

    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#0D0D10',
        logging: false,
        width: 794,
        height: Math.max(1123, clone.scrollHeight),
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);

      const safeCode = (invoiceNo || 'NV_INVOICE').replace(/[^a-zA-Z0-9_-]+/g, '_');
      pdf.save(`noetic_visual_${safeCode}.pdf`);

      setPdfSuccess(true);
      onNotify('success', `Berkas PDF Invoice "${invoiceNo}" berhasil diunduh.`);
      setTimeout(() => setPdfSuccess(false), 3000);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? `Gagal menyusun PDF: ${err.message}` : 'Gagal menyusun PDF.'
      );
    } finally {
      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
      setExportingPdf(false);
    }
  };

  return (
    <div className="rounded-[12px] border border-[#27272C] bg-[#070708] text-[#E5E7EB] shadow-2xl">
      {/* Dark Invoice Studio Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#27272C] bg-[#141417] px-5 py-4 rounded-t-[12px]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#C5A880]/40 bg-black shadow-lg">
            <img src={logoSrc} alt="Logo NV" className="h-full w-full object-cover" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-lg font-semibold tracking-wider text-white">
                {seller.name || 'noetic.visual'}
              </h2>
              <span className="rounded border border-[#C5A880]/30 bg-[#C5A880]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#C5A880]">
                ELEGANT EDITION
              </span>
            </div>
            <p className="text-[11px] text-[#9CA3AF]">storynv &amp; Premium Invoice Generator</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#065F46]/80 bg-[#022C22]/80 px-3 py-1 text-xs font-medium text-[#6EE7B7]">
          <span className="h-2 w-2 rounded-full bg-[#34D399]" />
          <span>Sistem Siap</span>
        </span>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-col items-start gap-6 p-4 md:p-6 xl:flex-row">
        {/* Left Column: Invoice Editor */}
        <aside className="flex w-full flex-col gap-6 rounded-[12px] border border-[#27272C] bg-[#141417] p-5 shadow-2xl xl:sticky xl:top-4 xl:w-[410px] xl:flex-shrink-0 xl:max-h-[calc(100vh-110px)] xl:overflow-y-auto">
          {/* Logo Brand Studio */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D1D5DB]">
                Logo Brand Studio
              </span>
              <span className="text-[10px] font-medium text-[#C5A880]">
                Aktif: {logoFilename === 'NV Logo (Official)' ? 'Logo NV Default' : 'Logo Kustom'}
              </span>
            </div>

            <div className="relative flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed border-[#374151] bg-black/50 p-3.5 transition-colors hover:border-[#C5A880]">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                aria-label="Unggah logo studio invoice"
                onChange={handleLogoUpload}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <div className="flex w-full items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={logoSrc}
                    alt="Preview logo studio"
                    className="h-10 w-10 rounded border border-[#C5A880]/30 bg-black object-contain p-0.5"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#E5E7EB]">{logoFilename}</p>
                    <p className="flex items-center gap-1 text-[10px] text-[#34D399]">
                      <Camera className="h-3 w-3" aria-hidden="true" />
                      <span>Klik untuk ganti logo</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetLogo();
                  }}
                  title="Reset ke logo standar NV"
                  aria-label="Reset logo ke NV Official"
                  className="relative z-10 rounded-md p-1.5 text-[#9CA3AF] transition-colors hover:bg-[#4C0519]/40 hover:text-[#FB7185] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <hr className="border-[#27272C]" />

          {/* Status & Detail Nota */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D1D5DB]">
                Status &amp; Detail Nota
              </span>
              <div className="flex items-center gap-1 rounded-lg border border-[#27272C] bg-black/60 p-1">
                <button
                  type="button"
                  onClick={() => setStatus('PAID')}
                  className={`rounded-md px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
                    status === 'PAID'
                      ? 'bg-[#059669] text-white shadow-sm'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  LUNAS
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('UNPAID')}
                  className={`rounded-md px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
                    status === 'UNPAID'
                      ? 'bg-[#E11D48] text-white shadow-sm'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  BELUM LUNAS
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-number"
                  className="mb-1 block text-[11px] font-medium text-[#9CA3AF]"
                >
                  Nomor Nota / Invoice
                </label>
                <input
                  id="inv-number"
                  type="text"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  placeholder="NV/2026/013"
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-currency"
                  className="mb-1 block text-[11px] font-medium text-[#9CA3AF]"
                >
                  Mata Uang
                </label>
                <select
                  id="inv-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as InvoiceCurrency)}
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                >
                  <option value="IDR">Rupiah (Rp)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-issue-date"
                  className="mb-1 block text-[11px] font-medium text-[#9CA3AF]"
                >
                  Tanggal Terbit
                </label>
                <input
                  id="inv-issue-date"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-due-date"
                  className="mb-1 block text-[11px] font-medium text-[#9CA3AF]"
                >
                  Tanggal Event / Pelunasan
                </label>
                <input
                  id="inv-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <hr className="border-[#27272C]" />

          {/* Seller Info */}
          <div className="space-y-3">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#D1D5DB]">
              Detail Studio (Penjual)
            </span>
            <input
              type="text"
              aria-label="Nama Studio"
              value={seller.name}
              onChange={(e) => setSeller((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Nama Studio"
              className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
            />
            <textarea
              rows={2}
              aria-label="Alamat Studio"
              value={seller.address}
              onChange={(e) => setSeller((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="Alamat Studio"
              className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-seller-email"
                  className="mb-1 block text-[10px] font-medium text-[#9CA3AF]"
                >
                  Email Contact
                </label>
                <input
                  id="inv-seller-email"
                  type="email"
                  value={seller.email}
                  onChange={(e) => setSeller((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="noeticvisual@gmail.com"
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-seller-phone"
                  className="mb-1 block text-[10px] font-medium text-[#9CA3AF]"
                >
                  No. Telepon / WhatsApp
                </label>
                <input
                  id="inv-seller-phone"
                  type="text"
                  value={seller.phone}
                  onChange={(e) => setSeller((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="089504693849"
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <hr className="border-[#27272C]" />

          {/* Customer Directory & Selection */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D1D5DB]">
                Klien (Ditujukan Kepada)
              </span>
              <button
                type="button"
                onClick={handleSaveCustomerToDirectory}
                className="flex items-center gap-1 text-xs font-bold text-[#C5A880] transition-colors hover:text-[#D4B890] cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simpan Klien</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="inv-customer-select"
                className="mb-1 block text-[11px] font-medium text-[#9CA3AF]"
              >
                Pilih dari Pemesanan Masuk / Daftar Klien
              </label>
              <select
                id="inv-customer-select"
                value={selectedClientKey}
                onChange={(e) => handleSelectClientDropdown(e.target.value)}
                className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
              >
                {activeBookingsForInvoice.length > 0 && (
                  <optgroup label="Pemesanan Klien Masuk">
                    {activeBookingsForInvoice.map((b) => (
                      <option key={b.id} value={`booking:${b.id}`}>
                        {b.client_name}
                        {b.partner_or_brand ? ` & ${b.partner_or_brand}` : ''} ({b.booking_code})
                      </option>
                    ))}
                  </optgroup>
                )}
                {savedClients.length > 0 && (
                  <optgroup label="Klien Tersimpan">
                    {savedClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Template & Input Baru">
                  {DEFAULT_PRESET_CLIENTS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="custom">[Tambah Klien Baru]</option>
                </optgroup>
              </select>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                aria-label="Nama Klien atau Pasangan"
                value={customer.name}
                onChange={(e) => {
                  setSelectedClientKey('custom');
                  setCustomer((prev) => ({ ...prev, name: e.target.value }));
                }}
                placeholder="Nama Klien / Pasangan"
                className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
              />
              <textarea
                rows={2}
                aria-label="Alamat Klien atau Lokasi Event"
                value={customer.address}
                onChange={(e) => {
                  setSelectedClientKey('custom');
                  setCustomer((prev) => ({ ...prev, address: e.target.value }));
                }}
                placeholder="Alamat Klien / Lokasi Event"
                className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  aria-label="Email Klien"
                  value={customer.email}
                  onChange={(e) => {
                    setSelectedClientKey('custom');
                    setCustomer((prev) => ({ ...prev, email: e.target.value }));
                  }}
                  placeholder="email@klien.com"
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
                <input
                  type="text"
                  aria-label="No HP Klien"
                  value={customer.phone}
                  onChange={(e) => {
                    setSelectedClientKey('custom');
                    setCustomer((prev) => ({ ...prev, phone: e.target.value }));
                  }}
                  placeholder="No HP Klien"
                  className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-sm text-white focus:border-[#C5A880] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <hr className="border-[#27272C]" />

          {/* Quick Package Generator & Line Items */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-[#D1D5DB]">
                  Daftar Paket &amp; Layanan
                </span>
                <p className="text-[10px] text-[#9CA3AF]">
                  Pilih cepat paket studio atau preset layanan di bawah
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddManualItem}
                className="flex items-center gap-1 text-xs font-bold text-[#C5A880] transition-colors hover:text-[#D4B890] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah manual</span>
              </button>
            </div>

            {/* Studio Packages + Preset Generator */}
            <div className="space-y-3 rounded-lg border border-[#27272C] bg-black/80 p-3">
              <div>
                <label
                  htmlFor="inv-studio-pkg-select"
                  className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#C5A880]"
                >
                  Ambil dari Daftar Paket Studio ({packages.length} Paket)
                </label>
                <select
                  id="inv-studio-pkg-select"
                  value={selectedStudioPackageId}
                  onChange={(e) => {
                    if (e.target.value) handleAddStudioPackage(e.target.value);
                  }}
                  className="w-full rounded border border-[#27272C] bg-[#141417] px-2.5 py-2 text-xs text-white focus:border-[#C5A880] focus:outline-none"
                >
                  <option value="">-- Klik untuk menambahkan paket dari pricelist --</option>
                  {packages.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      [{pkg.category}] {pkg.name} — {formatIdrCurrency(pkg.price_idr)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-[#27272C] pt-3">
                <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#C5A880]">
                  Quick Presets (Generator Paket)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="inv-preset-service"
                      className="mb-1 block text-[10px] text-[#9CA3AF]"
                    >
                      Pilih Layanan Jasa
                    </label>
                    <select
                      id="inv-preset-service"
                      value={presetService}
                      onChange={(e) => setPresetService(e.target.value)}
                      className="w-full rounded border border-[#27272C] bg-[#141417] px-2 py-1.5 text-xs text-white focus:border-[#C5A880] focus:outline-none"
                    >
                      {PRESET_SERVICE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="inv-preset-tier"
                      className="mb-1 block text-[10px] text-[#9CA3AF]"
                    >
                      Pilih Tier Paket
                    </label>
                    <select
                      id="inv-preset-tier"
                      value={presetTier}
                      onChange={(e) => setPresetTier(e.target.value)}
                      className="w-full rounded border border-[#27272C] bg-[#141417] px-2 py-1.5 text-xs text-white focus:border-[#C5A880] focus:outline-none"
                    >
                      {PRESET_TIER_OPTIONS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier} Package
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddPresetPackage}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded border border-[#C5A880]/40 bg-[#C5A880]/20 px-3 py-2 text-xs font-semibold text-[#C5A880] transition-colors hover:bg-[#C5A880]/30 cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambahkan Paket Pilihan Ke Invoice</span>
                </button>
              </div>
            </div>

            {/* Dynamic Items Editor */}
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#27272C] bg-black/60 p-3.5 transition-all"
                >
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor={`inv-item-name-${item.id}`}
                        className="mb-1 block text-[10px] font-bold uppercase text-[#9CA3AF]"
                      >
                        Nama Layanan / Paket Jasa #{idx + 1}
                      </label>
                      <input
                        id={`inv-item-name-${item.id}`}
                        type="text"
                        value={item.paket}
                        onChange={(e) => handleUpdateItem(item.id, 'paket', e.target.value)}
                        placeholder="Contoh: Wedding - Gold Package"
                        className="w-full rounded border border-[#27272C] bg-black px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#C5A880] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-5">
                        <label
                          htmlFor={`inv-item-price-${item.id}`}
                          className="mb-1 block text-[10px] font-bold uppercase text-[#9CA3AF]"
                        >
                          Harga Paket
                        </label>
                        <input
                          id={`inv-item-price-${item.id}`}
                          type="number"
                          min={0}
                          value={item.harga}
                          onChange={(e) => handleUpdateItem(item.id, 'harga', e.target.value)}
                          className="w-full rounded border border-[#27272C] bg-black px-2 py-1.5 text-xs text-white focus:border-[#C5A880] focus:outline-none"
                        />
                      </div>
                      <div className="col-span-5">
                        <label
                          htmlFor={`inv-item-dp-${item.id}`}
                          className="mb-1 block text-[10px] font-bold uppercase text-[#9CA3AF]"
                        >
                          Uang Muka (DP)
                        </label>
                        <input
                          id={`inv-item-dp-${item.id}`}
                          type="number"
                          min={0}
                          value={item.dp}
                          onChange={(e) => handleUpdateItem(item.id, 'dp', e.target.value)}
                          className="w-full rounded border border-[#27272C] bg-black px-2 py-1.5 text-xs text-white focus:border-[#C5A880] focus:outline-none"
                        />
                      </div>
                      <div className="col-span-2 flex items-end justify-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          aria-label={`Hapus item paket ${item.paket || idx + 1}`}
                          title="Hapus Paket"
                          className="rounded p-2 text-[#6B7280] transition-colors hover:bg-[#4C0519]/40 hover:text-[#FB7185] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <hr className="border-[#27272C]" />

          {/* Payment Notes */}
          <div className="space-y-2">
            <label
              htmlFor="inv-notes"
              className="block text-xs font-bold uppercase tracking-wider text-[#D1D5DB]"
            >
              Catatan Transaksi &amp; Pembayaran
            </label>
            <p className="text-[11px] font-medium text-[#9CA3AF]">
              Instruksi Rekening &amp; Syarat Ketentuan
            </p>
            <textarea
              id="inv-notes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instruksi Bank Nagari & Syarat Ketentuan..."
              className="w-full rounded-lg border border-[#27272C] bg-black/70 px-3 py-2 text-xs leading-relaxed text-white focus:border-[#C5A880] focus:outline-none"
            />
          </div>

          {/* Export PDF Button */}
          <div className="border-t border-[#27272C] pt-4">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-[#C5A880] via-[#D4B890] to-[#C5A880] px-4 py-3.5 text-sm font-bold text-black shadow-xl transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {pdfSuccess ? (
                <>
                  <Check className="h-4 w-4 text-black" aria-hidden="true" />
                  <span>PDF Berhasil Diunduh ✓</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 text-black" aria-hidden="true" />
                  <span>
                    {exportingPdf
                      ? 'Menyusun Berkas PDF Elegant...'
                      : 'Unduh Invoice Elegant (PDF)'}
                  </span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Right Column: Live Dark Luxury A4 Preview Sheet */}
        <div
          ref={previewStageRef}
          className="flex w-full min-w-0 flex-1 justify-center overflow-hidden pb-4"
        >
          <div
            style={{
              width: `${Math.round(794 * previewScale)}px`,
              height: `${Math.round(previewHeight * previewScale)}px`,
            }}
            className="relative flex-shrink-0"
          >
            <div
              ref={previewRef}
              id="invoice-preview"
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
              }}
              className="relative flex min-h-[1123px] w-[794px] flex-col justify-between border border-[#232328] bg-[#0D0D10] p-12 text-[13px] leading-relaxed text-[#E5E7EB] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.85)]"
            >
            {/* Top Content Wrapper */}
            <div>
              {/* Gold Accent Top Border */}
              <div className="absolute left-0 right-0 top-0 h-1.5 bg-gradient-to-r from-[#8C6D41] via-[#C5A880] to-[#E6D5B8]" />

              {/* Invoice Top Header */}
              <div className="mb-10 flex items-start justify-between pt-4">
                <div className="flex max-w-[62%] items-center gap-4">
                  <div className="flex flex-shrink-0 items-center justify-center">
                    <img
                      src={logoSrc}
                      alt="noetic.visual logo"
                      className="h-16 w-16 rounded border border-[#C5A880]/40 bg-black object-contain p-1 shadow-lg"
                    />
                  </div>
                  <div className="ml-1">
                    <h3 className="font-editorial text-2xl font-bold leading-tight tracking-wide text-white">
                      {seller.name || 'noetic.visual'}
                    </h3>
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-[#C5A880]">
                      storynv
                    </p>
                    <p className="mt-2 whitespace-pre-line text-[11px] leading-relaxed text-[#9CA3AF]">
                      {seller.address || 'Batusangkar, Sumatera Barat'}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#D1D5DB]">
                      {seller.email || 'noeticvisual@gmail.com'} • {seller.phone || '089504693849'}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="mb-2 flex items-center justify-end gap-2">
                    <span
                      className={`rounded border px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                        status === 'PAID'
                          ? 'border-[#065F46] bg-[#022C22]/90 text-[#6EE7B7]'
                          : 'border-[#9F1239] bg-[#4C0519]/90 text-[#FDA4AF]'
                      }`}
                    >
                      {status === 'PAID' ? 'LUNAS' : 'BELUM LUNAS'}
                    </span>
                  </div>
                  <p className="font-editorial text-2xl font-bold uppercase tracking-widest text-white">
                    FAKTUR INVOICE
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold tracking-wider text-[#C5A880]">
                    {invoiceNo || 'NTC/—'}
                  </p>
                </div>
              </div>

              {/* Meta Information Grid */}
              <div className="mb-8 grid grid-cols-4 gap-4 rounded-[12px] border border-[#26262E] bg-[#141418] p-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                    Tanggal Terbit
                  </p>
                  <p className="mt-1 font-semibold text-white">
                    {formatInvoiceDateLong(issueDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                    Tanggal Event
                  </p>
                  <p className="mt-1 font-semibold text-[#C5A880]">
                    {formatInvoiceDateLong(dueDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                    Mata Uang
                  </p>
                  <p className="mt-1 font-semibold text-white">
                    {currency === 'IDR' ? 'Rupiah (IDR)' : 'US Dollar (USD)'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                    Metode Transfer
                  </p>
                  <p className="mt-1 font-semibold text-[#E5E7EB]">
                    {settings.bank_name || 'Bank Nagari'}
                  </p>
                </div>
              </div>

              {/* Client Info */}
              <div className="mb-8">
                <p className="mb-2 text-[9px] font-bold uppercase tracking-widest text-[#C5A880]">
                  Ditujukan Kepada Klien
                </p>
                <div className="max-w-[460px] break-words">
                  <p className="font-editorial text-lg font-bold text-white">
                    {customer.name || 'Nama Klien'}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#D1D5DB]">
                    {customer.address || 'Alamat Klien'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#9CA3AF]">
                    {customer.email || '—'} • {customer.phone || '—'}
                  </p>
                </div>
              </div>

              {/* Packages Table */}
              <table className="mb-8 w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#2C2C35] bg-[#121216] text-[9px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                    <th className="w-[45%] rounded-l px-3 py-3">Layanan / Paket Dokumentasi</th>
                    <th className="w-[18%] px-3 py-3 text-right">Harga Paket</th>
                    <th className="w-[17%] px-3 py-3 text-right">Uang Muka (DP)</th>
                    <th className="w-[20%] rounded-r px-3 py-3 text-right">Sisa Pembayaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1A22]">
                  {validItems.length === 0 ? (
                    <tr className="border-b border-[#1A1A22] italic text-[#6B7280]">
                      <td className="px-3 py-4 text-xs">
                        Belum ada daftar paket layanan yang dimasukkan
                      </td>
                      <td className="px-3 py-4 text-right text-xs">
                        {formatInvoiceMoney(0, currency)}
                      </td>
                      <td className="px-3 py-4 text-right text-xs">
                        {formatInvoiceMoney(0, currency)}
                      </td>
                      <td className="px-3 py-4 text-right text-xs font-bold text-[#C5A880]">
                        {formatInvoiceMoney(0, currency)}
                      </td>
                    </tr>
                  ) : (
                    validItems.map((item) => {
                      const rowRemaining = item.harga - item.dp;
                      return (
                        <tr
                          key={item.id}
                          className="border-b border-[#1A1A22] text-[#E5E7EB] hover:bg-[#121217]"
                        >
                          <td className="break-words whitespace-normal px-3 py-3.5 text-xs font-semibold text-white">
                            {item.paket || 'Paket Layanan'}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono text-xs text-[#D1D5DB]">
                            {formatInvoiceMoney(item.harga, currency)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono text-xs text-[#34D399]">
                            {formatInvoiceMoney(item.dp, currency)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono text-xs font-bold text-[#C5A880]">
                            {formatInvoiceMoney(rowRemaining, currency)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Summary & Footer */}
            <div>
              <div className="grid grid-cols-12 gap-8 border-t border-[#26262E] pt-6">
                <div className="col-span-7 flex flex-col justify-between">
                  <div>
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-widest text-[#C5A880]">
                      Instruksi Pembayaran &amp; Bank
                    </p>
                    <p className="whitespace-pre-line rounded-lg border border-[#22222B] bg-[#141418] p-3 text-xs leading-relaxed text-[#D1D5DB]">
                      {notes || 'Catatan transaksi kosong.'}
                    </p>
                  </div>

                  <div className="mt-4 rounded-lg border border-[#22222B] bg-[#141418] p-3.5">
                    <p className="mb-1 text-[8px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                      Terbilang (Sisa Pembayaran)
                    </p>
                    <p className="text-xs font-medium italic leading-relaxed text-[#D4B890]">
                      {terbilangText}
                    </p>
                  </div>
                </div>

                <div className="col-span-5 space-y-2.5 text-right">
                  <div className="flex justify-between text-xs text-[#9CA3AF]">
                    <span>Total Harga Paket:</span>
                    <span className="font-mono font-medium text-white">
                      {formatInvoiceMoney(totals.totalHarga, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-[#9CA3AF]">
                    <span>Total Uang Muka (DP):</span>
                    <span className="font-mono font-medium text-[#34D399]">
                      {formatInvoiceMoney(totals.totalDp, currency)}
                    </span>
                  </div>
                  <div className="my-2 flex items-baseline justify-between rounded border border-[#C5A880]/25 bg-black/40 p-2.5 pt-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Sisa Pembayaran:
                    </span>
                    <span className="font-mono text-base font-bold text-[#C5A880]">
                      {formatInvoiceMoney(totals.totalSisa, currency)}
                    </span>
                  </div>
                </div>
              </div>

              <footer className="mt-10 flex items-center justify-between border-t border-[#1C1C22] pt-5 text-[9px] uppercase tracking-widest text-[#6B7280]">
                <p>Generated by {seller.name || 'noetic.visual'} studio. All Rights Reserved.</p>
                <p className="font-bold text-[#C5A880]">@noetic.visual</p>
              </footer>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
