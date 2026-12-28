import { memo, useMemo, useState } from 'react';
import { CalendarPlus, Check, ChevronDown, MapPin, Users } from 'lucide-react';
import type { EventItem, Member, RsvpRecord, SiteCopySettings } from '../types';
import { buildGoogleCalendarUrl, formatShortDateParts, splitEventsByTime } from '../utils/yearbook';
import { cancelRsvpByAdmin, confirmMemberEventRsvp, toggleEventRsvp } from '../lib/firestoreApi';
import { formatReadableError } from '../lib/firebase';
import { SmartImage } from './SmartImage';
import { AttendanceListPanel } from './AttendanceListPanel';

interface AcaraSectionProps {
  events: EventItem[];
  copy?: SiteCopySettings;
  rsvpEventIds: string[];
  onRsvpChange: (eventId: string, joined: boolean) => void;
  isSignedIn: boolean;
  userUid?: string;
  userDisplayName?: string;
  memberId?: string;
  memberFullName?: string;
  isBlocked?: boolean;
  blockedReason?: string;
  isFromSeed: boolean;
  onRequireLogin: () => void;
  isAdmin?: boolean;
  members?: Member[];
  adminRsvps?: RsvpRecord[];
  adminEmail?: string;
  adminUid?: string;
  onAdminAttendanceChanged?: () => Promise<void>;
}

