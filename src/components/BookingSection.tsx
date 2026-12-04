import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { submitBooking } from '../services/studioRepository';
import {
  SERVICE_CATEGORIES,
  type BookingReceipt,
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

  const [errors, setErrors] = useState<BookingFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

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

  const selectedPackageObj =
    packages.find((p) => p.id === selectedPackageId) ?? filteredPackages[0] ?? null;

  const formattedSessionTime = sessionTime.includes('WIB')
    ? sessionTime
    : `${sessionTime} WIB`;

  const hasGoogleFormUrl = isSafeHttpUrl(settings.external_booking_url);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedPackageName =
      selectedPackageId === 'custom' || !selectedPackageObj
        ? `${selectedServiceCategory} — Custom Session`
        : selectedPackageObj.name;

    const payload = {
      booking_date: selectedDate,
      session_time: formattedSessionTime,
      package_id: selectedPackageId === 'custom' ? null : selectedPackageObj?.id ?? null,
      package_name: resolvedPackageName,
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
      const created = await submitBooking(payload);
      setReceipt(created);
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
    setReceipt(null);
    setClientName('');
    setPartnerOrBrand('');
    setClientWhatsapp('');
    setClientEmail('');
    setClientInstagram('');
    setEventLocation('');
    setNotes('');
    onSelectDate('');
  };

  const handleCopyCode = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.booking_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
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
              Pilih tanggal yang masih terbuka di kalender, tentukan layanan dan paket yang sesuai,
              lalu simpan kode reservasi Anda untuk konfirmasi bersama tim studio.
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

            <div className="border border-[#141413]/12 bg-[#EFECE4]/70 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#141413]">
                Ketentuan Studio &amp; Jadwal
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#5C5A55]">{settings.booking_terms}</p>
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
                  <strong className="text-[#141413]">Menunggu Konfirmasi</strong> agar tidak
                  terambil pemesan lain sambil menunggu verifikasi admin.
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
                    Tanda * wajib diisi. Email bersifat opsional. Tidak ada tagihan otomatis saat
                    mengirim formulir.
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
