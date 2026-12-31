import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  Landmark,
  Upload,
} from 'lucide-react';
import { submitBooking, uploadPaymentProofToStudioDrive } from '../services/studioRepository';
import {
  SERVICE_CATEGORIES,
  type BookingReceipt,
  type PaymentOption,
  type PhotographyPackage,
  type PublicCalendarEntry,
  type SiteSettings,
} from '../types/studio';
import { formatIdrCurrency, formatIndonesianDate } from '../utils/dates';
import {
  buildWhatsAppBookingUrl,
  validateBookingInput,
  type BookingFieldErrors,
} from '../utils/bookingValidation';
import {
  calculatePaymentAmounts,
  getAllowedPaymentOptions,
  getPaymentOptionLabel,
  getPaymentStatusLabel,
  resolvePaymentOptionForDate,
} from '../utils/paymentSchedule';
import {
  DEFAULT_TIME_SLOTS,
  formatSlotLabel,
  getDateSlotSummary,
  isSlotConflicting,
  normalizeSlotTimeKey,
  sanitizeConfiguredSlots,
} from '../utils/slotUtils';
import { isSafeHttpUrl } from '../utils/urlNormalizer';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { EDITORIAL_EASE } from './MotionPrimitives';

interface BookingSectionProps {
  settings: SiteSettings;
  packages: PhotographyPackage[];
  selectedServiceCategory: string;
  onChangeSelectedServiceCategory: (category: string) => void;
  selectedPackageId: string;
  onChangeSelectedPackageId: (pkgId: string) => void;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  calendarYear: number;
  calendarMonth0: number;
  todayWib: string;
  calendarEntries: PublicCalendarEntry[];
  calendarLoading: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onBookingCreated: () => Promise<void>;
}

const BOOKING_STEPS = [
  { id: 1, label: 'Layanan' },
  { id: 2, label: 'Tanggal & Jam' },
  { id: 3, label: 'Data Diri' },
  { id: 4, label: 'Ringkasan & DP' },
] as const;

const DP_OPTIONS_META: Array<{
  id: PaymentOption;
  title: string;
  windowLabel: string;
}> = [
  { id: 'dp_30', title: 'DP 30%', windowLabel: 'Acara > 30 hari' },
  { id: 'dp_50', title: 'DP 50%', windowLabel: 'Acara 4–30 hari' },
  { id: 'full', title: 'Lunas 100%', windowLabel: 'Wajib H-3 / bebas pilih' },
];

