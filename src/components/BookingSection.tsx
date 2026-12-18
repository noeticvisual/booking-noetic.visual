import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, FileCheck2, Landmark, Upload } from 'lucide-react';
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
import { isSafeHttpUrl } from '../utils/urlNormalizer';
import { AvailabilityCalendar } from './AvailabilityCalendar';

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

const DP_OPTIONS_META: Array<{
  id: PaymentOption;
  title: string;
  windowLabel: string;
}> = [
  { id: 'dp_30', title: 'DP 30%', windowLabel: 'Acara > 30 hari' },
  { id: 'dp_50', title: 'DP 50%', windowLabel: 'Acara 4–30 hari' },
  { id: 'full', title: 'Lunas (100%)', windowLabel: 'Wajib untuk H-3 / bebas pilih' },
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
  const [sessionTime, setSessionTime] = useState('09:00');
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

  // Proof of payment upload state (in receipt view)
  const [proofSenderName, setProofSenderName] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState('');

  const unavailableSet = new Set(calendarEntries.map((e) => e.booking_date));

  const categoryOptions = Array.from(
    new Set([
      ...SERVICE_CATEGORIES,
      ...packages.map((p) => p.category).filter((c) => Boolean(c.trim())),
    ])
  );

  const filteredPackages = packages.filter((p) => p.category === selectedServiceCategory);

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

  const formattedSessionTime = sessionTime.includes('WIB')
    ? sessionTime
    : `${sessionTime} WIB`;

  const hasGoogleFormUrl = isSafeHttpUrl(settings.external_booking_url);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedPackageName = isCustomPackage
      ? `${selectedServiceCategory} — Custom Session`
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

    const validationErrors = validateBookingInput(payload, todayWib, unavailableSet);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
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
      if (message === 'DATE_ALREADY_BOOKED') {
        setErrors({
          booking_date:
            'Tanggal ini baru saja dipesan klien lain. Silakan pilih tanggal tersedia lainnya.',
        });
        await onBookingCreated();
      } else if (message === 'INVALID_OR_PAST_DATE') {
        setErrors({ booking_date: 'Tanggal yang dipilih tidak valid atau sudah lewat.' });
      } else {
        setErrors({
          form: 'Pengajuan belum dapat diproses saat ini. Silakan periksa isian Anda dan coba lagi.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAfterReceipt = () => {
    if (proofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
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
  };

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleCopyCode = () => {
    if (!receipt) return;
    void copyToClipboard(receipt.booking_code, () => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleCopyAccount = () => {
    void copyToClipboard(settings.bank_account_number, () => {
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    });
  };

  const handleCopyNominal = () => {
    if (!receipt) return;
    void copyToClipboard(String(receipt.dp_amount_idr ?? 0), () => {
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    });
  };

  const handleProofFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setProofError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProofError('Pilih berkas gambar bukti transfer (JPG, PNG, atau WebP).');
      return;
    }
    if (proofPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadProof = async () => {
    if (!receipt) return;
    if (!proofFile) {
      setProofError('Pilih foto tangkapan layar atau struk bukti transfer terlebih dahulu.');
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
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah bukti transfer. Silakan coba kembali.'
      );
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <section
      id="booking-section"
      aria-label="Kalender dan formulir booking"
      className="scroll-mt-24 bg-[#F7F5F0]"
    >
      <div className="mx-auto max-w-[1200px] px-5 py-14 md:px-8 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
              NOETIC VISUAL — FORM BOOKING
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-normal text-[#141413] sm:text-4xl">
              Cek tanggal kosong &amp; ajukan pemotretan
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C5A55]">
              Pilih tanggal yang masih terbuka di kalender, tentukan layanan dan paket serta skema
              DP yang sesuai, lalu unggah bukti transfer Anda untuk penguncian jadwal.
            </p>
          </div>

          {hasGoogleFormUrl && (
            <a
              href={settings.external_booking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 border border-[#141413]/25 px-4 py-2 text-xs font-medium text-[#141413] rounded-[2px] whitespace-nowrap hover:bg-[#EFECE4]"
            >
              <span>Buka Google Form Cadangan</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Calendar + Studio terms */}
          <div className="lg:col-span-5 space-y-5">
            <AvailabilityCalendar
              year={calendarYear}
              monthIndex0={calendarMonth0}
              todayWib={todayWib}
              selectedDate={selectedDate}
              entries={calendarEntries}
              loading={calendarLoading}
              onPrevMonth={onPrevMonth}
              onNextMonth={onNextMonth}
              onSelectDate={(iso) => {
                onSelectDate(iso);
                setErrors((prev) => ({ ...prev, booking_date: undefined }));
              }}
            />

            <div className="border border-[#141413]/12 bg-[#EFECE4]/70 p-5 space-y-2.5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#141413]">
                Ketentuan Studio, DP &amp; Jadwal
              </p>
              <p className="text-xs leading-relaxed text-[#5C5A55]">{settings.booking_terms}</p>
              <ul className="border-t border-[#141413]/10 pt-2.5 space-y-1 text-xs text-[#5C5A55]">
                <li>• Acara &gt; 30 hari: DP 30%, 50%, atau Lunas 100%.</li>
                <li>• Acara 4–30 hari (termasuk 2 minggu sebelum hari H): minimal DP 50%.</li>
                <li>• Acara H-3 hingga hari H: wajib pelunasan penuh 100%.</li>
              </ul>
            </div>
          </div>

          {/* Right: Structured Booking Form or Confirmation Receipt */}
          <div className="lg:col-span-7">
            {receipt ? (
              <div
                className="border border-[#141413]/20 bg-[#FAF9F6] p-6 sm:p-8"
                data-testid="booking-receipt"
              >
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
                  Pengajuan Tercatat
                </p>
                <h3 className="mt-2 font-editorial text-3xl font-normal text-[#141413]">
                  Terima kasih, {receipt.client_name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5A55]">
                  Jadwal Anda sementara ditandai sebagai{' '}
                  <strong className="text-[#141413]">Menunggu Konfirmasi</strong>. Silakan
                  transfer uang muka sesuai rincian di bawah dan unggah bukti transfernya.
                </p>

                <div className="mt-6 border border-[#141413]/15 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141413]/10 pb-4">
                    <div>
                      <span className="text-xs text-[#5C5A55]">Kode Booking</span>
                      <p className="tabular-nums-mono mt-0.5 text-xl font-medium text-[#141413]">
                        {receipt.booking_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-2 border border-[#141413]/20 px-3.5 py-2 text-xs font-medium text-[#141413] rounded-[2px] hover:bg-[#EFECE4] cursor-pointer"
                    >
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-[#8C5E3C]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedCode ? 'Tersalin' : 'Salin Kode'}</span>
                    </button>
                  </div>

                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-[#5C5A55]">Tanggal Sesi Foto</dt>
                      <dd className="mt-0.5 font-medium text-[#141413]">
                        {formatIndonesianDate(receipt.booking_date)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5C5A55]">Jam Mulai Sesi</dt>
                      <dd className="mt-0.5 font-medium text-[#141413]">{receipt.session_time}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5C5A55]">Layanan &amp; Paket</dt>
                      <dd className="mt-0.5 font-medium text-[#141413]">{receipt.package_name}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5C5A55]">Lokasi Foto</dt>
                      <dd className="mt-0.5 font-medium text-[#141413]">{receipt.event_location}</dd>
                    </div>
                  </dl>

                  {/* DP & Transfer Summary */}
                  <div className="mt-5 border-t border-[#141413]/12 pt-4 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#8C5E3C]">
                        Rincian DP ({getPaymentOptionLabel(receipt.payment_option)})
                      </span>
                      {(receipt.package_price_idr ?? 0) > 0 ? (
                        <>
                          <p className="text-xs text-[#5C5A55]">
                            Harga Paket:{' '}
                            <span className="tabular-nums-mono font-medium text-[#141413]">
                              {formatIdrCurrency(receipt.package_price_idr ?? 0)}
                            </span>
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-[#141413]">
                              Transfer Sekarang:{' '}
                              <span className="tabular-nums-mono text-[#8C5E3C]">
                                {formatIdrCurrency(receipt.dp_amount_idr ?? 0)}
                              </span>
                            </p>
                            <button
                              type="button"
                              onClick={handleCopyNominal}
                              className="inline-flex items-center gap-1 border border-[#141413]/20 px-2 py-0.5 text-[11px] text-[#141413] rounded-[2px] hover:bg-[#EFECE4] cursor-pointer"
                            >
                              {copiedNominal ? (
                                <Check className="h-3 w-3 text-[#8C5E3C]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedNominal ? 'Tersalin' : 'Salin Nominal'}</span>
                            </button>
                          </div>
                          <p className="text-xs text-[#5C5A55]">
                            Sisa Pelunasan:{' '}
                            <span className="tabular-nums-mono font-medium text-[#141413]">
                              {formatIdrCurrency(receipt.remaining_amount_idr ?? 0)}
                            </span>
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-[#5C5A55]">
                          Sesi custom — nominal DP akan dikonfirmasi admin melalui WhatsApp sesuai
                          rincian layanan.
                        </p>
                      )}
                    </div>

                    <div className="border border-[#141413]/12 bg-[#FAF9F6] p-3.5 space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#141413]">
                        <Landmark className="h-3.5 w-3.5 text-[#8C5E3C]" aria-hidden="true" />
                        <span>Rekening Tujuan Transfer</span>
                      </p>
                      <p className="text-xs font-medium text-[#141413]">{settings.bank_name}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="tabular-nums-mono text-sm font-semibold text-[#141413]">
                          {settings.bank_account_number}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyAccount}
                          className="inline-flex items-center gap-1 border border-[#141413]/20 bg-white px-2 py-0.5 text-[11px] text-[#141413] rounded-[2px] hover:bg-[#EFECE4] cursor-pointer"
                        >
                          {copiedAccount ? (
                            <Check className="h-3 w-3 text-[#8C5E3C]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedAccount ? 'Tersalin' : 'Salin No. Rek'}</span>
                        </button>
                      </div>
                      <p className="text-xs text-[#5C5A55]">a/n {settings.bank_account_holder}</p>
                    </div>
                  </div>
                </div>

                {/* Upload Bukti Transfer -> Google Drive Studio */}
                <div className="mt-5 border border-[#141413]/15 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141413]/10 pb-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-[#8C5E3C]">
                        Upload Bukti Transfer DP
                      </p>
                      <p className="mt-0.5 text-xs text-[#5C5A55]">
                        Foto bukti transfer langsung tersimpan ke Google Drive studio &amp; tercatat
                        pada faktur Anda.
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#141413]">
                      {getPaymentStatusLabel(receipt.payment_status)}
                    </span>
                  </div>

                  {receipt.payment_proof_url ? (
                    <div
                      className="mt-4 border border-[#166534]/30 bg-[#F0FDF4] p-4 space-y-2.5"
                      data-testid="proof-upload-success"
                    >
                      <div className="flex items-start gap-2.5">
                        <FileCheck2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#166534]">
                            Bukti Transfer Terkirim
                          </p>
                          <p className="mt-0.5 text-xs text-[#141413]">
                            Pengirim: <strong>{receipt.payment_sender_name || receipt.client_name}</strong>
                            {receipt.payment_proof_name ? ` · ${receipt.payment_proof_name}` : ''}
                          </p>
                        </div>
                      </div>

                      {isSafeHttpUrl(receipt.payment_proof_url) ? (
                        <a
                          href={receipt.payment_proof_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 border border-[#166534]/40 bg-white px-3 py-1.5 text-xs font-medium text-[#166534] rounded-[2px] hover:bg-[#FAF9F6]"
                        >
                          <span>Lihat Bukti di Google Drive</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <p className="text-[11px] text-[#5C5A55]">
                          Tersimpan dalam mode pratinjau lokal.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {proofError && (
                        <div
                          role="alert"
                          className="border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                        >
                          {proofError}
                        </div>
                      )}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="proof-sender-input"
                            className="block text-xs font-medium text-[#141413]"
                          >
                            Nama Pemilik Rekening Pengirim
                          </label>
                          <input
                            id="proof-sender-input"
                            type="text"
                            value={proofSenderName}
                            onChange={(e) => setProofSenderName(e.target.value)}
                            placeholder="Contoh: Nadia Putri"
                            className="mt-1.5 w-full border border-[#141413]/20 bg-[#FAF9F6] px-3 py-2 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="proof-file-input"
                            className="block text-xs font-medium text-[#141413]"
                          >
                            Foto / Screenshot Bukti Transfer (JPG, PNG, WebP)
                          </label>
                          <input
                            id="proof-file-input"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleProofFileSelect}
                            className="mt-1.5 block w-full border border-[#141413]/20 bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#141413] rounded-[2px] file:mr-3 file:border-0 file:bg-[#141413] file:px-3 file:py-1 file:text-xs file:font-medium file:text-[#F7F5F0] hover:file:bg-[#8C5E3C] cursor-pointer"
                          />
                        </div>
                      </div>

                      {proofPreviewUrl && (
                        <div className="flex items-center gap-3 border border-[#141413]/12 bg-[#FAF9F6] p-3">
                          <img
                            src={proofPreviewUrl}
                            alt="Pratinjau bukti transfer"
                            className="h-16 w-16 shrink-0 border border-[#141413]/15 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-[#141413]">
                              {proofFile?.name}
                            </p>
                            <p className="text-[11px] text-[#5C5A55]">
                              Siap diunggah ke Google Drive studio
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[11px] text-[#5C5A55]">
                          Anda juga dapat mengirim ulang bukti langsung via WhatsApp jika perlu.
                        </span>
                        <button
                          type="button"
                          disabled={uploadingProof}
                          onClick={handleUploadProof}
                          className="inline-flex items-center gap-2 bg-[#8C5E3C] px-4 py-2.5 text-xs font-medium text-[#F7F5F0] rounded-[2px] hover:bg-[#734B2E] disabled:opacity-50 cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {uploadingProof ? 'Mengunggah ke Drive...' : 'Unggah Bukti Transfer'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href={buildWhatsAppBookingUrl(settings.admin_whatsapp, receipt, settings.vendor_name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-[#141413] px-5 py-3 text-sm font-medium text-[#F7F5F0] rounded-[2px] transition-colors hover:bg-[#8C5E3C]"
                  >
                    <span>Konfirmasi via WhatsApp</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={handleResetAfterReceipt}
                    className="border border-[#141413]/25 px-5 py-3 text-sm font-medium text-[#141413] rounded-[2px] hover:bg-[#EFECE4] cursor-pointer"
                  >
                    Ajukan Jadwal Lain
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="border border-[#141413]/15 bg-[#FAF9F6] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141413]/12 pb-4">
                  <h3 className="font-editorial text-2xl font-normal text-[#141413]">
                    Formulir Pengajuan Jadwal
                  </h3>
                  <span className="tabular-nums-mono text-xs text-[#8C5E3C]">
                    {selectedDate ? formatIndonesianDate(selectedDate) : 'Belum memilih tanggal'}
                  </span>
                </div>

                {errors.form && (
                  <div
                    role="alert"
                    className="mt-4 border border-[#991B1B]/30 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
                  >
                    {errors.form}
                  </div>
                )}

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="booking-date-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Tanggal Sesi Foto *
                    </label>
                    <input
                      id="booking-date-input"
                      type="date"
                      min={todayWib}
                      value={selectedDate}
                      onChange={(e) => {
                        onSelectDate(e.target.value);
                        setErrors((prev) => ({ ...prev, booking_date: undefined }));
                      }}
                      className="tabular-nums-mono mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                    {errors.booking_date && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.booking_date}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="session-time-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Jam Mulai Sesi (WIB) *
                    </label>
                    <input
                      id="session-time-input"
                      type="time"
                      value={sessionTime}
                      onChange={(e) => {
                        setSessionTime(e.target.value);
                        setErrors((prev) => ({ ...prev, session_time: undefined }));
                      }}
                      className="tabular-nums-mono mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                    {errors.session_time && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.session_time}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="service-category-select"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Pilih Layanan *
                    </label>
                    <select
                      id="service-category-select"
                      value={selectedServiceCategory}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        onChangeSelectedServiceCategory(nextCat);
                        const firstPkg = packages.find((p) => p.category === nextCat);
                        onChangeSelectedPackageId(firstPkg ? firstPkg.id : 'custom');
                      }}
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    >
                      {categoryOptions.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="package-select"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Pilih Paket *
                    </label>
                    <select
                      id="package-select"
                      value={selectedPackageId}
                      onChange={(e) => onChangeSelectedPackageId(e.target.value)}
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    >
                      {filteredPackages.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.name} ({pkg.duration_label}) — {formatIdrCurrency(pkg.price_idr)}
                        </option>
                      ))}
                      <option value="custom">Custom Session / Konsultasi Khusus</option>
                    </select>
                  </div>

                  {/* Pilihan Pembayaran & Uang Muka (DP) */}
                  <div
                    className="sm:col-span-2 border border-[#141413]/15 bg-white p-4 sm:p-5 space-y-4"
                    data-testid="booking-dp-selector"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-[#141413]">
                          Pilihan Pembayaran &amp; Uang Muka (DP) *
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#5C5A55]">
                          {paymentPolicy.ruleSummary}
                        </p>
                      </div>
                      <span className="tabular-nums-mono text-xs font-medium text-[#8C5E3C]">
                        {getPaymentOptionLabel(resolvedPaymentOption)}
                      </span>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3">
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
                            className={`border p-3 text-left transition-colors rounded-[2px] ${
                              !allowed
                                ? 'border-[#141413]/10 bg-[#F7F5F0] text-[#5C5A55]/60 opacity-50 cursor-not-allowed'
                                : selected
                                  ? 'border-[#8C5E3C] bg-[#FAF9F6] text-[#141413] cursor-pointer'
                                  : 'border-[#141413]/15 bg-white text-[#141413] hover:border-[#8C5E3C]/60 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-semibold">{opt.title}</span>
                              {selected && (
                                <Check className="h-3.5 w-3.5 text-[#8C5E3C]" aria-hidden="true" />
                              )}
                            </div>
                            <p className="tabular-nums-mono mt-1 text-sm font-medium text-[#141413]">
                              {isCustomPackage
                                ? `${optAmounts.dpPercentage}%`
                                : formatIdrCurrency(optAmounts.dpAmountIdr)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#5C5A55]">
                              {allowed ? opt.windowLabel : 'Tidak tersedia untuk jarak tanggal ini'}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid gap-3 border-t border-[#141413]/10 pt-3 sm:grid-cols-2">
                      <div className="space-y-1 text-xs">
                        {isCustomPackage ? (
                          <p className="text-[#5C5A55]">
                            Nominal DP sesi custom akan dihitung dari kesepakatan harga bersama tim
                            studio.
                          </p>
                        ) : (
                          <>
                            <div className="flex justify-between gap-2 text-[#5C5A55]">
                              <span>Harga Paket:</span>
                              <span className="tabular-nums-mono font-medium text-[#141413]">
                                {formatIdrCurrency(paymentAmounts.packagePriceIdr)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 text-[#141413] font-medium">
                              <span>Nominal Transfer DP / Bayar:</span>
                              <span className="tabular-nums-mono text-[#8C5E3C]">
                                {formatIdrCurrency(paymentAmounts.dpAmountIdr)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 text-[#5C5A55]">
                              <span>Sisa Pelunasan:</span>
                              <span className="tabular-nums-mono">
                                {formatIdrCurrency(paymentAmounts.remainingAmountIdr)}
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#141413]/12 bg-[#FAF9F6] px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-[#141413]">
                            {settings.bank_name} ·{' '}
                            <span className="tabular-nums-mono">{settings.bank_account_number}</span>
                          </p>
                          <p className="text-[11px] text-[#5C5A55]">
                            a/n {settings.bank_account_holder}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyAccount}
                          className="inline-flex items-center gap-1 border border-[#141413]/20 bg-white px-2.5 py-1 text-[11px] font-medium text-[#141413] rounded-[2px] hover:bg-[#EFECE4] cursor-pointer"
                        >
                          {copiedAccount ? (
                            <Check className="h-3 w-3 text-[#8C5E3C]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedAccount ? 'Tersalin' : 'Salin Rek'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="client-name-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Nama Lengkap Client *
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
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                    {errors.client_name && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.client_name}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="client-whatsapp-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Nomor WhatsApp Active *
                    </label>
                    <input
                      id="client-whatsapp-input"
                      type="tel"
                      value={clientWhatsapp}
                      onChange={(e) => {
                        setClientWhatsapp(e.target.value);
                        setErrors((prev) => ({ ...prev, client_whatsapp: undefined }));
                      }}
                      placeholder="089504693849"
                      className="tabular-nums-mono mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                    {errors.client_whatsapp && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.client_whatsapp}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="client-email-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Alamat Email (Opsional)
                    </label>
                    <input
                      id="client-email-input"
                      type="email"
                      value={clientEmail}
                      onChange={(e) => {
                        setClientEmail(e.target.value);
                        setErrors((prev) => ({ ...prev, client_email: undefined }));
                      }}
                      placeholder="nama@email.com (boleh dikosongkan)"
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                    {errors.client_email && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.client_email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="event-location-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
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
                      placeholder="Contoh: Batusangkar / Padang / Bukittinggi"
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                    {errors.event_location && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.event_location}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="partner-brand-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Nama Pasangan / Kampus / Brand (Opsional)
                    </label>
                    <input
                      id="partner-brand-input"
                      type="text"
                      value={partnerOrBrand}
                      onChange={(e) => setPartnerOrBrand(e.target.value)}
                      placeholder="Contoh: UIN Mahmud Yunus / Nama Pasangan"
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="client-instagram-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Akun Instagram (Opsional)
                    </label>
                    <input
                      id="client-instagram-input"
                      type="text"
                      value={clientInstagram}
                      onChange={(e) => setClientInstagram(e.target.value)}
                      placeholder="@username"
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="booking-notes-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Catatan Konsep atau Referensi Visual (Opsional)
                    </label>
                    <textarea
                      id="booking-notes-input"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ceritakan gambaran singkat acara, kostum, atau referensi visual Anda."
                      className="mt-1.5 w-full border border-[#141413]/20 bg-white px-3.5 py-2.5 text-sm text-[#141413] rounded-[2px] focus:border-[#8C5E3C] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#141413]/12 pt-5">
                  <p className="text-xs text-[#5C5A55]">
                    Tanda * wajib diisi. Setelah mengirim, unggah bukti transfer DP agar jadwal Anda
                    langsung diverifikasi tim studio.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#141413] px-6 py-3 text-sm font-medium text-[#F7F5F0] rounded-[2px] whitespace-nowrap transition-colors duration-150 hover:bg-[#8C5E3C] disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Memproses Jadwal...' : 'Ajukan Booking'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