export const AcaraSection = memo(function AcaraSection({
  events,
  copy,
  rsvpEventIds,
  onRsvpChange,
  isSignedIn,
  userUid,
  userDisplayName,
  memberId,
  memberFullName,
  isBlocked,
  blockedReason,
  isFromSeed,
  onRequireLogin,
  isAdmin = false,
  members = [],
  adminRsvps = [],
  adminEmail = '',
  adminUid = '',
  onAdminAttendanceChanged,
}: AcaraSectionProps) {
  const [tab, setTab] = useState<'upcoming' | 'completed'>('upcoming');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openAttendanceId, setOpenAttendanceId] = useState<string | null>(null);

  const resolveRsvpName = (r: RsvpRecord) => {
    if (r.memberId) {
      const m = members.find((item) => item.id === r.memberId);
      if (m) return m.fullName;
    }
    return r.displayName;
  };

  const { upcoming, completed } = useMemo(() => splitEventsByTime(events), [events]);
  const list = tab === 'upcoming' ? upcoming : completed;

  const handleRsvp = async (ev: EventItem) => {
    setErrorMsg(null);
    const hasMemberIdentity = Boolean(memberId && memberFullName);
    if ((!isSignedIn || !userUid) && !hasMemberIdentity) {
      onRequireLogin();
      return;
    }
    if (isFromSeed) {
      setErrorMsg('Agenda masih berupa data awal. Admin perlu memuat data ke Firestore terlebih dahulu.');
      return;
    }
    if (isBlocked) {
      setErrorMsg('Akun Anda sedang dibatasi oleh admin dan tidak dapat melakukan RSVP.');
      return;
    }
    const joined = rsvpEventIds.includes(ev.id);
    if (!isSignedIn && joined) {
      return;
    }
    setBusyId(ev.id);
    try {
      if (isSignedIn && userUid) {
        const next = await toggleEventRsvp(ev.id, userUid, userDisplayName || 'Anggota', joined);
        onRsvpChange(ev.id, next);
      } else if (memberId && memberFullName) {
        await confirmMemberEventRsvp(ev.id, memberId, memberFullName);
        onRsvpChange(ev.id, true);
      }
    } catch (error) {
      setErrorMsg(formatReadableError(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section id="acara" className="relative z-10 py-8 sm:py-28">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-end md:justify-between md:gap-6">
          <div>
            <p className="text-[11px] font-medium tracking-[0.12em] text-[#B5A8E5] sm:text-xs">
              {copy?.acaraKicker || 'Agenda Angkatan'}
            </p>
            <h2 className="mt-0.5 font-serif-italic text-2xl font-medium tracking-tight text-white sm:mt-2 sm:text-5xl">
              {copy?.acaraTitle || 'Jadwal Acara'}
            </h2>
            <p className="mt-1 hidden max-w-xl text-base leading-relaxed text-[#C4C2D6] sm:mt-3 sm:block">
              {copy?.acaraSubtitle || 'Konfirmasi kehadiran atau simpan ke Google Calendar.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter jadwal acara"
            className="inline-flex self-start items-center gap-0.5 rounded-lg border border-white/10 bg-[#12141C]/65 p-0.5 sm:gap-1 sm:p-1 md:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'upcoming'}
              onClick={() => setTab('upcoming')}
              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-4 sm:py-1.5 ${
                tab === 'upcoming'
                  ? 'bg-[#D3C9F2] text-[#12141C]'
                  : 'text-[#C4C2D6] hover:text-white'
              }`}
            >
              {copy?.acaraUpcomingLabel || 'Akan Datang'} ({upcoming.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'completed'}
              onClick={() => setTab('completed')}
              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-4 sm:py-1.5 ${
                tab === 'completed'
                  ? 'bg-[#D3C9F2] text-[#12141C]'
                  : 'text-[#C4C2D6] hover:text-white'
              }`}
            >
              {copy?.acaraCompletedLabel || 'Selesai'} ({completed.length})
            </button>
          </div>
        </div>

        {isBlocked && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-rose-400/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 sm:mt-6 sm:px-4 sm:py-3"
          >
            Akun Anda sedang dibatasi oleh admin sehingga RSVP dinonaktifkan.
            {blockedReason ? ` Alasan: ${blockedReason}` : ''}
          </p>
        )}

        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-rose-400/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 sm:mt-6 sm:px-4 sm:py-3"
          >
            {errorMsg}
          </p>
        )}

        {list.length === 0 ? (
          <div key={`${tab}-empty`} className="animate-tab-fade panel-surface mt-5 rounded-xl px-6 py-8 text-center sm:mt-8 sm:py-12">
            <p className="text-xs text-[#C4C2D6] sm:text-sm">
              {tab === 'upcoming'
                ? 'Belum ada agenda mendatang yang dijadwalkan.'
                : 'Belum ada riwayat acara selesai.'}
            </p>
          </div>
        ) : (
          <div key={tab} className="animate-tab-fade mt-3.5 space-y-2 sm:mt-8 sm:space-y-4">
            {list.map((ev) => {
              const dateParts = formatShortDateParts(ev.startAt);
              const joined = rsvpEventIds.includes(ev.id);
              const isPast = tab === 'completed';

              return (
                <article
                  key={ev.id}
                  className="panel-surface flex flex-row overflow-hidden rounded-xl transition-colors hover:border-white/22 sm:rounded-2xl"
                >
                  {/* Date & optional cover thumbnail */}
                  <div className="relative flex w-[68px] shrink-0 flex-col items-center justify-center border-r border-white/10 px-1.5 py-2.5 text-center sm:w-[78px] sm:p-2.5 md:w-56 md:p-6">
                    {ev.imageUrl && (
                      <div className="hidden md:block absolute inset-0 opacity-20">
                        <SmartImage
                          src={ev.imageUrl}
                          alt=""
                          className="h-full w-full"
                          imgClassName="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="relative z-10 text-center">
                      <p className="font-serif-display text-2xl font-medium tabular-nums leading-none text-white sm:text-4xl md:text-5xl">
                        {dateParts.day}
                      </p>
                      <p className="mt-1 text-[10.5px] font-medium tracking-[0.04em] text-[#D3C9F2] md:text-xs md:tracking-[0.12em]">
                        {dateParts.month}{' '}
                        <span className="hidden md:inline">{new Date(ev.startAt).getFullYear()}</span>
                      </p>
                      <p className="mt-0.5 text-[10px] tabular-nums text-[#B9B6CE] md:mt-1 md:text-xs">
                        {dateParts.time}
                      </p>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 px-2.5 py-2 sm:gap-2.5 sm:p-3 md:gap-5 md:p-6">
                    <div>
                      <h3 className="font-serif-display text-[15px] font-medium leading-tight text-white sm:text-xl md:text-[1.7rem]">
                        {ev.title}
                      </h3>
                      {ev.description && (
                        <p className="mt-0.5 hidden max-w-2xl text-sm leading-relaxed text-[#C8C6DA] sm:mt-1 sm:line-clamp-2 sm:block sm:text-[11px] sm:leading-snug md:mt-2 md:line-clamp-none md:text-sm md:leading-relaxed">
                          {ev.description}
                        </p>
                      )}
                      {ev.location && (
                        <p className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[11px] text-[#B9B6CE] md:mt-3 md:gap-1.5 md:text-xs">
                          <MapPin className="h-3 w-3 shrink-0 text-[#7EA7E8] md:h-3.5 md:w-3.5" aria-hidden="true" />
                          <span className="truncate">{ev.location}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-1.5 sm:gap-2 sm:border-white/10 sm:pt-2.5 md:gap-3 md:pt-4">
                      {!isPast && (
                        <button
                          type="button"
                          onClick={() => handleRsvp(ev)}
                          disabled={busyId === ev.id || Boolean(isBlocked) || (!isSignedIn && joined)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 md:gap-2 md:px-4 md:py-2 md:text-xs ${
                            joined
                              ? 'border border-[#0CC47E]/45 bg-[#0CC47E]/16 text-[#BFF6E1] hover:bg-[#0CC47E]/24'
                              : 'bg-[#D3C9F2] text-[#12141C] hover:opacity-90'
                          } disabled:cursor-default disabled:opacity-75`}
                        >
                          {joined && <Check className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />}
                          {busyId === ev.id
                            ? 'Simpan...'
                            : joined
                            ? 'Hadir'
                            : 'Hadir?'}
                        </button>
                      )}

                      <a
                        href={buildGoogleCalendarUrl(ev)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/6 px-2.5 py-1.5 text-[11px] font-medium text-[#EFEAFC] transition-colors hover:bg-white/12 whitespace-nowrap shrink-0 md:gap-2 md:px-4 md:py-2 md:text-xs"
                      >
                        <CalendarPlus className="h-3 w-3 text-[#D3C9F2] md:h-3.5 md:w-3.5" aria-hidden="true" />
                        <span className="sm:hidden">Kalender</span>
                        <span className="hidden sm:inline">Tambahkan ke Google Calendar</span>
                      </a>

                      {isAdmin && (() => {
                        const evCount = adminRsvps.filter((r) => r.eventId === ev.id).length;
                        const isAttOpen = openAttendanceId === ev.id;
                        return (
                          <button
                            type="button"
                            onClick={() => setOpenAttendanceId(isAttOpen ? null : ev.id)}
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 md:px-3.5 md:py-2 md:text-xs ${
                              isAttOpen
                                ? 'border-[#84E7C2]/45 bg-[#0CC47E]/14 text-[#BFF6E1]'
                                : 'border-white/15 bg-white/[0.04] text-[#D8D6E6] hover:bg-white/10'
                            }`}
                          >
                            <Users className="h-2.5 w-2.5 text-[#84E7C2] sm:h-3 sm:w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                            <span className="tabular-nums">
                              {evCount}
                              {members.length > 0 ? `/${members.length}` : ''}
                              <span className="hidden sm:inline"> hadir</span>
                            </span>
                            <ChevronDown
                              className={`h-2.5 w-2.5 transition-transform sm:h-3 sm:w-3 md:h-3.5 md:w-3.5 ${
                                isAttOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })()}
                    </div>

                    {isAdmin && openAttendanceId === ev.id && (
                      <div className="pt-1">
                        <AttendanceListPanel
                          mode="event"
                          registeredMembers={members}
                          entries={adminRsvps
                            .filter((r) => r.eventId === ev.id)
                            .map((r) => ({
                              id: r.id,
                              memberId: r.memberId,
                              displayName: resolveRsvpName(r),
                              timestamp: r.createdAt,
                              onCancel:
                                adminEmail && adminUid
                                  ? async () => {
                                      await cancelRsvpByAdmin(r, adminEmail, adminUid);
                                      if (r.userId === userUid || (memberId && r.memberId === memberId)) {
                                        onRsvpChange(ev.id, false);
                                      }
                                      await onAdminAttendanceChanged?.();
                                    }
                                  : undefined,
                            }))}
                          onCancelError={(msg) => setErrorMsg(msg)}
                        />
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
});
