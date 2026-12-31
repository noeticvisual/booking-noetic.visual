import { useMemo, useState } from 'react';
import { Clock, Lock, Unlock, Plus, Trash2, Save } from 'lucide-react';
import type { BookingRecord, PublicCalendarEntry, SiteSettings } from '../types/studio';
import { formatIndonesianDate } from '../utils/dates';
import {
  FULL_DAY_SLOT_KEY,
  formatSlotLabel,
  getDateSlotSummary,
  normalizeSlotTimeKey,
  sanitizeConfiguredSlots,
} from '../utils/slotUtils';

interface AdminSlotManagerProps {
  bookings: BookingRecord[];
  settings: SiteSettings;
  todayWib: string;
  onSaveSettings: (next: Partial<SiteSettings>) => Promise<void>;
  onBlockSlot: (dateIso: string, note: string, slotTimeKey: string) => Promise<void>;
  onUnblockBooking: (bookingId: string) => Promise<void>;
}

export function AdminSlotManager({
  bookings,
  settings,
  todayWib,
  onSaveSettings,
  onBlockSlot,
  onUnblockBooking,
}: AdminSlotManagerProps) {
  const [selectedDate, setSelectedDate] = useState(todayWib);
  const [newSlotTime, setNewSlotTime] = useState('19:00');
  const [slotsDraft, setSlotsDraft] = useState<string[]>(() =>
    sanitizeConfiguredSlots(settings.default_time_slots)
  );
  const [maxCapacityDraft, setMaxCapacityDraft] = useState<number>(
    settings.max_bookings_per_date ?? Math.max(5, sanitizeConfiguredSlots(settings.default_time_slots).length)
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeEntries = useMemo<PublicCalendarEntry[]>(() => {
    return bookings
      .filter((b) => b.status === 'pending' || b.status === 'confirmed' || b.status === 'blocked')
      .map((b) => ({
        booking_date: b.booking_date,
        status: b.status === 'blocked' ? 'blocked' : b.status === 'confirmed' ? 'confirmed' : 'pending',
        session_time: b.session_time,
        slot_time_key: b.slot_time_key || normalizeSlotTimeKey(b.session_time),
      }));
  }, [bookings]);

  const dateSummary = useMemo(
    () => getDateSlotSummary(selectedDate, activeEntries, slotsDraft, maxCapacityDraft),
    [selectedDate, activeEntries, slotsDraft, maxCapacityDraft]
  );

  const dayRecords = useMemo(() => {
    return bookings.filter(
      (b) =>
        b.booking_date === selectedDate &&
        (b.status === 'pending' || b.status === 'confirmed' || b.status === 'blocked')
    );
  }, [bookings, selectedDate]);

  const busyDates = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of activeEntries) {
      map.set(entry.booking_date, (map.get(entry.booking_date) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(0, 8);
  }, [activeEntries]);

  const handleAddSlot = () => {
    const key = normalizeSlotTimeKey(newSlotTime);
    if (!/^\d{2}:\d{2}$/.test(key)) return;
    if (slotsDraft.includes(key)) return;
    const next = [...slotsDraft, key].sort((a, b) => a.localeCompare(b));
    setSlotsDraft(next);
    if (next.length > maxCapacityDraft) setMaxCapacityDraft(next.length);
  };

  const handleRemoveSlot = (key: string) => {
    if (slotsDraft.length <= 1) return;
    setSlotsDraft((prev) => prev.filter((s) => s !== key));
  };

  const handleSaveDefaults = async () => {
    setSavingConfig(true);
    setFeedback(null);
    try {
      await onSaveSettings({
        default_time_slots: slotsDraft,
        max_bookings_per_date: Math.max(slotsDraft.length, maxCapacityDraft),
      });
      setFeedback('Slot default studio berhasil disimpan.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan slot.'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleSlotBlock = async (slotKey: string) => {
    setBusySlot(slotKey);
    setFeedback(null);
    try {
      const existingBlock = dayRecords.find(
        (b) =>
          b.status === 'blocked' &&
          normalizeSlotTimeKey(b.slot_time_key || b.session_time) === slotKey
      );
      if (existingBlock) {
        await onUnblockBooking(existingBlock.id);
        setFeedback(`Slot ${formatSlotLabel(slotKey)} dibuka kembali.`);
      } else {
        await onBlockSlot(
          selectedDate,
          slotKey === FULL_DAY_SLOT_KEY
            ? 'Tanggal ditutup manual oleh admin'
            : `Slot ${formatSlotLabel(slotKey)} ditutup admin`,
          slotKey
        );
        setFeedback(`Slot ${formatSlotLabel(slotKey)} berhasil diblokir.`);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memperbarui status slot.');
    } finally {
      setBusySlot(null);
    }
  };

  const fullDayBlockRecord = dayRecords.find(
    (b) =>
      b.status === 'blocked' &&
      normalizeSlotTimeKey(b.slot_time_key || b.session_time) === FULL_DAY_SLOT_KEY
  );

  return (
    <div className="border border-[#F5F5F5]/12 bg-[#141414] rounded-[2px] p-5 space-y-5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F5F5]/10 pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A982]">
            Multi-Booking &amp; Slot Jam
          </p>
          <h3 className="mt-0.5 font-serif text-xl text-[#F5F5F5]">
            Kapasitas Harian
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#9A9893]">
          <Clock className="h-3.5 w-3.5 text-[#C9A982]" />
          <span>
            {dateSummary.isFullDayBlocked
              ? 'Tanggal Ditutup'
              : `${dateSummary.bookedCount}/${dateSummary.capacity} terisi`}
          </span>
        </div>
      </div>

      {feedback && (
        <div className="border border-[#C9A982]/35 bg-[#C9A982]/10 px-3.5 py-2 text-xs text-[#E6CFAF] rounded-[2px]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Default Slot Settings */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9A9893]">
              Slot Default Harian
            </span>
            <label className="flex items-center gap-2 text-[11px] text-[#9A9893]">
              <span>Maks/Hari</span>
              <input
                type="number"
                min={slotsDraft.length}
                max={12}
                value={maxCapacityDraft}
                onChange={(e) =>
                  setMaxCapacityDraft(
                    Math.max(slotsDraft.length, Math.min(12, Number(e.target.value) || 5))
                  )
                }
                className="w-14 border border-[#F5F5F5]/16 bg-[#0D0D0D] px-2 py-1 text-center font-mono text-xs text-[#F5F5F5] rounded-[2px]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {slotsDraft.map((slot) => (
              <span
                key={slot}
                className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/16 bg-[#0D0D0D] px-2.5 py-1.5 font-mono text-[11px] text-[#F5F5F5] rounded-[2px]"
              >
                {slot}
                {slotsDraft.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(slot)}
                    className="text-[#9A9893] hover:text-rose-300"
                    aria-label={`Hapus slot ${slot}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="time"
              value={newSlotTime}
              onChange={(e) => setNewSlotTime(e.target.value)}
              className="border border-[#F5F5F5]/16 bg-[#0D0D0D] px-3 py-2 font-mono text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddSlot}
              className="inline-flex items-center gap-1 border border-[#F5F5F5]/16 px-3 py-2 text-xs text-[#F5F5F5] hover:border-[#C9A982] rounded-[2px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </button>
            <button
              type="button"
              disabled={savingConfig}
              onClick={handleSaveDefaults}
              className="inline-flex items-center gap-1.5 bg-[#F5F5F5] px-3.5 py-2 text-xs font-medium text-[#0D0D0D] hover:bg-[#C9A982] transition-colors rounded-[2px] disabled:opacity-50 ml-auto"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingConfig ? 'Simpan...' : 'Simpan'}</span>
            </button>
          </div>

          {busyDates.length > 0 && (
            <div className="pt-2 border-t border-[#F5F5F5]/10">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893] mb-2">
                Tanggal Terisi Terdekat
              </p>
              <div className="flex flex-wrap gap-1.5">
                {busyDates.map(([date, count]) => (
                  <button
                    key={date}
                    type="button"
                    onClick={() => setSelectedDate(date)}
                    className={`border px-2 py-1 font-mono text-[10px] rounded-[2px] transition-colors ${
                      selectedDate === date
                        ? 'border-[#C9A982] bg-[#C9A982]/16 text-[#F5F5F5]'
                        : 'border-[#F5F5F5]/12 bg-[#0D0D0D] text-[#9A9893] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {date.slice(5)} · {count}/{maxCapacityDraft}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Date Slot Controls */}
        <div className="lg:col-span-7 space-y-4 border-t lg:border-t-0 lg:border-l border-[#F5F5F5]/10 pt-4 lg:pt-0 lg:pl-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="border border-[#F5F5F5]/16 bg-[#0D0D0D] px-3 py-1.5 font-mono text-xs text-[#F5F5F5] rounded-[2px] focus:border-[#C9A982] focus:outline-none"
              />
              <span className="text-xs text-[#9A9893] hidden sm:inline">
                {formatIndonesianDate(selectedDate, true)}
              </span>
            </div>

            <button
              type="button"
              disabled={busySlot === FULL_DAY_SLOT_KEY}
              onClick={() => handleToggleSlotBlock(FULL_DAY_SLOT_KEY)}
              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] rounded-[2px] transition-colors ${
                fullDayBlockRecord
                  ? 'border-[#C9A982]/50 bg-[#C9A982]/16 text-[#E6CFAF]'
                  : 'border-[#F5F5F5]/16 text-[#9A9893] hover:text-[#F5F5F5] hover:border-[#F5F5F5]/30'
              }`}
            >
              {fullDayBlockRecord ? (
                <>
                  <Unlock className="h-3 w-3" />
                  <span>Buka Tanggal</span>
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" />
                  <span>Tutup Seharian</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {dateSummary.slots.map((slot) => {
              const record = dayRecords.find(
                (b) => normalizeSlotTimeKey(b.slot_time_key || b.session_time) === slot.slotKey
              );
              const isClientBooked =
                record && (record.status === 'pending' || record.status === 'confirmed');
              const isBlocked =
                dateSummary.isFullDayBlocked || slot.status === 'blocked';
              return (
                <button
                  key={slot.slotKey}
                  type="button"
                  disabled={
                    Boolean(isClientBooked) ||
                    (dateSummary.isFullDayBlocked && !fullDayBlockRecord) ||
                    busySlot === slot.slotKey
                  }
                  onClick={() => handleToggleSlotBlock(slot.slotKey)}
                  className={`flex flex-col items-start border p-2.5 text-left rounded-[2px] transition-colors ${
                    isClientBooked
                      ? 'border-[#C9A982]/40 bg-[#C9A982]/12 text-[#E6CFAF] cursor-default'
                      : isBlocked
                        ? 'border-rose-400/35 bg-rose-500/10 text-rose-200 hover:border-rose-300/60'
                        : 'border-[#F5F5F5]/12 bg-[#0D0D0D] text-[#F5F5F5] hover:border-[#C9A982]'
                  }`}
                >
                  <span className="font-mono text-xs">{slot.slotKey}</span>
                  <span className="mt-1 text-[10px] truncate w-full opacity-80">
                    {isClientBooked
                      ? record.client_name
                      : isBlocked
                        ? 'Diblokir'
                        : 'Tersedia'}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#9A9893]">
            Klik slot kosong untuk blokir jam tertentu, klik slot diblokir untuk membuka kembali.
          </p>
        </div>
      </div>
    </div>
  );
}
