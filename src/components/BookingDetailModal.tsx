import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Instagram,
  Landmark,
  Mail,
  MapPin,
  Package,
  Phone,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  BookingRecord,
  BookingStatus,
  PaymentHistoryEntry,
  PaymentMethod,
  PaymentOption,
  PaymentStatus,
  PhotographyPackage,
} from '../types/studio';
import { formatIdrCurrency, formatIndonesianDate } from '../utils/dates';
import { sanitizeWhatsAppNumber } from '../utils/bookingValidation';
import { findMatchingPackageForBooking } from '../utils/invoiceUtils';
import { getPaymentOptionLabel, getPaymentStatusLabel } from '../utils/paymentSchedule';
import { isSafeHttpUrl } from '../utils/urlNormalizer';

export interface BookingPaymentPatch {
  payment_status?: PaymentStatus;
  payment_option?: PaymentOption;
  payment_method?: PaymentMethod;
  dp_percentage?: number;
  dp_amount_idr?: number;
  paid_amount_idr?: number;
  remaining_amount_idr?: number;
  package_price_idr?: number;
  payment_history?: PaymentHistoryEntry[];
  settled_at?: string | null;
}

interface BookingDetailModalProps {
  booking: BookingRecord | null;
  packages: PhotographyPackage[];
  vendorName: string;
  initialAdminNote: string;
  onClose: () => void;
  onSaveAdminNote: (bookingId: string, note: string) => Promise<void>;
  onStatusChange: (bookingId: string, status: BookingStatus) => Promise<void>;
  onUpdatePayment: (bookingId: string, patch: BookingPaymentPatch) => Promise<void>;
  onDeleteBooking: (booking: BookingRecord) => Promise<void>;
  onSyncToSheet: (booking: BookingRecord) => Promise<void>;
  onCreateInvoice: (booking: BookingRecord) => void;
  onCopyText: (value: string, label: string) => void;
}

const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Menunggu Verifikasi',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai Liputan',
  cancelled: 'Dibatalkan',
  blocked: 'Diblokir Manual',
};

const STATUS_BADGE_CLASS: Record<BookingStatus, string> = {
  pending: 'border-[#C9A982]/45 bg-[#1B1B1B] text-[#C9A982]',
  confirmed: 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200',
  completed: 'border-[#F5F5F5]/30 bg-[#F5F5F5] text-[#0D0D0D]',
  cancelled: 'border-rose-400/30 bg-rose-500/12 text-rose-200',
  blocked: 'border-[#5C5A55]/35 bg-[#1B1B1B] text-[#9A9893]',
};

function formatDateTimeWib(isoTimestamp?: string): string {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  return dt.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' WIB';
}

