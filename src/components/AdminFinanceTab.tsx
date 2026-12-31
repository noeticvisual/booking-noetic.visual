import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Wallet,
  Clock,
  Users,
  TrendingUp,
  Search,
  Check,
  X,
  Calendar,
  CreditCard,
  History,
} from 'lucide-react';
import type {
  BookingRecord,
  PaymentMethod,
  PhotographyPackage,
} from '../types/studio';
import { PAYMENT_METHODS } from '../types/studio';
import { formatIdrCurrency, formatIndonesianDate } from '../utils/dates';
import {
  buildCategoryRevenueSeries,
  buildFinanceRows,
  buildIncomeTrendSeries,
  buildQuickPaymentPatch,
  computeFinanceSummary,
  formatCompactIdr,
  getFinanceDateRange,
  type FinanceClientRow,
  type FinancePeriodPreset,
  type SimplePaymentFilter,
} from '../utils/financeUtils';
import { AnimatedMetric, EDITORIAL_EASE } from './MotionPrimitives';

interface AdminFinanceTabProps {
  bookings: BookingRecord[];
  packages: PhotographyPackage[];
  todayWib: string;
  onUpdatePayment: (
    bookingId: string,
    patch: ReturnType<typeof buildQuickPaymentPatch>
  ) => Promise<void>;
  onOpenBooking?: (booking: BookingRecord) => void;
}

const PERIOD_OPTIONS: { id: FinancePeriodPreset; label: string }[] = [
  { id: 'weekly', label: '7 Hari' },
  { id: 'monthly', label: 'Bulan Ini' },
  { id: 'yearly', label: 'Tahun Ini' },
  { id: 'custom', label: 'Kustom' },
];

const STATUS_FILTER_OPTIONS: { id: SimplePaymentFilter; label: string }[] = [
  { id: 'all', label: 'Semua Status' },
  { id: 'belum_dp', label: 'Belum DP' },
  { id: 'dp_masuk', label: 'DP Masuk' },
  { id: 'lunas', label: 'Lunas' },
];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
}

function DarkFinanceTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-[2px] border border-[#141312]/18 bg-[#FFFFFF] px-3 py-2 text-[11px] shadow-xl">
      <p className="font-mono uppercase tracking-[0.14em] text-[#5F5B54] mb-1.5">
        {label}
      </p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#141312]/80">
              <span
                className="h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: entry.color || '#8C683D' }}
              />
              {entry.name}
            </span>
            <span className="font-mono tabular-nums text-[#141312]">
              {formatIdrCurrency(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminFinanceTab({
  bookings,
  packages,
  todayWib,
  onUpdatePayment,
  onOpenBooking,
}: AdminFinanceTabProps) {
  const [period, setPeriod] = useState<FinancePeriodPreset>('monthly');
  const [customStart, setCustomStart] = useState<string>(todayWib.slice(0, 7) + '-01');
  const [customEnd, setCustomEnd] = useState<string>(todayWib);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SimplePaymentFilter>('all');

  const [editingRow, setEditingRow] = useState<FinanceClientRow | null>(null);
  const [editStatus, setEditStatus] = useState<'belum_dp' | 'dp_masuk' | 'lunas'>('dp_masuk');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('Bank Nagari');
  const [editAmount, setEditAmount] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeRange = useMemo(
    () => getFinanceDateRange(period, todayWib, customStart, customEnd),
    [period, todayWib, customStart, customEnd]
  );

  const periodRows = useMemo(
    () => buildFinanceRows(bookings, packages, activeRange),
    [bookings, packages, activeRange]
  );

  const summary = useMemo(() => computeFinanceSummary(periodRows), [periodRows]);

  const trendSeries = useMemo(
    () => buildIncomeTrendSeries(periodRows, activeRange, period),
    [periodRows, activeRange, period]
  );

  const categorySeries = useMemo(
    () => buildCategoryRevenueSeries(periodRows),
    [periodRows]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodRows.filter((row) => {
      if (statusFilter !== 'all' && row.simpleStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        row.clientName.toLowerCase().includes(q) ||
        row.packageName.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.booking.booking_code.toLowerCase().includes(q)
      );
    });
  }, [periodRows, searchQuery, statusFilter]);

  const maxCategoryValue = useMemo(() => {
    return categorySeries.reduce(
      (max, item) => Math.max(max, item.contractValue, item.revenue),
      0
    );
  }, [categorySeries]);

  const openQuickEditor = (
    row: FinanceClientRow,
    presetStatus?: 'belum_dp' | 'dp_masuk' | 'lunas'
  ) => {
    const minDp =
      row.totalPriceIdr > 0
        ? Math.max(row.dpAmountIdr, Math.round(row.totalPriceIdr * 0.3))
        : row.dpAmountIdr;
    const nextSt = presetStatus ?? (row.simpleStatus === 'belum_dp' ? 'dp_masuk' : row.simpleStatus);
    setEditingRow(row);
    setEditStatus(nextSt);
    setEditMethod(
      (PAYMENT_METHODS.includes(row.paymentMethod as PaymentMethod)
        ? row.paymentMethod
        : 'Bank Nagari') as PaymentMethod
    );
    if (nextSt === 'lunas') {
      setEditAmount(String(row.totalPriceIdr));
    } else if (nextSt === 'dp_masuk') {
      setEditAmount(String(row.paidAmountIdr > 0 ? row.paidAmountIdr : minDp));
    } else {
      setEditAmount('0');
    }
    setEditNote('');
  };

  const handleSaveQuickPayment = async () => {
    if (!editingRow) return;
    setSavingId(editingRow.booking.id);
    setFeedback(null);
    try {
      const numericAmount = Number(editAmount.replace(/[^\d]/g, '')) || 0;
      const patch = buildQuickPaymentPatch(editingRow, {
        status: editStatus,
        method: editMethod,
        amountPaidIdr: editStatus === 'dp_masuk' ? numericAmount : undefined,
        note: editNote.trim() || undefined,
      });
      await onUpdatePayment(editingRow.booking.id, patch);
      setFeedback({
        type: 'ok',
        text: `Pembayaran ${editingRow.clientName} diperbarui.`,
      });
      setEditingRow(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui pembayaran.',
      });
    } finally {
      setSavingId(null);
    }
  };

  const statusBadgeClass = (status: FinanceClientRow['simpleStatus']) => {
    if (status === 'lunas') {
      return 'border-[#8C683D]/45 bg-[#8C683D]/14 text-[#E6CFAF]';
    }
    if (status === 'dp_masuk') {
      return 'border-[#141312]/25 bg-[#141312]/5 text-[#141312]';
    }
    return 'border-[#141312]/12 bg-transparent text-[#5F5B54]';
  };

  return (
    <div className="space-y-8 min-w-0">
      {/* Header & Period Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#141312]/12 pb-6">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8C683D]">
            Keuangan Studio
          </p>
          <h2 className="mt-1.5 font-serif text-2xl sm:text-3xl text-[#141312] tracking-tight">
            Arus Kas &amp; Piutang
          </h2>
          <p className="mt-1 text-xs text-[#5F5B54]">{activeRange.label}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="inline-flex flex-wrap border border-[#141312]/14 bg-[#FFFFFF] p-0.5 rounded-[2px]">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`relative px-3.5 py-2 text-[11px] font-medium tracking-wide transition-colors rounded-[1px] ${
                    active ? 'text-[#FFFFFF]' : 'text-[#5F5B54] hover:text-[#141312]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="finance-period-active"
                      transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                      className="absolute inset-0 bg-[#141312] rounded-[1px]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Custom Date Range Inputs */}
      <AnimatePresence initial={false}>
        {period === 'custom' && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            className="flex flex-wrap items-end gap-3 border border-[#141312]/12 bg-[#FFFFFF] p-4 rounded-[2px]"
          >
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#5F5B54] mb-1.5">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="border border-[#141312]/16 bg-[#F8F7F4] px-3 py-2 text-xs text-[#141312] rounded-[2px] focus:border-[#8C683D] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#5F5B54] mb-1.5">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="border border-[#141312]/16 bg-[#F8F7F4] px-3 py-2 text-xs text-[#141312] rounded-[2px] focus:border-[#8C683D] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#5F5B54] pb-2">
              <Calendar className="h-3.5 w-3.5 text-[#8C683D]" />
              <span>Filter otomatis aktif</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center justify-between gap-3 border px-4 py-2.5 text-xs rounded-[2px] ${
            feedback.type === 'ok'
              ? 'border-[#8C683D]/40 bg-[#8C683D]/10 text-[#E6CFAF]'
              : 'border-rose-500/40 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100"
            aria-label="Tutup pesan"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
          className="border border-[#141312]/12 bg-[#FFFFFF] p-5 rounded-[2px] min-w-0"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Pemasukan Bersih
            </span>
            <Wallet className="h-4 w-4 text-[#8C683D]" />
          </div>
          <p className="mt-3 font-serif text-2xl sm:text-[26px] text-[#141312] tabular-nums truncate">
            <AnimatedMetric value={summary.netIncomeIdr} format={formatIdrCurrency} />
          </p>
          <p className="mt-1.5 text-[11px] text-[#5F5B54]">
            {summary.paidCount} lunas · {summary.dpCount} DP masuk
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
          className="border border-[#141312]/12 bg-[#FFFFFF] p-5 rounded-[2px] min-w-0"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Sisa Pelunasan
            </span>
            <Clock className="h-4 w-4 text-[#5F5B54]" />
          </div>
          <p className="mt-3 font-serif text-2xl sm:text-[26px] text-[#141312] tabular-nums truncate">
            <AnimatedMetric value={summary.totalReceivablesIdr} format={formatIdrCurrency} />
          </p>
          <p className="mt-1.5 text-[11px] text-[#5F5B54]">
            {summary.unpaidCount} belum DP
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
          className="border border-[#141312]/12 bg-[#FFFFFF] p-5 rounded-[2px] min-w-0"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Klien Terjadwal
            </span>
            <Users className="h-4 w-4 text-[#8C683D]" />
          </div>
          <p className="mt-3 font-serif text-2xl sm:text-[26px] text-[#141312] tabular-nums">
            <AnimatedMetric value={summary.scheduledClientsCount} format={(v) => `${v} Klien`} />
          </p>
          <p className="mt-1.5 text-[11px] text-[#5F5B54] truncate">
            Kontrak {formatIdrCurrency(summary.totalContractIdr)}
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
          className="border border-[#141312]/12 bg-[#FFFFFF] p-5 rounded-[2px] min-w-0"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Rata-rata Proyek
            </span>
            <TrendingUp className="h-4 w-4 text-[#5F5B54]" />
          </div>
          <p className="mt-3 font-serif text-2xl sm:text-[26px] text-[#141312] tabular-nums truncate">
            <AnimatedMetric value={summary.averageProjectValueIdr} format={formatIdrCurrency} />
          </p>
          <p className="mt-1.5 text-[11px] text-[#5F5B54]">
            Per sesi terjadwal
          </p>
        </motion.div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Income Trend Chart */}
        <div className="xl:col-span-8 border border-[#141312]/12 bg-[#FFFFFF] p-5 rounded-[2px] min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
                Tren Pemasukan
              </p>
              <h3 className="mt-1 font-serif text-lg text-[#141312]">
                Masuk vs Sisa Piutang
              </h3>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#5F5B54]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[1px] bg-[#8C683D]" />
                Masuk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[1px] bg-[#3A3A3A]" />
                Piutang
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full min-w-0">
            {trendSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#5F5B54]">
                Belum ada transaksi di periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendSeries} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid
                    vertical={false}
                    stroke="rgba(245,245,245,0.06)"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#5F5B54', fontSize: 10 }}
                    axisLine={{ stroke: 'rgba(245,245,245,0.12)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatCompactIdr}
                    tick={{ fill: '#5F5B54', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkFinanceTooltip />} cursor={{ fill: 'rgba(20,19,18,0.04)' }} />
                  <Bar
                    dataKey="pemasukan"
                    name="Pemasukan"
                    stackId="cash"
                    fill="#141312"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="piutang"
                    name="Piutang"
                    stackId="cash"
                    fill="#323232"
                    radius={[2, 2, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Revenue Distribution */}
        <div className="xl:col-span-4 border border-[#141312]/12 bg-[#FFFFFF] p-5 rounded-[2px] min-w-0 flex flex-col">
          <div className="mb-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Distribusi Layanan
            </p>
            <h3 className="mt-1 font-serif text-lg text-[#141312]">
              Per Sub-Brand &amp; Kategori
            </h3>
          </div>

          {categorySeries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-xs text-[#5F5B54]">
              Belum ada data kategori.
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {categorySeries.map((item) => {
                const contractPct =
                  maxCategoryValue > 0 ? Math.max(4, (item.contractValue / maxCategoryValue) * 100) : 0;
                const paidPct =
                  item.contractValue > 0
                    ? Math.min(100, (item.revenue / item.contractValue) * 100)
                    : 0;
                return (
                  <div key={item.category} className="space-y-1.5 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="truncate text-[#141312]">{item.category}</span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#8C683D]">
                        {formatIdrCurrency(item.revenue)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#F4F2ED] rounded-[1px] overflow-hidden">
                      <div
                        className="h-full bg-[#3A3A3A] relative transition-all duration-500"
                        style={{ width: `${contractPct}%` }}
                      >
                        <div
                          className="h-full bg-[#8C683D] transition-all duration-500"
                          style={{ width: `${paidPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#5F5B54]">
                      <span>{item.clients} sesi</span>
                      <span>Total {formatCompactIdr(item.contractValue)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Client Financial Table */}
      <div className="border border-[#141312]/12 bg-[#FFFFFF] rounded-[2px] min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 border-b border-[#141312]/12">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Daftar Pembayaran
            </p>
            <h3 className="mt-0.5 font-serif text-lg text-[#141312]">
              {filteredRows.length} Transaksi Klien
            </h3>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5F5B54]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari klien atau paket"
                className="w-full sm:w-56 border border-[#141312]/14 bg-[#F8F7F4] pl-8 pr-3 py-2 text-xs text-[#141312] placeholder:text-[#5F5B54]/70/70 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as SimplePaymentFilter)}
              className="border border-[#141312]/14 bg-[#F8F7F4] px-3 py-2 text-xs text-[#141312] rounded-[2px] focus:border-[#8C683D] focus:outline-none"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto dark-scroll">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#141312]/10 bg-[#101010] font-mono text-[10px] uppercase tracking-[0.15em] text-[#5F5B54]">
                <th className="px-4 py-3 font-normal">Tanggal</th>
                <th className="px-3 py-3 font-normal">Jam</th>
                <th className="px-3 py-3 font-normal">Klien</th>
                <th className="px-3 py-3 font-normal">Layanan / Paket</th>
                <th className="px-3 py-3 font-normal text-right">Total</th>
                <th className="px-3 py-3 font-normal text-right">DP / Masuk</th>
                <th className="px-3 py-3 font-normal text-right">Sisa</th>
                <th className="px-3 py-3 font-normal">Metode</th>
                <th className="px-3 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141312]/8">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-xs text-[#5F5B54]">
                    Tidak ada data pembayaran sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.booking.id}
                    className="hover:bg-[#F4F2ED]/70 transition-colors"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] text-[#141312]">
                      {formatIndonesianDate(row.date, false)}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap font-mono text-[11px] text-[#5F5B54]">
                      {row.time}
                    </td>
                    <td className="px-3 py-3.5 max-w-[200px]">
                      {onOpenBooking ? (
                        <button
                          type="button"
                          onClick={() => onOpenBooking(row.booking)}
                          className="text-left font-medium text-[#141312] hover:text-[#8C683D] transition-colors truncate block max-w-full"
                        >
                          {row.clientName}
                        </button>
                      ) : (
                        <span className="font-medium text-[#141312] truncate block">
                          {row.clientName}
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-[#5F5B54]">
                        {row.booking.booking_code}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 max-w-[200px]">
                      <span className="block truncate text-[#141312]/90">
                        {row.packageName}
                      </span>
                      <span className="font-mono text-[10px] text-[#5F5B54]">
                        {row.category}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-[#141312]">
                      {formatIdrCurrency(row.totalPriceIdr)}
                    </td>
                    <td className="px-3 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-[#8C683D]">
                      {formatIdrCurrency(row.paidAmountIdr)}
                    </td>
                    <td className="px-3 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-[#5F5B54]">
                      {formatIdrCurrency(row.remainingAmountIdr)}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap text-[11px] text-[#141312]/80">
                      {row.paymentMethod}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-block border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] rounded-[2px] ${statusBadgeClass(row.simpleStatus)}`}
                      >
                        {row.simpleStatusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openQuickEditor(row)}
                          className="border border-[#141312]/16 px-2.5 py-1 text-[11px] text-[#141312] hover:border-[#8C683D] hover:text-[#8C683D] rounded-[2px] transition-colors"
                        >
                          Catat
                        </button>
                        {row.simpleStatus !== 'lunas' && (
                          <button
                            type="button"
                            onClick={() => openQuickEditor(row, 'lunas')}
                            className="border border-[#8C683D]/40 bg-[#8C683D]/10 px-2.5 py-1 text-[11px] text-[#E6CFAF] hover:bg-[#8C683D]/22 rounded-[2px] transition-colors"
                          >
                            Lunasi
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Payment Update Modal */}
      <AnimatePresence>
        {editingRow && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#141312]/50 p-4 backdrop-blur-xs"
            onClick={() => setEditingRow(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md border border-[#141312]/16 bg-[#FFFFFF] p-6 rounded-[2px] shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#141312]/10 pb-4">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8C683D]">
                    Update Pembayaran
                  </p>
                  <h4 className="mt-1 font-serif text-xl text-[#141312] truncate">
                    {editingRow.clientName}
                  </h4>
                  <p className="text-[11px] text-[#5F5B54] truncate">
                    {editingRow.packageName} · {formatIdrCurrency(editingRow.totalPriceIdr)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="text-[#5F5B54] hover:text-[#141312] p-1"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                {/* Status picker */}
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#5F5B54] mb-2">
                    Status Pembayaran
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'belum_dp', label: 'Belum DP' },
                        { id: 'dp_masuk', label: 'DP Masuk' },
                        { id: 'lunas', label: 'Lunas' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setEditStatus(st.id);
                          if (st.id === 'lunas') {
                            setEditAmount(String(editingRow.totalPriceIdr));
                          } else if (st.id === 'belum_dp') {
                            setEditAmount('0');
                          } else {
                            const minDp = Math.round(editingRow.totalPriceIdr * 0.3);
                            setEditAmount(
                              String(editingRow.paidAmountIdr > 0 ? editingRow.paidAmountIdr : minDp)
                            );
                          }
                        }}
                        className={`border py-2 text-xs rounded-[2px] transition-colors ${
                          editStatus === st.id
                            ? 'border-[#8C683D] bg-[#8C683D]/16 text-[#141312]'
                            : 'border-[#141312]/14 bg-[#F8F7F4] text-[#5F5B54] hover:text-[#141312]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Method */}
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#5F5B54] mb-2">
                    Metode Pembayaran
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_METHODS.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setEditMethod(method)}
                        className={`flex items-center justify-center gap-1.5 border py-2 text-[11px] rounded-[2px] transition-colors ${
                          editMethod === method
                            ? 'border-[#141312] bg-[#141312] text-[#FFFFFF] font-medium'
                            : 'border-[#141312]/14 bg-[#F8F7F4] text-[#5F5B54] hover:text-[#141312]'
                        }`}
                      >
                        <CreditCard className="h-3 w-3" />
                        <span>{method}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount */}
                {editStatus === 'dp_masuk' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5F5B54]">
                        Nominal Masuk (IDR)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setEditAmount(String(Math.round(editingRow.totalPriceIdr * 0.3)))
                        }
                        className="font-mono text-[10px] text-[#8C683D] hover:underline"
                      >
                        Min 30% ({formatIdrCurrency(Math.round(editingRow.totalPriceIdr * 0.3))})
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={editingRow.totalPriceIdr || undefined}
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3 py-2.5 font-mono text-sm text-[#141312] rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#5F5B54] mb-1.5">
                    Catatan Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Contoh: Transfer masuk tahap 2"
                    className="w-full border border-[#141312]/16 bg-[#F8F7F4] px-3 py-2 text-xs text-[#141312] placeholder:text-[#5F5B54]/70/60 rounded-[2px] focus:border-[#8C683D] focus:outline-none"
                  />
                </div>

                {/* History Preview */}
                {editingRow.history.length > 0 && (
                  <div className="border-t border-[#141312]/10 pt-3">
                    <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5F5B54] mb-2">
                      <History className="h-3 w-3" />
                      Riwayat Pembayaran
                    </p>
                    <div className="max-h-28 overflow-y-auto dark-scroll space-y-1.5">
                      {editingRow.history.map((h, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-[11px] text-[#5F5B54]"
                        >
                          <span className="truncate">
                            {h.method} · {h.note || 'Pembayaran'}
                          </span>
                          <span className="font-mono tabular-nums text-[#141312] shrink-0 ml-2">
                            {formatIdrCurrency(h.amount_idr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="border border-[#141312]/16 px-4 py-2 text-xs text-[#5F5B54] hover:text-[#141312] rounded-[2px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={savingId === editingRow.booking.id}
                  onClick={handleSaveQuickPayment}
                  className="inline-flex items-center gap-1.5 bg-[#141312] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#8C683D] transition-colors rounded-[2px] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{savingId === editingRow.booking.id ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