export function BookingSection({
  settings,
  packages,
  selectedServiceCategory,
  onChangeSelectedServiceCategory,
  selectedPackageId,
  onChangeSelectedPackageId,
  selectedDate,
  onSelectDate,
  calendarYear,
  calendarMonth0,
  todayWib,
  calendarEntries,
  calendarLoading,
  onPrevMonth,
  onNextMonth,
  onBookingCreated,
}: BookingSectionProps) {
  const configuredSlots = useMemo(
    () => sanitizeConfiguredSlots(settings.default_time_slots ?? DEFAULT_TIME_SLOTS),
    [settings.default_time_slots]
  );

  const [step, setStep] = useState<number>(selectedDate ? 2 : 1);
  const [sessionTime, setSessionTime] = useState<string>(configuredSlots[0] ?? '09:00');
  const [useCustomTime, setUseCustomTime] = useState(false);

  const [clientName, setClientName] = useState('');
  const [partnerOrBrand, setPartnerOrBrand] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientInstagram, setClientInstagram] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentOption, setPaymentOption] = useState<PaymentOption>('dp_30');

  const [errors, setErrors] = useState<BookingFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedNominal, setCopiedNominal] = useState(false);

  // Proof of payment upload state
  const [proofSenderName, setProofSenderName] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState('');

  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...SERVICE_CATEGORIES,
          ...packages.map((p) => p.category).filter((c) => Boolean(c.trim())),
        ])
      ),
    [packages]
  );

  const filteredPackages = useMemo(
    () => packages.filter((p) => p.category === selectedServiceCategory),
    [packages, selectedServiceCategory]
  );

  useEffect(() => {
    if (selectedPackageId === 'custom') return;
    const belongsToCategory = filteredPackages.some((p) => p.id === selectedPackageId);
    if (!belongsToCategory && filteredPackages.length > 0) {
      onChangeSelectedPackageId(filteredPackages[0].id);
    }
  }, [selectedServiceCategory, selectedPackageId, filteredPackages, onChangeSelectedPackageId]);

  useEffect(() => {
    setPaymentOption((prev) => resolvePaymentOptionForDate(prev, selectedDate, todayWib));
  }, [selectedDate, todayWib]);

  // Auto-select first available slot when selectedDate changes
  const selectedDateSummary = useMemo(() => {
    if (!selectedDate) return null;
    return getDateSlotSummary(
      selectedDate,
      calendarEntries,
      configuredSlots,
      settings.max_bookings_per_date
    );
  }, [selectedDate, calendarEntries, configuredSlots, settings.max_bookings_per_date]);

  useEffect(() => {
    if (!selectedDateSummary) return;
    const currentKey = normalizeSlotTimeKey(sessionTime);
    const conflict = isSlotConflicting(selectedDate, currentKey, calendarEntries);
    if (conflict) {
      const firstOpen = selectedDateSummary.slots.find((s) => s.status === 'available');
      if (firstOpen) {
        setSessionTime(firstOpen.slotKey);
        setUseCustomTime(false);
      }
    }
  }, [selectedDate, selectedDateSummary, calendarEntries, sessionTime]);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  const selectedPackageObj =
    packages.find((p) => p.id === selectedPackageId) ?? filteredPackages[0] ?? null;

  const isCustomPackage = selectedPackageId === 'custom' || !selectedPackageObj;
  const activePackagePriceIdr = isCustomPackage ? 0 : Math.max(0, selectedPackageObj.price_idr);
  const paymentPolicy = getAllowedPaymentOptions(selectedDate, todayWib);
  const resolvedPaymentOption = resolvePaymentOptionForDate(paymentOption, selectedDate, todayWib);
  const paymentAmounts = calculatePaymentAmounts(activePackagePriceIdr, resolvedPaymentOption);

  const normalizedSessionKey = normalizeSlotTimeKey(sessionTime);
  const formattedSessionTime = formatSlotLabel(normalizedSessionKey);
  const isCurrentSlotConflicting =
    Boolean(selectedDate) && isSlotConflicting(selectedDate, normalizedSessionKey, calendarEntries);

  const hasGoogleFormUrl = isSafeHttpUrl(settings.external_booking_url);

  const goToNextStep = () => {
    if (step === 2) {
      if (!selectedDate || selectedDate < todayWib) {
        setErrors({ booking_date: 'Pilih tanggal sesi yang masih tersedia.' });
        return;
      }
      if (selectedDateSummary?.isFullDayBlocked || selectedDateSummary?.densityLevel === 'full') {
        setErrors({ booking_date: 'Tanggal ini sudah penuh atau ditutup.' });
        return;
      }
      if (!sessionTime.trim()) {
        setErrors({ session_time: 'Pilih slot jam terlebih dahulu.' });
        return;
      }
      if (isCurrentSlotConflicting) {
        setErrors({ session_time: 'Slot jam ini sudah terisi. Pilih jam lain yang tersedia.' });
        return;
      }
      setErrors({});
    }

    if (step === 3) {
      const nextErr: BookingFieldErrors = {};
      if (clientName.trim().length < 2) nextErr.client_name = 'Masukkan nama lengkap.';
      const cleanWa = clientWhatsapp.replace(/[^\d]/g, '');
      if (cleanWa.length < 9) nextErr.client_whatsapp = 'Masukkan nomor WhatsApp aktif.';
      if (clientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
        nextErr.client_email = 'Format email belum valid.';
      }
      if (eventLocation.trim().length < 2) nextErr.event_location = 'Masukkan lokasi foto.';
      if (Object.keys(nextErr).length > 0) {
        setErrors(nextErr);
        return;
      }
      setErrors({});
    }

    setStep((prev) => Math.min(4, prev + 1));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedPackageName = isCustomPackage
      ? `${selectedServiceCategory} · Custom Session`
      : selectedPackageObj.name;

    const payload = {
      booking_date: selectedDate,
      session_time: formattedSessionTime,
      package_id: isCustomPackage ? null : selectedPackageObj?.id ?? null,
      package_name: resolvedPackageName,
      payment_option: resolvedPaymentOption,
      client_name: clientName,
      partner_or_brand: partnerOrBrand,
      client_whatsapp: clientWhatsapp,
      client_email: clientEmail,
      client_instagram: clientInstagram,
      event_location: eventLocation,
      notes,
    };

    const validationErrors = validateBookingInput(payload, todayWib, new Set(), calendarEntries);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.booking_date || validationErrors.session_time) setStep(2);
      else if (
        validationErrors.client_name ||
        validationErrors.client_whatsapp ||
        validationErrors.event_location
      ) {
        setStep(3);
      }
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const created = await submitBooking(payload, {
        knownPackagePriceIdr: activePackagePriceIdr,
      });
      setReceipt(created);
      setProofSenderName(created.client_name);
      setProofFile(null);
      setProofPreviewUrl('');
      setProofError('');
      await onBookingCreated();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'SLOT_ALREADY_BOOKED' || message === 'DATE_ALREADY_BOOKED') {
        setErrors({
          session_time: 'Slot jam ini baru saja diambil klien lain. Silakan pilih jam lain.',
        });
        setStep(2);
        await onBookingCreated();
      } else if (message === 'INVALID_OR_PAST_DATE') {
        setErrors({ booking_date: 'Tanggal tidak valid atau sudah lewat.' });
        setStep(2);
      } else {
        setErrors({
          form: 'Pengajuan belum dapat diproses. Silakan periksa kembali data Anda.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAfterReceipt = () => {
    if (proofPreviewUrl.startsWith('blob:')) URL.revokeObjectURL(proofPreviewUrl);
    setReceipt(null);
    setClientName('');
    setPartnerOrBrand('');
    setClientWhatsapp('');
    setClientEmail('');
    setClientInstagram('');
    setEventLocation('');
    setNotes('');
    setProofSenderName('');
    setProofFile(null);
    setProofPreviewUrl('');
    setProofError('');
    onSelectDate('');
    setStep(1);
  };

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      // Clipboard blocked
    }
  };

  const handleProofFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setProofError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProofError('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    if (proofPreviewUrl.startsWith('blob:')) URL.revokeObjectURL(proofPreviewUrl);
    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadProof = async () => {
    if (!receipt) return;
    if (!proofFile) {
      setProofError('Pilih foto bukti transfer terlebih dahulu.');
      return;
    }
    setProofError('');
    setUploadingProof(true);
    try {
      const uploaded = await uploadPaymentProofToStudioDrive({
        receipt,
        clientWhatsapp: receipt.client_whatsapp || clientWhatsapp,
        senderName: proofSenderName || receipt.client_name,
        file: proofFile,
      });
      setReceipt((prev) =>
        prev
          ? {
              ...prev,
              payment_proof_url: uploaded.payment_proof_url,
              payment_proof_name: uploaded.payment_proof_name,
              payment_sender_name: uploaded.payment_sender_name,
              payment_status: uploaded.payment_status,
            }
          : prev
      );
      await onBookingCreated();
    } catch (err) {
      setProofError(
        err instanceof Error ? err.message : 'Gagal mengunggah bukti transfer.'
      );
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <section
      id="booking-section"
      aria-label="Kalender dan formulir booking"
      className="scroll-mt-24 bg-[#F8F7F4]"
    >
      <div className="mx-auto max-w-[1240px] px-5 py-14 md:px-8 md:py-18">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#141312]/10 pb-6">
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#8C683D]">
              Cek Jadwal &amp; Booking
            </p>
            <h2 className="mt-1.5 font-editorial text-3xl font-normal text-[#141312] sm:text-4xl">
              Reservasi Sesi Studio
            </h2>
          </div>

          {hasGoogleFormUrl && (
            <a
              href={settings.external_booking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border border-[#141312]/16 px-3.5 py-2 text-xs text-[#5F5B54] hover:text-[#141312] hover:border-[#141312]/35 rounded-[2px]"
            >
              <span>Form Cadangan</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Receipt View */}
        {receipt ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
            className="mt-8 border border-[#141312]/14 bg-[#FFFFFF] p-6 sm:p-8 rounded-[2px]"
            data-testid="booking-receipt"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#141312]/10 pb-5">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#8C683D]">
                  Booking Tercatat
                </p>
                <h3 className="mt-1.5 font-editorial text-3xl font-normal text-[#141312]">
                  Terima kasih, {receipt.client_name}
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-lg text-[#141312]">{receipt.booking_code}</span>
                <button
                  type="button"
                  onClick={() =>
                    void copyToClipboard(receipt.booking_code, () => {
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    })
                  }
                  className="inline-flex items-center gap-1.5 border border-[#141312]/18 px-3 py-1.5 text-xs text-[#141312] hover:border-[#8C683D] rounded-[2px] cursor-pointer"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-[#8C683D]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-4">
                <dl className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                      Tanggal
                    </dt>
                    <dd className="mt-1 text-[#141312]">{formatIndonesianDate(receipt.booking_date)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                      Slot Jam
                    </dt>
                    <dd className="mt-1 font-mono text-[#8C683D]">{receipt.session_time}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                      Paket
                    </dt>
                    <dd className="mt-1 text-[#141312]">{receipt.package_name}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                      Lokasi
                    </dt>
                    <dd className="mt-1 text-[#141312]">{receipt.event_location}</dd>
                  </div>
                </dl>

                <div className="border border-[#141312]/12 bg-[#F8F7F4] p-4 space-y-2 rounded-[2px]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C683D]">
                    {getPaymentOptionLabel(receipt.payment_option)}
                  </p>
                  {(receipt.package_price_idr ?? 0) > 0 ? (
                    <>
                      <div className="flex items-center justify-between text-xs text-[#5F5B54]">
                        <span>Total Paket</span>
                        <span className="font-mono tabular-nums text-[#141312]">
                          {formatIdrCurrency(receipt.package_price_idr ?? 0)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-[#141312]">
                        <span>Transfer Sekarang</span>
                        <span className="inline-flex items-center gap-2">
                          <span className="font-mono tabular-nums text-[#8C683D]">
                            {formatIdrCurrency(receipt.dp_amount_idr ?? 0)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void copyToClipboard(String(receipt.dp_amount_idr ?? 0), () => {
                                setCopiedNominal(true);
                                setTimeout(() => setCopiedNominal(false), 2000);
                              })
                            }
                            className="border border-[#141312]/16 px-2 py-0.5 text-[10px] text-[#141312] hover:border-[#8C683D] rounded-[2px] cursor-pointer"
                          >
                            {copiedNominal ? 'OK' : 'Salin'}
                          </button>
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#5F5B54]">
                        <span>Sisa Pelunasan</span>
                        <span className="font-mono tabular-nums">
                          {formatIdrCurrency(receipt.remaining_amount_idr ?? 0)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#5F5B54]">Nominal DP dikonfirmasi admin via WhatsApp.</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border border-[#141312]/12 bg-[#F8F7F4] p-4 rounded-[2px]">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                      <Landmark className="h-3.5 w-3.5 text-[#8C683D]" />
                      {settings.bank_name}
                    </p>
                    <p className="mt-1 font-mono text-base text-[#141312]">
                      {settings.bank_account_number}
                    </p>
                    <p className="text-[11px] text-[#5F5B54]">a/n {settings.bank_account_holder}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(settings.bank_account_number, () => {
                        setCopiedAccount(true);
                        setTimeout(() => setCopiedAccount(false), 2000);
                      })
                    }
                    className="inline-flex items-center gap-1 border border-[#141312]/18 px-3 py-1.5 text-xs text-[#141312] hover:border-[#8C683D] rounded-[2px] cursor-pointer shrink-0"
                  >
                    {copiedAccount ? <Check className="h-3 w-3 text-[#8C683D]" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedAccount ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
              </div>

              {/* Proof Upload -> Google Drive */}
              <div className="lg:col-span-6 border border-[#141312]/12 bg-[#F8F7F4] p-5 rounded-[2px]">
                <div className="flex items-center justify-between gap-2 border-b border-[#141312]/10 pb-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C683D]">
                    Bukti Transfer (Google Drive)
                  </p>
                  <span className="text-[11px] text-[#5F5B54]">
                    {getPaymentStatusLabel(receipt.payment_status)}
                  </span>
                </div>

                {receipt.payment_proof_url ? (
                  <div
                    className="mt-4 border border-emerald-300 bg-emerald-50 p-4 space-y-2.5 rounded-[2px]"
                    data-testid="proof-upload-success"
                  >
                    <div className="flex items-start gap-2.5">
                      <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-emerald-800">
                          Bukti Transfer Terkirim
                        </p>
                        <p className="mt-0.5 text-xs text-[#141312]/80">
                          {receipt.payment_sender_name || receipt.client_name}
                          {receipt.payment_proof_name ? ` · ${receipt.payment_proof_name}` : ''}
                        </p>
                      </div>
                    </div>
                    {isSafeHttpUrl(receipt.payment_proof_url) && (
                      <a
                        href={receipt.payment_proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 border border-emerald-300/40 px-3 py-1.5 text-xs text-emerald-800 rounded-[2px] hover:bg-emerald-50"
                      >
                        <span>Lihat di Drive</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 space-y-3.5">
                    {proofError && (
                      <div
                        role="alert"
                        className="border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 rounded-[2px]"
                      >
                        {proofError}
                      </div>
                    )}

                    <div>
                      <label htmlFor="proof-sender-input" className="block text-[11px] text-[#5F5B54] mb-1">
                        Nama Rekening Pengirim
                      </label>
                      <input
                        id="proof-sender-input"
                        type="text"
                        value={proofSenderName}
                        onChange={(e) => setProofSenderName(e.target.value)}
                        placeholder="Nama pemilik rekening"
                        className="w-full border border-[#141312]/16 bg-[#FFFFFF] px-3 py-2 text-xs text-[#141312] rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="proof-file-input" className="block text-[11px] text-[#5F5B54] mb-1">
                        Screenshot / Struk (JPG, PNG, WebP)
                      </label>
                      <input
                        id="proof-file-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleProofFileSelect}
                        className="block w-full border border-[#141312]/16 bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#141312] rounded-[2px] file:mr-3 file:border-0 file:bg-[#141312] file:px-3 file:py-1 file:text-xs file:font-medium file:text-[#FFFFFF] hover:file:bg-[#8C683D] cursor-pointer"
                      />
                    </div>

                    {proofPreviewUrl && (
                      <div className="flex items-center gap-3 border border-[#141312]/12 bg-[#FFFFFF] p-2.5 rounded-[2px]">
                        <img
                          src={proofPreviewUrl}
                          alt="Pratinjau bukti transfer"
                          className="h-14 w-14 shrink-0 object-cover rounded-[1px]"
                        />
                        <p className="truncate text-xs text-[#141312]">{proofFile?.name}</p>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={uploadingProof}
                      onClick={handleUploadProof}
                      className="inline-flex w-full items-center justify-center gap-2 bg-[#8C683D] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] rounded-[2px] hover:bg-[#141312] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingProof ? 'Mengunggah...' : 'Unggah Bukti Transfer'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={buildWhatsAppBookingUrl(settings.admin_whatsapp, receipt, settings.vendor_name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#141312] px-5 py-3 text-xs font-medium text-[#FFFFFF] rounded-[2px] hover:bg-[#8C683D] transition-colors"
              >
                <span>Konfirmasi WhatsApp</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={handleResetAfterReceipt}
                className="border border-[#141312]/18 px-5 py-3 text-xs text-[#141312] rounded-[2px] hover:border-[#141312] cursor-pointer"
              >
                Booking Jadwal Lain
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="mt-8 space-y-6">
            {/* 4-Step Visual Progress Bar */}
            <nav aria-label="Tahapan booking" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BOOKING_STEPS.map((item) => {
                const isActive = step === item.id;
                const isDone = step > item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id <= step) setStep(item.id);
                    }}
                    className={`flex items-center gap-2.5 border px-3.5 py-3 text-left rounded-[2px] transition-colors ${
                      isActive
                        ? 'border-[#8C683D] bg-[#FFFFFF] text-[#141312]'
                        : isDone
                          ? 'border-[#141312]/20 bg-[#FFFFFF] text-[#8C683D] cursor-pointer hover:border-[#8C683D]/60'
                          : 'border-[#141312]/10 bg-[#F8F7F4] text-[#5F5B54] cursor-default'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center font-mono text-[10px] rounded-[2px] ${
                        isActive
                          ? 'bg-[#8C683D] text-[#FFFFFF] font-medium'
                          : isDone
                            ? 'border border-[#8C683D]/60 text-[#8C683D]'
                            : 'border border-[#141312]/16 text-[#5F5B54]'
                      }`}
                    >
                      {isDone ? <Check className="h-3 w-3" /> : `0${item.id}`}
                    </span>
                    <span className="text-xs font-medium truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Step Form Container */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="border border-[#141312]/10 bg-[#FFFFFF] p-5 sm:p-8 rounded-[4px] shadow-[0_18px_46px_-34px_rgba(20,19,18,0.16)]"
            >
              {errors.form && (
                <div
                  role="alert"
                  className="mb-5 border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800 rounded-[2px]"
                >
                  {errors.form}
                </div>
              )}

              <AnimatePresence mode="wait">
                {/* STEP 1: SERVICE & PACKAGE */}
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className="space-y-6"
                  >
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54] mb-3">
                        Pilih Kategori Layanan
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {categoryOptions.map((cat) => {
                          const active = selectedServiceCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                onChangeSelectedServiceCategory(cat);
                                const firstPkg = packages.find((p) => p.category === cat);
                                onChangeSelectedPackageId(firstPkg ? firstPkg.id : 'custom');
                              }}
                              className={`border px-3.5 py-2 text-xs rounded-[2px] transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#141312] bg-[#141312] text-[#FFFFFF] font-medium'
                                  : 'border-[#141312]/14 bg-[#F8F7F4] text-[#5F5B54] hover:border-[#141312]/35 hover:text-[#141312]'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54] mb-3">
                        Pilih Paket
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredPackages.map((pkg) => {
                          const active = selectedPackageId === pkg.id;
                          return (
                            <motion.button
                              key={pkg.id}
                              type="button"
                              whileTap={{ scale: 0.985 }}
                              onClick={() => onChangeSelectedPackageId(pkg.id)}
                              className={`flex flex-col justify-between border p-4 text-left rounded-[2px] transition-colors cursor-pointer min-w-0 ${
                                active
                                  ? 'border-[#8C683D] bg-[#8C683D]/10'
                                  : 'border-[#141312]/12 bg-[#F8F7F4] hover:border-[#141312]/30'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5F5B54]">
                                    {pkg.duration_label}
                                  </span>
                                  {active && <Check className="h-3.5 w-3.5 text-[#8C683D]" />}
                                </div>
                                <h3 className="mt-2 font-editorial text-xl text-[#141312]">
                                  {pkg.name}
                                </h3>
                                <p className="mt-1.5 text-[11px] text-[#5F5B54] line-clamp-2">
                                  {pkg.deliverables}
                                </p>
                              </div>
                              <p className="mt-4 font-mono text-sm text-[#8C683D] tabular-nums">
                                {formatIdrCurrency(pkg.price_idr)}
                              </p>
                            </motion.button>
                          );
                        })}

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={() => onChangeSelectedPackageId('custom')}
                          className={`flex flex-col justify-between border p-4 text-left rounded-[2px] transition-colors cursor-pointer ${
                            selectedPackageId === 'custom'
                              ? 'border-[#8C683D] bg-[#8C683D]/10'
                              : 'border-[#141312]/12 bg-[#F8F7F4] hover:border-[#141312]/30'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5F5B54]">
                                Fleksibel
                              </span>
                              {selectedPackageId === 'custom' && (
                                <Check className="h-3.5 w-3.5 text-[#8C683D]" />
                              )}
                            </div>
                            <h3 className="mt-2 font-editorial text-xl text-[#141312]">
                              Custom Session
                            </h3>
                            <p className="mt-1.5 text-[11px] text-[#5F5B54]">
                              Konsultasi kebutuhan khusus via WhatsApp.
                            </p>
                          </div>
                          <p className="mt-4 font-mono text-xs text-[#5F5B54]">Menyesuaikan</p>
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 2: DATE & MULTI-SLOT TIME PICKER */}
                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-7 min-w-0">
                      <AvailabilityCalendar
                        year={calendarYear}
                        monthIndex0={calendarMonth0}
                        todayWib={todayWib}
                        selectedDate={selectedDate}
                        entries={calendarEntries}
                        configuredSlots={configuredSlots}
                        maxBookingsPerDate={settings.max_bookings_per_date}
                        loading={calendarLoading}
                        onPrevMonth={onPrevMonth}
                        onNextMonth={onNextMonth}
                        onSelectDate={(iso) => {
                          onSelectDate(iso);
                          setErrors((prev) => ({ ...prev, booking_date: undefined }));
                        }}
                      />
                      {errors.booking_date && (
                        <p className="mt-2 text-xs text-rose-800">{errors.booking_date}</p>
                      )}
                    </div>

                    <div className="lg:col-span-5 flex flex-col justify-start gap-3 min-w-0">
                      <div className="border border-[#141312]/12 bg-[#F8F7F4] p-5 rounded-[2px] space-y-4">
                        <div className="flex items-center justify-between border-b border-[#141312]/10 pb-3">
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C683D]">
                              Pilih Slot Jam
                            </p>
                            <p className="mt-0.5 text-sm text-[#141312]">
                              {selectedDate
                                ? formatIndonesianDate(selectedDate, true)
                                : 'Pilih tanggal di kalender'}
                            </p>
                          </div>
                          <Clock className="h-4 w-4 text-[#5F5B54] shrink-0" />
                        </div>

                        {!selectedDate ? (
                          <p className="py-6 text-center text-xs text-[#5F5B54]">
                            Klik tanggal yang tersedia untuk melihat slot jam kosong.
                          </p>
                        ) : selectedDateSummary ? (
                          <>
                            <div className="flex items-center justify-between font-mono text-[10px] text-[#5F5B54]">
                              <span>
                                {selectedDateSummary.bookedCount}/{selectedDateSummary.capacity} slot terisi
                              </span>
                              <span className="text-[#8C683D]">
                                {selectedDateSummary.remainingCount} tersisa
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              {selectedDateSummary.slots.map((slot) => {
                                const occupied = slot.status !== 'available';
                                const active =
                                  !useCustomTime &&
                                  !occupied &&
                                  normalizedSessionKey === slot.slotKey;
                                return (
                                  <motion.button
                                    key={slot.slotKey}
                                    type="button"
                                    whileTap={occupied ? undefined : { scale: 0.96 }}
                                    disabled={occupied}
                                    onClick={() => {
                                      setUseCustomTime(false);
                                      setSessionTime(slot.slotKey);
                                      setErrors((prev) => ({ ...prev, session_time: undefined }));
                                    }}
                                    className={`flex items-center justify-between border px-3 py-2.5 text-left rounded-[2px] transition-colors ${
                                      occupied
                                        ? 'border-[#141312]/8 bg-[#F4F2ED] text-[#5F5B54]/55 cursor-not-allowed line-through'
                                        : active
                                          ? 'border-[#8C683D] bg-[#8C683D] text-[#FFFFFF] font-medium cursor-pointer'
                                          : 'border-[#141312]/16 bg-[#FFFFFF] text-[#141312] hover:border-[#8C683D] cursor-pointer'
                                    }`}
                                  >
                                    <span className="font-mono text-xs">{slot.slotKey}</span>
                                    <span className="text-[10px]">
                                      {slot.status === 'available'
                                        ? active
                                          ? 'Dipilih'
                                          : 'Tersedia'
                                        : slot.status === 'blocked'
                                          ? 'Tutup'
                                          : 'Penuh'}
                                    </span>
                                  </motion.button>
                                );
                              })}
                            </div>

                            <div className="border-t border-[#141312]/10 pt-3">
                              <button
                                type="button"
                                onClick={() => setUseCustomTime((prev) => !prev)}
                                className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54] hover:text-[#8C683D] cursor-pointer"
                              >
                                {useCustomTime ? 'Kembali ke daftar slot' : '+ Pakai jam kustom'}
                              </button>
                              {useCustomTime && (
                                <div className="mt-2.5">
                                  <input
                                    id="session-time-input"
                                    type="time"
                                    value={/^\d{2}:\d{2}$/.test(sessionTime) ? sessionTime : '09:00'}
                                    onChange={(e) => {
                                      setSessionTime(e.target.value);
                                      setErrors((prev) => ({ ...prev, session_time: undefined }));
                                    }}
                                    className="w-full border border-[#141312]/16 bg-[#FFFFFF] px-3 py-2 font-mono text-sm text-[#141312] rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                                  />
                                  {isCurrentSlotConflicting && (
                                    <p className="mt-1.5 text-[11px] text-rose-800">
                                      Jam {formattedSessionTime} sudah terisi.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </>
                        ) : null}

                        {errors.session_time && (
                          <p className="text-xs text-rose-800">{errors.session_time}</p>
                        )}
                      </div>

                      <div className="border border-[#141312]/10 bg-[#F8F7F4] px-4 py-3 text-[11px] text-[#5F5B54] rounded-[2px]">
                        Satu tanggal mendukung beberapa sesi berbeda jam selama slot tidak bentrok.
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 3: CLIENT DETAILS */}
                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    <div>
                      <label htmlFor="client-name-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        Nama Lengkap *
                      </label>
                      <input
                        id="client-name-input"
                        type="text"
                        value={clientName}
                        onChange={(e) => {
                          setClientName(e.target.value);
                          setErrors((prev) => ({ ...prev, client_name: undefined }));
                        }}
                        placeholder="Contoh: Nadia Putri"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                      {errors.client_name && (
                        <p className="mt-1 text-xs text-rose-800">{errors.client_name}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="client-whatsapp-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        WhatsApp Aktif *
                      </label>
                      <input
                        id="client-whatsapp-input"
                        type="tel"
                        value={clientWhatsapp}
                        onChange={(e) => {
                          setClientWhatsapp(e.target.value);
                          setErrors((prev) => ({ ...prev, client_whatsapp: undefined }));
                        }}
                        placeholder="08xxxxxxxxxx"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 font-mono text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                      {errors.client_whatsapp && (
                        <p className="mt-1 text-xs text-rose-800">{errors.client_whatsapp}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="event-location-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        Lokasi Foto *
                      </label>
                      <input
                        id="event-location-input"
                        type="text"
                        value={eventLocation}
                        onChange={(e) => {
                          setEventLocation(e.target.value);
                          setErrors((prev) => ({ ...prev, event_location: undefined }));
                        }}
                        placeholder="Batusangkar / Padang / Bukittinggi"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                      {errors.event_location && (
                        <p className="mt-1 text-xs text-rose-800">{errors.event_location}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="partner-brand-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        Pasangan / Kampus / Brand
                      </label>
                      <input
                        id="partner-brand-input"
                        type="text"
                        value={partnerOrBrand}
                        onChange={(e) => setPartnerOrBrand(e.target.value)}
                        placeholder="Opsional"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="client-email-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        Email (Opsional)
                      </label>
                      <input
                        id="client-email-input"
                        type="email"
                        value={clientEmail}
                        onChange={(e) => {
                          setClientEmail(e.target.value);
                          setErrors((prev) => ({ ...prev, client_email: undefined }));
                        }}
                        placeholder="nama@email.com"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                      {errors.client_email && (
                        <p className="mt-1 text-xs text-rose-800">{errors.client_email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="client-instagram-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        Instagram (Opsional)
                      </label>
                      <input
                        id="client-instagram-input"
                        type="text"
                        value={clientInstagram}
                        onChange={(e) => setClientInstagram(e.target.value)}
                        placeholder="@username"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="client-notes-input" className="block text-[11px] text-[#5F5B54] mb-1.5">
                        Catatan (Opsional)
                      </label>
                      <textarea
                        id="client-notes-input"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Konsep warna, jumlah orang, atau catatan waktu"
                        className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#141312] placeholder:text-[#5F5B54]/70/50 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                      />
                    </div>
                  </motion.div>
                )}

                {/* STEP 4: SUMMARY & DP 30% / 50% / 100% */}
                {step === 4 && (
                  <motion.div
                    key="step-4"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-7 space-y-4">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8C683D]">
                          Skema Uang Muka (DP)
                        </p>
                        <p className="mt-1 text-xs text-[#5F5B54]">{paymentPolicy.ruleSummary}</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" data-testid="booking-dp-selector">
                        {DP_OPTIONS_META.map((opt) => {
                          const allowed = paymentPolicy.allowedOptions.includes(opt.id);
                          const selected = resolvedPaymentOption === opt.id;
                          const optAmounts = calculatePaymentAmounts(activePackagePriceIdr, opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={!allowed}
                              aria-pressed={selected}
                              data-testid={`dp-option-${opt.id}`}
                              onClick={() => allowed && setPaymentOption(opt.id)}
                              className={`border p-3.5 text-left rounded-[2px] transition-colors ${
                                !allowed
                                  ? 'border-[#141312]/8 bg-[#F8F7F4] text-[#5F5B54]/40 cursor-not-allowed'
                                  : selected
                                    ? 'border-[#8C683D] bg-[#8C683D]/10 text-[#141312] cursor-pointer'
                                    : 'border-[#141312]/14 bg-[#F8F7F4] text-[#141312] hover:border-[#141312]/35 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">{opt.title}</span>
                                {selected && <Check className="h-3.5 w-3.5 text-[#8C683D]" />}
                              </div>
                              <p className="mt-1.5 font-mono text-sm text-[#8C683D] tabular-nums">
                                {isCustomPackage
                                  ? `${optAmounts.dpPercentage}%`
                                  : formatIdrCurrency(optAmounts.dpAmountIdr)}
                              </p>
                              <p className="mt-0.5 text-[10px] text-[#5F5B54]">
                                {allowed ? opt.windowLabel : 'Tidak tersedia'}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-3 border border-[#141312]/12 bg-[#F8F7F4] px-4 py-3 rounded-[2px]">
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                            {settings.bank_name} · a/n {settings.bank_account_holder}
                          </p>
                          <p className="mt-0.5 font-mono text-sm text-[#141312]">
                            {settings.bank_account_number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(settings.bank_account_number, () => {
                              setCopiedAccount(true);
                              setTimeout(() => setCopiedAccount(false), 2000);
                            })
                          }
                          className="inline-flex items-center gap-1 border border-[#141312]/18 px-3 py-1.5 text-[11px] text-[#141312] hover:border-[#8C683D] rounded-[2px] cursor-pointer shrink-0"
                        >
                          {copiedAccount ? <Check className="h-3 w-3 text-[#8C683D]" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedAccount ? 'Tersalin' : 'Salin Rek'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5 border border-[#141312]/12 bg-[#F8F7F4] p-5 rounded-[2px] space-y-3 text-xs">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8C683D] border-b border-[#141312]/10 pb-2.5">
                        Ringkasan Pemesanan
                      </p>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#5F5B54]">Layanan</span>
                        <span className="text-right text-[#141312]">
                          {isCustomPackage ? `${selectedServiceCategory} · Custom` : selectedPackageObj?.name}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#5F5B54]">Tanggal</span>
                        <span className="text-right text-[#141312]">
                          {selectedDate ? formatIndonesianDate(selectedDate, false) : '-'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#5F5B54]">Slot Jam</span>
                        <span className="font-mono text-[#8C683D]">{formattedSessionTime}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#5F5B54]">Klien</span>
                        <span className="text-right text-[#141312]">{clientName}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#5F5B54]">Lokasi</span>
                        <span className="text-right text-[#141312]">{eventLocation}</span>
                      </div>

                      {!isCustomPackage && (
                        <div className="border-t border-[#141312]/10 pt-3 space-y-1.5">
                          <div className="flex justify-between text-[#5F5B54]">
                            <span>Total</span>
                            <span className="font-mono tabular-nums text-[#141312]">
                              {formatIdrCurrency(paymentAmounts.packagePriceIdr)}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm text-[#141312]">
                            <span>{getPaymentOptionLabel(resolvedPaymentOption)}</span>
                            <span className="font-mono tabular-nums text-[#8C683D]">
                              {formatIdrCurrency(paymentAmounts.dpAmountIdr)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#5F5B54]">
                            <span>Sisa Pelunasan</span>
                            <span className="font-mono tabular-nums">
                              {formatIdrCurrency(paymentAmounts.remainingAmountIdr)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Step Navigation Footer */}
              <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#141312]/10 pt-5">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((prev) => Math.max(1, prev - 1))}
                    className="inline-flex items-center gap-1.5 border border-[#141312]/18 px-4 py-2.5 text-xs text-[#141312] rounded-[2px] hover:border-[#141312] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Kembali</span>
                  </button>
                ) : (
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54]">
                    Langkah 1 dari 4
                  </span>
                )}

                {step < 4 ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={goToNextStep}
                    className="inline-flex items-center gap-2 bg-[#141312] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] rounded-[2px] hover:bg-[#8C683D] transition-colors cursor-pointer"
                  >
                    <span>Lanjut</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                ) : (
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 bg-[#8C683D] px-6 py-2.5 text-xs font-medium text-[#FFFFFF] rounded-[2px] hover:bg-[#141312] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span>{submitting ? 'Memproses...' : 'Kirim Booking'}</span>
                    <Check className="h-3.5 w-3.5" />
                  </motion.button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