export function BookingDetailModal({
  booking,
  packages,
  vendorName,
  initialAdminNote,
  onClose,
  onSaveAdminNote,
  onStatusChange,
  onUpdatePayment,
  onDeleteBooking,
  onSyncToSheet,
  onCreateInvoice,
  onCopyText,
}: BookingDetailModalProps) {
  const [noteDraft, setNoteDraft] = useState(initialAdminNote);
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletingBooking, setDeletingBooking] = useState(false);
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [paymentStatusDraft, setPaymentStatusDraft] = useState<PaymentStatus>('unpaid');
  const [dpAmountDraft, setDpAmountDraft] = useState('0');
  const [savingPayment, setSavingPayment] = useState(false);

  useEffect(() => {
    setNoteDraft(initialAdminNote);
    setConfirmingDelete(false);
    setDeletingBooking(false);
    setSyncingSheet(false);
    setPaymentStatusDraft(booking?.payment_status ?? 'unpaid');
    setDpAmountDraft(String(booking?.dp_amount_idr ?? 0));
    setSavingPayment(false);
  }, [booking?.id, booking?.payment_status, booking?.dp_amount_idr, initialAdminNote]);

  useEffect(() => {
    if (!booking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [booking, onClose]);

  if (!booking) return null;

  const matchedPkg = findMatchingPackageForBooking(booking, packages);
  const resolvedPackagePrice =
    (booking.package_price_idr ?? 0) > 0
      ? Number(booking.package_price_idr)
      : matchedPkg?.price_idr ?? 0;
  const parsedDpDraft = Math.max(0, Math.round(Number(dpAmountDraft) || 0));
  const calculatedRemaining =
    resolvedPackagePrice > 0 ? Math.max(0, resolvedPackagePrice - parsedDpDraft) : 0;
  const waDigits = sanitizeWhatsAppNumber(booking.client_whatsapp);
  const waGreeting = encodeURIComponent(
    `Halo Kak ${booking.client_name}, terima kasih telah melakukan reservasi di ${vendorName}.\n` +
      `Kode Booking: ${booking.booking_code}\n` +
      `Tanggal: ${formatIndonesianDate(booking.booking_date)}\n` +
      `Paket: ${booking.package_name}\n\n` +
      `Kami ingin mengonfirmasi detail jadwal pemotretan Kakak.`
  );

  const handleSaveNote = async () => {
    setSavingNote(true);
    try {
      await onSaveAdminNote(booking.id, noteDraft);
    } finally {
      setSavingNote(false);
    }
  };

  const handleStatusClick = async (nextStatus: BookingStatus) => {
    setUpdatingStatus(true);
    try {
      await onStatusChange(booking.id, nextStatus);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSavePaymentPatch = async (override?: Partial<BookingPaymentPatch>) => {
    setSavingPayment(true);
    try {
      const nextDp =
        override?.dp_amount_idr !== undefined ? override.dp_amount_idr : parsedDpDraft;
      const nextRemaining =
        override?.remaining_amount_idr !== undefined
          ? override.remaining_amount_idr
          : resolvedPackagePrice > 0
            ? Math.max(0, resolvedPackagePrice - nextDp)
            : 0;
      await onUpdatePayment(booking.id, {
        package_price_idr: resolvedPackagePrice,
        dp_amount_idr: nextDp,
        remaining_amount_idr: nextRemaining,
        payment_status: override?.payment_status ?? paymentStatusDraft,
        ...(override ?? {}),
      });
    } finally {
      setSavingPayment(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeletingBooking(true);
    try {
      await onDeleteBooking(booking);
    } finally {
      setDeletingBooking(false);
      setConfirmingDelete(false);
    }
  };

  const handleSyncSheetClick = async () => {
    setSyncingSheet(true);
    try {
      await onSyncToSheet(booking);
    } finally {
      setSyncingSheet(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-detail-title"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col border border-[#F5F5F5]/18 bg-[#0D0D0D] text-[#F5F5F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#F5F5F5]/12 bg-[#141414] px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="tabular-nums-mono text-xs font-semibold text-[#F5F5F5]">
                {booking.booking_code}
              </span>
              <span
                className={`border px-2.5 py-0.5 text-[11px] font-medium ${
                  STATUS_BADGE_CLASS[booking.status]
                }`}
              >
                {STATUS_LABELS[booking.status]}
              </span>
              <span className="text-[11px] text-[#9A9893]">
                Masuk: {formatDateTimeWib(booking.created_at)}
              </span>
            </div>
            <h2
              id="booking-detail-title"
              className="mt-2 font-editorial text-3xl font-normal text-[#F5F5F5]"
            >
              {booking.client_name}
              {booking.partner_or_brand ? ` & ${booking.partner_or_brand}` : ''}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pemesanan"
            className="border border-[#F5F5F5]/15 bg-[#0D0D0D] p-2 text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Detail Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {/* Jadwal & Lokasi */}
          <section className="grid gap-3 border border-[#F5F5F5]/12 bg-[#141414] p-4 sm:grid-cols-3">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tanggal Pemotretan</span>
              </p>
              <p className="tabular-nums-mono mt-1.5 text-sm font-medium text-[#F5F5F5]">
                {formatIndonesianDate(booking.booking_date)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Jam / Sesi</span>
              </p>
              <p className="mt-1.5 text-sm font-medium text-[#F5F5F5]">
                {booking.session_time || 'Fleksibel'}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lokasi Acara</span>
              </p>
              <p className="mt-1.5 text-sm font-medium text-[#F5F5F5] break-words">
                {booking.event_location || '—'}
              </p>
            </div>
          </section>

          {/* Paket & Layanan */}
          <section className="border border-[#F5F5F5]/12 bg-[#141414] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Paket &amp; Layanan Dipilih</span>
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {matchedPkg && (
                    <span className="border border-[#C9A982]/30 bg-[#1B1B1B] px-2 py-0.5 text-[11px] font-medium text-[#C9A982]">
                      {matchedPkg.category}
                    </span>
                  )}
                  <h3 className="font-editorial text-2xl text-[#F5F5F5]">{booking.package_name}</h3>
                </div>
              </div>

              {matchedPkg && (
                <div className="text-left sm:text-right">
                  <p className="tabular-nums-mono text-base font-semibold text-[#F5F5F5]">
                    {formatIdrCurrency(matchedPkg.price_idr)}
                  </p>
                  <p className="text-[11px] text-[#9A9893]">{matchedPkg.duration_label}</p>
                </div>
              )}
            </div>

            {matchedPkg?.deliverables && (
              <p className="mt-3 border-t border-[#F5F5F5]/10 pt-3 text-xs leading-relaxed text-[#9A9893]">
                {matchedPkg.deliverables}
              </p>
            )}
          </section>

          {/* Pembayaran, DP & Bukti Transfer */}
          {booking.status !== 'blocked' && (
            <section
              className="border border-[#F5F5F5]/12 bg-[#141414] p-5 space-y-4"
              data-testid="modal-payment-section"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F5F5]/10 pb-3">
                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
                  <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pembayaran, DP &amp; Bukti Transfer</span>
                </p>
                <span className="text-xs font-medium text-[#F5F5F5]">
                  {getPaymentStatusLabel(booking.payment_status)}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-[#9A9893]">Skema Pilihan</p>
                  <p className="mt-0.5 text-sm font-medium text-[#F5F5F5]">
                    {getPaymentOptionLabel(booking.payment_option)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9A9893]">Harga Paket</p>
                  <p className="tabular-nums-mono mt-0.5 text-sm font-medium text-[#F5F5F5]">
                    {resolvedPackagePrice > 0 ? formatIdrCurrency(resolvedPackagePrice) : 'Custom'}
                  </p>
                </div>
                <div>
                  <label htmlFor="modal-dp-amount" className="block text-[11px] text-[#9A9893]">
                    Nominal DP Masuk (IDR)
                  </label>
                  <input
                    id="modal-dp-amount"
                    type="number"
                    min={0}
                    value={dpAmountDraft}
                    onChange={(e) => setDpAmountDraft(e.target.value)}
                    className="tabular-nums-mono mt-1 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-2.5 py-1.5 text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
                  />
                </div>
                <div>
                  <p className="text-[11px] text-[#9A9893]">Sisa Pelunasan</p>
                  <p className="tabular-nums-mono mt-1 text-sm font-semibold text-[#C9A982]">
                    {resolvedPackagePrice > 0 ? formatIdrCurrency(calculatedRemaining) : '—'}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 border-t border-[#F5F5F5]/10 pt-3 sm:grid-cols-2 sm:items-end">
                <div>
                  <label
                    htmlFor="modal-payment-status"
                    className="block text-[11px] text-[#9A9893]"
                  >
                    Status Verifikasi Pembayaran
                  </label>
                  <select
                    id="modal-payment-status"
                    value={paymentStatusDraft}
                    onChange={(e) => setPaymentStatusDraft(e.target.value as PaymentStatus)}
                    className="mt-1 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-2.5 py-1.5 text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
                  >
                    <option value="unpaid">Belum Upload Bukti</option>
                    <option value="waiting_verification">Menunggu Verifikasi DP</option>
                    <option value="dp_paid">DP Terverifikasi</option>
                    <option value="paid_in_full">Lunas Terverifikasi</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <button
                    type="button"
                    disabled={savingPayment}
                    onClick={() => {
                      setPaymentStatusDraft('dp_paid');
                      void handleSavePaymentPatch({ payment_status: 'dp_paid' });
                    }}
                    className="inline-flex items-center gap-1.5 border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-medium text-emerald-200 rounded-[2px] hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Verifikasi DP Masuk</span>
                  </button>
                  {resolvedPackagePrice > 0 && (
                    <button
                      type="button"
                      disabled={savingPayment}
                      onClick={() => {
                        setPaymentStatusDraft('paid_in_full');
                        setDpAmountDraft(String(resolvedPackagePrice));
                        void handleSavePaymentPatch({
                          payment_status: 'paid_in_full',
                          dp_amount_idr: resolvedPackagePrice,
                          remaining_amount_idr: 0,
                        });
                      }}
                      className="border border-[#F5F5F5]/18 bg-[#0D0D0D] px-3 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] disabled:opacity-50 cursor-pointer"
                    >
                      Tandai Lunas
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingPayment}
                    onClick={() => void handleSavePaymentPatch()}
                    className="bg-[#F5F5F5] px-3 py-1.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] disabled:opacity-50 cursor-pointer"
                  >
                    {savingPayment ? 'Menyimpan...' : 'Simpan Info Pembayaran'}
                  </button>
                </div>
              </div>

              {/* Bukti Transfer Google Drive */}
              <div className="border-t border-[#F5F5F5]/10 pt-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9A9893]">
                  Arsip Bukti Transfer Klien (Google Drive)
                </p>
                {booking.payment_proof_url ? (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border border-[#F5F5F5]/10 bg-[#0D0D0D] p-3">
                    <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                      <p className="font-medium text-[#F5F5F5] truncate">
                        Pengirim: {booking.payment_sender_name || booking.client_name}
                      </p>
                      <p className="text-[11px] text-[#9A9893] truncate">
                        {booking.payment_proof_name || 'Bukti Transfer'}
                        {booking.payment_uploaded_at
                          ? ` · Diunggah ${formatDateTimeWib(booking.payment_uploaded_at)}`
                          : ''}
                      </p>
                    </div>
                    {isSafeHttpUrl(booking.payment_proof_url) ? (
                      <a
                        href={booking.payment_proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 bg-[#C9A982] px-3 py-1.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#F5F5F5]"
                      >
                        <span>Lihat Bukti TF (Drive)</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : booking.payment_proof_url.startsWith('data:image/') ? (
                      <img
                        src={booking.payment_proof_url}
                        alt="Pratinjau bukti transfer klien"
                        className="h-14 w-14 border border-[#F5F5F5]/12 object-cover"
                      />
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-[#9A9893]">
                    Klien belum mengunggah bukti transfer melalui form booking.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Data Kontak Klien Lengkap */}
          <section className="border border-[#F5F5F5]/12 bg-[#141414] p-5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Identitas &amp; Kontak Klien</span>
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-[#9A9893]">Nama Pemesan</p>
                <p className="mt-0.5 text-sm font-medium text-[#F5F5F5]">{booking.client_name}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#9A9893]">Pasangan / Brand / Grup</p>
                <p className="mt-0.5 text-sm font-medium text-[#F5F5F5]">
                  {booking.partner_or_brand || '—'}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-1 text-[11px] text-[#9A9893]">
                  <Phone className="h-3 w-3" aria-hidden="true" />
                  <span>Nomor WhatsApp</span>
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="tabular-nums-mono text-sm font-medium text-[#F5F5F5]">
                    {booking.client_whatsapp || '—'}
                  </span>
                  {booking.client_whatsapp && (
                    <button
                      type="button"
                      onClick={() => onCopyText(booking.client_whatsapp, 'Nomor WhatsApp klien')}
                      className="inline-flex items-center gap-1 border border-[#F5F5F5]/15 bg-[#0D0D0D] px-2 py-0.5 text-[11px] hover:bg-[#1B1B1B] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Salin</span>
                    </button>
                  )}
                  {waDigits && (
                    <a
                      href={`https://wa.me/${waDigits}?text=${waGreeting}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#0D0D0D] hover:bg-[#C9A982]"
                    >
                      <span>Chat WA</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <p className="flex items-center gap-1 text-[11px] text-[#9A9893]">
                  <Mail className="h-3 w-3" aria-hidden="true" />
                  <span>Email Klien</span>
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="text-sm text-[#F5F5F5] break-all">
                    {booking.client_email || '—'}
                  </span>
                  {booking.client_email && (
                    <button
                      type="button"
                      onClick={() => onCopyText(booking.client_email, 'Email klien')}
                      className="inline-flex items-center gap-1 border border-[#F5F5F5]/15 bg-[#0D0D0D] px-2 py-0.5 text-[11px] hover:bg-[#1B1B1B] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Salin</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <p className="flex items-center gap-1 text-[11px] text-[#9A9893]">
                  <Instagram className="h-3 w-3" aria-hidden="true" />
                  <span>Akun Instagram</span>
                </p>
                <p className="mt-0.5 text-sm text-[#F5F5F5]">
                  {booking.client_instagram || '—'}
                </p>
              </div>
            </div>
          </section>

          {/* Catatan Klien */}
          <section className="border border-[#F5F5F5]/12 bg-[#141414] p-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#C9A982]">
              Catatan Tambahan &amp; Referensi Klien
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#F5F5F5]">
              {booking.notes?.trim() || 'Tidak ada catatan tambahan dari klien.'}
            </p>
          </section>

          {/* Catatan Internal Admin */}
          <section className="border border-[#F5F5F5]/12 bg-[#141414] p-5">
            <label
              htmlFor="modal-admin-note"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#9A9893]"
            >
              Catatan Internal Admin
            </label>
            <textarea
              id="modal-admin-note"
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Catat info DP, permintaan khusus, atau status koordinasi tim..."
              className="mt-2 w-full border border-[#F5F5F5]/15 bg-[#0D0D0D] px-3 py-2 text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
            />
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                disabled={savingNote}
                onClick={handleSaveNote}
                className="border border-[#F5F5F5]/18 bg-[#0D0D0D] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] disabled:opacity-50 cursor-pointer"
              >
                {savingNote ? 'Menyimpan...' : 'Simpan Catatan Admin'}
              </button>
            </div>
          </section>
        </div>

        {/* Modal Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F5F5F5]/12 bg-[#141414] px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {booking.status === 'pending' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusClick('confirmed')}
                className="bg-[#F5F5F5] px-3.5 py-2 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] disabled:opacity-50 cursor-pointer"
              >
                Konfirmasi Jadwal
              </button>
            )}
            {booking.status === 'confirmed' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusClick('completed')}
                className="bg-[#C9A982] px-3.5 py-2 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#F5F5F5] disabled:opacity-50 cursor-pointer"
              >
                Tandai Selesai
              </button>
            )}
            {(booking.status === 'pending' ||
              booking.status === 'confirmed' ||
              booking.status === 'blocked') && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusClick('cancelled')}
                className="border border-rose-400/30 bg-[#0D0D0D] px-3.5 py-2 text-xs font-medium text-rose-200 rounded-[2px] hover:bg-rose-500/12 disabled:opacity-50 cursor-pointer"
              >
                {booking.status === 'blocked' ? 'Buka Blokir' : 'Batalkan'}
              </button>
            )}
            {booking.status === 'cancelled' && (
              <button
                type="button"
                disabled={updatingStatus || deletingBooking}
                onClick={() => handleStatusClick('pending')}
                className="border border-[#F5F5F5]/18 bg-[#0D0D0D] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] disabled:opacity-50 cursor-pointer"
              >
                Aktifkan Lagi
              </button>
            )}
            {confirmingDelete ? (
              <div className="flex flex-wrap items-center gap-2 border border-rose-400/30 bg-rose-500/12 px-2.5 py-1.5 rounded-[2px]">
                <span className="text-[11px] font-medium text-rose-200">
                  Hapus dari web? (Data Google Sheet tetap aman)
                </span>
                <button
                  type="button"
                  disabled={deletingBooking}
                  onClick={handleConfirmDelete}
                  className="bg-[#991B1B] px-2.5 py-1 text-[11px] font-medium text-white rounded-[2px] hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                >
                  {deletingBooking ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
                <button
                  type="button"
                  disabled={deletingBooking}
                  onClick={() => setConfirmingDelete(false)}
                  className="border border-[#F5F5F5]/18 bg-[#0D0D0D] px-2.5 py-1 text-[11px] font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={updatingStatus || deletingBooking}
                onClick={() => setConfirmingDelete(true)}
                aria-label={`Hapus booking ${booking.booking_code}`}
                className="inline-flex items-center gap-1.5 border border-rose-400/30 bg-[#0D0D0D] px-3.5 py-2 text-xs font-medium text-rose-200 rounded-[2px] hover:bg-rose-500/12 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Booking</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {booking.status !== 'blocked' && (
              <button
                type="button"
                disabled={syncingSheet}
                onClick={handleSyncSheetClick}
                className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/18 bg-[#0D0D0D] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] rounded-[2px] hover:bg-[#1B1B1B] disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#C9A982]" aria-hidden="true" />
                <span>{syncingSheet ? 'Mengirim...' : 'Kirim ke Sheet'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onCreateInvoice(booking)}
              className="inline-flex items-center gap-2 bg-[#F5F5F5] px-4 py-2 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[#C5A880]" aria-hidden="true" />
              <span>Buat Faktur Invoice</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
