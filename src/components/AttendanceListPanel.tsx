import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { formatIndonesianDate } from '../utils/yearbook';

export interface AttendanceEntry {
  id: string;
  memberId?: string;
  displayName: string;
  timestamp?: Date | null;
  onCancel?: () => Promise<void>;
}

interface AttendanceListPanelProps {
  mode: 'polling' | 'event';
  entries: AttendanceEntry[];
  registeredMembers: Array<{ id: string; fullName: string }>;
  defaultFilter?: 'done' | 'missing' | 'all';
  onCancelError?: (message: string) => void;
}

export function AttendanceListPanel({
  mode,
  entries,
  registeredMembers,
  defaultFilter = 'done',
  onCancelError,
}: AttendanceListPanelProps) {
  const [filter, setFilter] = useState<'done' | 'missing' | 'all'>(defaultFilter);
  const [query, setQuery] = useState('');
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  const doneLabel = mode === 'polling' ? 'Sudah Memilih' : 'Sudah Konfirmasi';
  const doneShort = mode === 'polling' ? 'Sudah' : 'Hadir';
  const missingLabel = mode === 'polling' ? 'Belum Memilih' : 'Belum Konfirmasi';
  const unitLabel = mode === 'polling' ? 'mengikuti polling' : 'konfirmasi hadir';
  const emptyDoneText =
    mode === 'polling'
      ? 'Belum ada anggota yang mengikuti polling ini.'
      : 'Belum ada anggota yang mengonfirmasi kehadiran.';

  const { doneRows, missingRows, totalDenominator, percent } = useMemo(() => {
    const sortedEntries = [...entries].sort(
      (a, b) => (b.timestamp?.getTime() ?? 0) - (a.timestamp?.getTime() ?? 0)
    );
    const doneMemberIds = new Set(
      sortedEntries.map((e) => e.memberId).filter((v): v is string => Boolean(v))
    );
    const doneNamesLower = new Set(
      sortedEntries.map((e) => e.displayName.trim().toLowerCase())
    );
    const missing = registeredMembers.filter(
      (m) =>
        !doneMemberIds.has(m.id) &&
        !doneNamesLower.has(m.fullName.trim().toLowerCase())
    );
    const denom = registeredMembers.length > 0 ? registeredMembers.length : sortedEntries.length;
    const pct = denom > 0 ? Math.min(100, Math.round((sortedEntries.length / denom) * 100)) : 0;

    return {
      doneRows: sortedEntries,
      missingRows: missing,
      totalDenominator: denom,
      percent: pct,
    };
  }, [entries, registeredMembers]);

  const normalizedQuery = query.trim().toLowerCase();

  const visibleDone = normalizedQuery
    ? doneRows.filter((r) => r.displayName.toLowerCase().includes(normalizedQuery))
    : doneRows;
  const visibleMissing = normalizedQuery
    ? missingRows.filter((m) => m.fullName.toLowerCase().includes(normalizedQuery))
    : missingRows;

  const totalCount = doneRows.length + missingRows.length;
  const showSearch = totalCount >= 6;

  const handleCancel = async (entry: AttendanceEntry) => {
    if (!entry.onCancel) return;
    setCancelingId(entry.id);
    try {
      await entry.onCancel();
    } catch (err) {
      onCancelError?.(err instanceof Error ? err.message : 'Gagal membatalkan data.');
    } finally {
      setCancelingId(null);
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-white/10 bg-[#0E1018]/80 p-2 text-[11px] sm:space-y-3 sm:rounded-xl sm:p-3.5 sm:text-xs">
      {/* Summary Header + Progress Bar */}
      <div className="space-y-1 sm:space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <p className="font-medium text-white tabular-nums">
            <span className="text-[#84E7C2]">{doneRows.length}</span>
            {totalDenominator > 0 ? `/${totalDenominator}` : ''}
            <span className="hidden sm:inline"> anggota</span> {unitLabel}
          </p>
          {totalDenominator > 0 && (
            <span className="text-[10px] font-medium tabular-nums text-[#B9B6CE] sm:text-[11px]">
              {percent}%
            </span>
          )}
        </div>
        {totalDenominator > 0 && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/8 sm:h-1.5">
            <div
              className="h-full rounded-full bg-[#84E7C2] transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        )}
      </div>

      {/* Filter Tabs + Optional Search */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <div
          role="tablist"
          aria-label={mode === 'polling' ? 'Filter peserta polling' : 'Filter kehadiran acara'}
          className="inline-flex self-start items-center gap-0.5 rounded-md border border-white/10 bg-[#12141C] p-0.5 sm:rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'done'}
            onClick={() => setFilter('done')}
            className={`rounded px-2 py-0.5 text-[10px] font-medium tabular-nums transition-colors whitespace-nowrap sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
              filter === 'done'
                ? 'bg-[#84E7C2]/20 text-[#BFF6E1]'
                : 'text-[#9E9CB5] hover:text-white'
            }`}
          >
            {doneShort} ({doneRows.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'missing'}
            onClick={() => setFilter('missing')}
            className={`rounded px-2 py-0.5 text-[10px] font-medium tabular-nums transition-colors whitespace-nowrap sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
              filter === 'missing'
                ? 'bg-white/12 text-white'
                : 'text-[#9E9CB5] hover:text-white'
            }`}
          >
            Belum ({missingRows.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`rounded px-2 py-0.5 text-[10px] font-medium tabular-nums transition-colors whitespace-nowrap sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
              filter === 'all'
                ? 'bg-[#D3C9F2]/20 text-[#EFEAFC]'
                : 'text-[#9E9CB5] hover:text-white'
            }`}
          >
            Semua ({totalCount})
          </button>
        </div>

        {showSearch && (
          <div className="relative w-full sm:w-52">
            <Search
              className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#8E8BA6] sm:left-2.5 sm:h-3.5 sm:w-3.5"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama..."
              className="w-full rounded-md border border-white/12 bg-[#12141C] py-1 pl-7 pr-6 text-[10.5px] text-white placeholder:text-[#7E7B96] focus:border-[#B5A8E5] focus:outline-none sm:rounded-lg sm:py-1.5 sm:pl-8 sm:pr-7 sm:text-[11px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#8E8BA6] hover:text-white sm:right-2"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Member List */}
      <div className="max-h-48 overflow-y-auto pr-0.5 sm:max-h-60 sm:pr-1">
        {filter === 'done' && (
          visibleDone.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-[#9C99B5]">
              {normalizedQuery ? `Tidak ada nama cocok dengan "${query}".` : emptyDoneText}
            </p>
          ) : (
            <ul className="divide-y divide-white/6">
              {visibleDone.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-2 py-1.5 sm:py-2"
                >
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0CC47E]/15 text-[#84E7C2] sm:h-5 sm:w-5">
                      <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{entry.displayName}</p>
                      {entry.timestamp && (
                        <p className="text-[9.5px] tabular-nums text-[#8E8BA6] sm:text-[10.5px]">
                          {formatIndonesianDate(entry.timestamp, true)}
                        </p>
                      )}
                    </div>
                  </div>
                  {entry.onCancel && (
                    <button
                      type="button"
                      disabled={cancelingId === entry.id}
                      onClick={() => handleCancel(entry)}
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-rose-300 transition-colors hover:bg-rose-500/12 disabled:opacity-50 sm:rounded-md sm:px-2 sm:py-1 sm:text-[11px]"
                    >
                      {cancelingId === entry.id ? '...' : 'Batal'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )
        )}

        {filter === 'missing' && (
          visibleMissing.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-[#9C99B5]">
              {normalizedQuery
                ? `Tidak ada nama cocok dengan "${query}".`
                : registeredMembers.length === 0
                ? 'Belum ada daftar anggota terdaftar.'
                : 'Semua anggota sudah tercatat.'}
            </p>
          ) : (
            <ul className="divide-y divide-white/6">
              {visibleMissing.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <p className="truncate text-[#C4C2D6]">{member.fullName}</p>
                  <span className="shrink-0 text-[10.5px] text-[#8E8BA6]">Belum</span>
                </li>
              ))}
            </ul>
          )
        )}

        {filter === 'all' && (
          visibleDone.length === 0 && visibleMissing.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-[#9C99B5]">
              {normalizedQuery
                ? `Tidak ada nama cocok dengan "${query}".`
                : 'Belum ada data anggota.'}
            </p>
          ) : (
            <div className="space-y-3">
              {visibleDone.length > 0 && (
                <div>
                  <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#84E7C2]">
                    {doneLabel} ({visibleDone.length})
                  </p>
                  <ul className="divide-y divide-white/6">
                    {visibleDone.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-white">{entry.displayName}</p>
                          {entry.timestamp && (
                            <p className="text-[10.5px] tabular-nums text-[#8E8BA6]">
                              {formatIndonesianDate(entry.timestamp, true)}
                            </p>
                          )}
                        </div>
                        {entry.onCancel ? (
                          <button
                            type="button"
                            disabled={cancelingId === entry.id}
                            onClick={() => handleCancel(entry)}
                            className="shrink-0 rounded-md px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/12 disabled:opacity-50"
                          >
                            {cancelingId === entry.id ? '...' : 'Batalkan'}
                          </button>
                        ) : (
                          <span className="shrink-0 text-[10.5px] font-medium text-[#84E7C2]">
                            {doneShort}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {visibleMissing.length > 0 && (
                <div className={visibleDone.length > 0 ? 'border-t border-white/8 pt-2.5' : ''}>
                  <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#A8A6BF]">
                    {missingLabel} ({visibleMissing.length})
                  </p>
                  <ul className="divide-y divide-white/6">
                    {visibleMissing.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 py-1.5"
                      >
                        <p className="truncate text-[#C4C2D6]">{member.fullName}</p>
                        <span className="shrink-0 text-[10.5px] text-[#8E8BA6]">Belum</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}
