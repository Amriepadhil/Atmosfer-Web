import { memo, useEffect, useRef, useState } from 'react';
import { BarChart3, Check, ChevronDown, Clock, Lock, PieChart, UserCheck, Users } from 'lucide-react';
import type { Election, Member, SiteCopySettings, VoteReceipt } from '../types';
import {
  formatCountdown,
  formatIndonesianDate,
  getElectionPhase,
  tallyVotes,
} from '../utils/yearbook';
import { cancelVoteByAdmin, castSealedVote } from '../lib/firestoreApi';
import { formatReadableError } from '../lib/firebase';
import { SmartImage } from './SmartImage';
import { AttendanceListPanel } from './AttendanceListPanel';

interface VotingSectionProps {
  elections: Election[];
  copy?: SiteCopySettings;
  userVotes: Record<string, string>;
  announcedTallies: Record<string, string[]>;
  isSignedIn: boolean;
  userUid?: string;
  userDisplayName?: string;
  memberId?: string;
  memberFullName?: string;
  isBlocked?: boolean;
  blockedReason?: string;
  isFromSeed: boolean;
  onVoteCast: (electionId: string, optionId: string) => void;
  onRequireLogin: () => void;
  onOpenProfile: () => void;
  isAdmin?: boolean;
  members?: Member[];
  adminReceipts?: VoteReceipt[];
  adminEmail?: string;
  adminUid?: string;
  onAdminAttendanceChanged?: () => Promise<void>;
}

function SealedCountdown({ announceAt }: { announceAt: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [label, setLabel] = useState(() => formatCountdown(announceAt, Date.now()).label);

  useEffect(() => {
    let timerId: number | null = null;
    let inView = true;

    const update = () => {
      const next = formatCountdown(announceAt, Date.now());
      setLabel(next.label);
      if (next.done && timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };
    const start = () => {
      if (timerId !== null || document.hidden || !inView) return;
      update();
      timerId = window.setInterval(update, 1000);
    };
    const stop = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    let io: IntersectionObserver | null = null;
    const node = containerRef.current;
    if (node && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        ([entry]) => {
          inView = Boolean(entry?.isIntersecting);
          if (inView) start();
          else stop();
        },
        { threshold: 0.01 }
      );
      io.observe(node);
    }

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [announceAt]);

  return (
    <div
      ref={containerRef}
      className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[#E5DFFA] whitespace-nowrap"
    >
      <Clock className="h-3.5 w-3.5 text-[#7EA7E8]" aria-hidden="true" />
      {label}
    </div>
  );
}

const DIAGRAM_COLORS = [
  '#B5A8E5', // lavender
  '#84E7C2', // emerald mint
  '#7EA7E8', // sky blue
  '#E0A862', // warm amber
  '#E88B9D', // soft rose
  '#8A7CE0', // deep violet
  '#56C2D6', // aqua
  '#B7D5F6', // ice blue
];

interface ElectionResultRow {
  option: Election['options'][number];
  count: number;
  percent: number;
}

function ElectionResultDiagram({
  results,
  totalVotes,
  maxVotes,
}: {
  results: ElectionResultRow[];
  totalVotes: number;
  maxVotes: number;
}) {
  const [chartType, setChartType] = useState<'donut' | 'bar'>('donut');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = results.map((row, idx) => {
    const fraction = totalVotes > 0 ? row.count / totalVotes : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...row,
      idx,
      color: DIAGRAM_COLORS[idx % DIAGRAM_COLORS.length],
      fraction,
      dashLength,
      dashOffset,
      isWinner: totalVotes > 0 && row.count === maxVotes,
    };
  });

  const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;
  const positiveCount = segments.filter((s) => s.count > 0).length;
  const barMax = maxVotes > 0 ? maxVotes : 1;

  return (
    <div className="mt-3 border-t border-white/8 pt-3 sm:mt-6 sm:rounded-xl sm:border sm:border-white/10 sm:bg-[#0F1118]/70 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tabular-nums text-[#C4C2D6] sm:hidden">
            {totalVotes} suara
          </p>
          <p className="hidden text-xs font-medium text-[#EFEAFC] sm:block">Diagram Hasil Final</p>
          <p className="mt-0.5 hidden text-[11px] tabular-nums text-[#9E9CB5] sm:block">
            Total {totalVotes} suara tercatat
          </p>
        </div>

        <div
          className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-[#12141C] p-0.5"
          role="group"
          aria-label="Jenis diagram hasil voting"
        >
          <button
            type="button"
            onClick={() => setChartType('donut')}
            aria-pressed={chartType === 'donut'}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 ${
              chartType === 'donut'
                ? 'bg-[#D3C9F2] text-[#12141C]'
                : 'text-[#A8A6BF] hover:text-white'
            }`}
          >
            <PieChart className="h-3 w-3" aria-hidden="true" />
            Donut
          </button>
          <button
            type="button"
            onClick={() => setChartType('bar')}
            aria-pressed={chartType === 'bar'}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 ${
              chartType === 'bar'
                ? 'bg-[#D3C9F2] text-[#12141C]'
                : 'text-[#A8A6BF] hover:text-white'
            }`}
          >
            <BarChart3 className="h-3 w-3" aria-hidden="true" />
            Batang
          </button>
        </div>
      </div>

      {chartType === 'donut' ? (
        <div className="mt-2.5 flex flex-row items-center gap-2.5 sm:mt-5 sm:gap-6">
          {/* Interactive SVG Donut Diagram */}
          <div className="relative h-20 w-20 shrink-0 sm:h-40 sm:w-40">
            <svg
              viewBox="0 0 148 148"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={`Diagram lingkaran hasil voting dengan total ${totalVotes} suara`}
            >
              {/* Track ring */}
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="20"
              />
              {totalVotes > 0 &&
                segments.map((seg) => {
                  if (seg.count <= 0) return null;
                  const isActive = hoveredIdx === seg.idx;
                  const isDimmed = hoveredIdx !== null && !isActive;
                  return (
                    <circle
                      key={seg.option.id}
                      cx="74"
                      cy="74"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? 24 : 20}
                      strokeDasharray={`${Math.max(0, seg.dashLength - (positiveCount > 1 ? 1.5 : 0))} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.35 : 1}
                      className="cursor-pointer transition-[opacity,stroke-width] duration-200"
                      onMouseEnter={() => setHoveredIdx(seg.idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <title>{`${seg.option.label}: ${seg.count} suara (${seg.percent}%)`}</title>
                    </circle>
                  );
                })}
            </svg>

            {/* Center readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
              {activeSeg ? (
                <>
                  <span
                    className="text-lg font-bold leading-none tabular-nums sm:text-2xl"
                    style={{ color: activeSeg.color }}
                  >
                    {activeSeg.percent}%
                  </span>
                  <span className="mt-0.5 line-clamp-1 max-w-[68px] text-[10px] text-[#C8C6DA] sm:mt-1 sm:max-w-[82px]">
                    {activeSeg.option.label}
                  </span>
                  <span className="text-[10px] tabular-nums text-[#8E8BA6]">
                    {activeSeg.count} suara
                  </span>
                </>
              ) : (
                <>
                  <span className="text-lg font-bold leading-none tabular-nums text-white sm:text-2xl">
                    {totalVotes}
                  </span>
                  <span className="mt-0.5 text-[10px] tracking-wide text-[#9E9CB5] sm:mt-1">
                    {totalVotes === 0 ? 'belum ada' : 'total suara'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Interactive Legend */}
          <ul className="w-full min-w-0 flex-1 space-y-1 sm:space-y-2">
            {segments.map((seg) => {
              const isActive = hoveredIdx === seg.idx;
              return (
                <li key={seg.option.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredIdx(seg.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(seg.idx)}
                    onBlur={() => setHoveredIdx(null)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1 text-left transition-colors sm:gap-3 sm:px-3 sm:py-2 ${
                      isActive
                        ? 'border-white/20 bg-white/[0.06]'
                        : 'border-transparent hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      <span
                        className={`truncate text-xs ${
                          seg.isWinner ? 'font-semibold text-white' : 'text-[#D8D6E6]'
                        }`}
                      >
                        {seg.option.label}
                      </span>
                      {seg.isWinner && (
                        <span className="hidden shrink-0 text-[10px] font-medium text-[#84E7C2] sm:inline">
                          Unggul
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-[#C4C2D6]">
                      <span className="sm:hidden">{seg.percent}%</span>
                      <span className="hidden sm:inline">
                        {seg.count}{' '}
                        <span className="text-[#8E8BA6]">({seg.percent}%)</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        /* Vertical Column Bar Diagram */
        <div className="mt-3.5 sm:mt-5">
          <div className="flex h-32 items-end justify-around gap-2.5 border-b border-white/12 px-1 pb-1 sm:h-44 sm:gap-3 sm:px-2">
            {segments.map((seg) => {
              const heightPct = totalVotes > 0 ? Math.max(seg.count > 0 ? 8 : 2, Math.round((seg.count / barMax) * 100)) : 3;
              const isActive = hoveredIdx === seg.idx;
              return (
                <div
                  key={seg.option.id}
                  onMouseEnter={() => setHoveredIdx(seg.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span
                    className={`text-[11px] font-semibold tabular-nums transition-opacity ${
                      isActive || seg.isWinner ? 'text-white' : 'text-[#C4C2D6]'
                    }`}
                  >
                    {seg.percent}%
                  </span>
                  <div
                    className="w-full max-w-[54px] rounded-t-lg transition-[height,opacity] duration-300"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: seg.color,
                      opacity: hoveredIdx !== null && !isActive ? 0.35 : seg.count > 0 ? 0.92 : 0.25,
                    }}
                    title={`${seg.option.label}: ${seg.count} suara (${seg.percent}%)`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2.5 grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${Math.max(1, segments.length)}, minmax(0, 1fr))` }}>
            {segments.map((seg) => (
              <div key={seg.option.id} className="min-w-0 px-0.5">
                <p
                  className={`truncate text-[11px] ${
                    seg.isWinner ? 'font-semibold text-white' : 'text-[#C8C6DA]'
                  }`}
                  title={seg.option.label}
                >
                  {seg.option.label}
                </p>
                <p className="text-[10px] tabular-nums text-[#8E8BA6]">{seg.count} suara</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const VotingSection = memo(function VotingSection({
  elections,
  copy,
  userVotes,
  announcedTallies,
  isSignedIn,
  userUid,
  userDisplayName,
  memberId,
  memberFullName,
  isBlocked,
  blockedReason,
  isFromSeed,
  onVoteCast,
  onRequireLogin,
  onOpenProfile,
  isAdmin = false,
  members = [],
  adminReceipts = [],
  adminEmail = '',
  adminUid = '',
  onAdminAttendanceChanged,
}: VotingSectionProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedChoices, setSelectedChoices] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { type: 'ok' | 'err'; text: string }>>({});
  const [openParticipantsId, setOpenParticipantsId] = useState<string | null>(null);
  const canCastIdentity = Boolean((isSignedIn && userUid) || (memberId && memberFullName));

  const resolveVoterName = (rec: VoteReceipt) => {
    if (rec.memberId) {
      const m = members.find((item) => item.id === rec.memberId);
      if (m) return m.fullName;
    }
    return rec.voterDisplayName;
  };

  // Re-evaluate election phase only when a schedule boundary is reached (instead of every second)
  useEffect(() => {
    const now = Date.now();
    const upcomingBoundaries = elections
      .flatMap((e) => [
        new Date(e.startAt).getTime(),
        new Date(e.endAt).getTime(),
        new Date(e.announceAt).getTime(),
      ])
      .filter((ts) => Number.isFinite(ts) && ts > now)
      .sort((a, b) => a - b);
    if (upcomingBoundaries.length === 0) return;
    const delay = Math.min(upcomingBoundaries[0] - now + 250, 2_147_483_000);
    const timeoutId = window.setTimeout(() => setNowMs(Date.now()), Math.max(500, delay));
    return () => window.clearTimeout(timeoutId);
  }, [elections, nowMs]);

  const handleSubmitVote = async (election: Election) => {
    const choiceId = selectedChoices[election.id];
    const hasMemberIdentity = Boolean(memberId && memberFullName);
    if ((!isSignedIn || !userUid) && !hasMemberIdentity) {
      onRequireLogin();
      return;
    }
    if (isFromSeed) {
      setFeedback((prev) => ({
        ...prev,
        [election.id]: {
          type: 'err',
          text: 'Sesi voting masih berupa data awal. Admin perlu memuat data ke Firestore terlebih dahulu.',
        },
      }));
      return;
    }
    if (isBlocked) {
      setFeedback((prev) => ({
        ...prev,
        [election.id]: {
          type: 'err',
          text: 'Akun Anda sedang dibatasi oleh admin dan tidak dapat memberikan suara.',
        },
      }));
      return;
    }
    if (!choiceId) {
      setFeedback((prev) => ({
        ...prev,
        [election.id]: { type: 'err', text: 'Pilih salah satu opsi terlebih dahulu.' },
      }));
      return;
    }
    setSubmittingId(election.id);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[election.id];
      return next;
    });
    try {
      const useMember = !isSignedIn && hasMemberIdentity;
      await castSealedVote({
        election,
        uid: userUid || '',
        memberId: useMember ? memberId : undefined,
        voterDisplayName: useMember ? (memberFullName || '') : (userDisplayName || 'Anggota'),
        optionId: choiceId,
      });
      onVoteCast(election.id, choiceId);
      setFeedback((prev) => ({
        ...prev,
        [election.id]: {
          type: 'ok',
          text: 'Suara tersimpan secara tertutup.',
        },
      }));
    } catch (error) {
      setFeedback((prev) => ({
        ...prev,
        [election.id]: { type: 'err', text: formatReadableError(error) },
      }));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <section id="voting" className="relative z-10 py-8 sm:py-28">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        <div className="flex flex-row items-end justify-between gap-2 sm:gap-5">
          <div className="min-w-0">
            <p className="text-[11px] font-medium tracking-[0.12em] text-[#7EA7E8] sm:text-xs">
              {copy?.votingKicker || 'Partisipasi Tertutup'}
            </p>
            <h2 className="mt-0.5 font-serif-italic text-2xl font-medium tracking-tight text-white sm:mt-2 sm:text-5xl">
              {copy?.votingTitle || 'Voting & Polling'}
            </h2>
            <p className="mt-3 hidden max-w-xl text-base leading-relaxed text-[#C4C2D6] sm:block">
              {copy?.votingSubtitle || 'Satu anggota, satu suara. Hasil dibuka saat pengumuman.'}
            </p>
          </div>

          {isSignedIn && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/12 bg-[#12141C]/75 px-2 py-1 text-[10.5px] font-medium text-[#E5DFFA] transition-colors hover:bg-white/10 sm:min-h-[36px] sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
            >
              <UserCheck className="h-3 w-3 text-[#D3C9F2] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="sm:hidden">Profil</span>
              <span className="hidden sm:inline">{userDisplayName || 'Profil Saya'}</span>
            </button>
          )}
        </div>

        {isBlocked && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-[11px] text-rose-200 sm:mt-4 sm:px-4 sm:py-3 sm:text-xs"
          >
            Akun dibatasi oleh admin.{blockedReason ? ` ${blockedReason}` : ''}
          </p>
        )}

        {/* Election Cards */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:mt-8 sm:gap-6 lg:grid-cols-2">
          {elections.map((election) => {
            const phase = getElectionPhase(election, nowMs);
            const userChoice = userVotes[election.id];
            const isAnnounced = phase === 'announced';
            const results = isAnnounced
              ? tallyVotes(
                  election.options,
                  announcedTallies[election.id] || [],
                  isFromSeed ? election.demoVotes : undefined
                )
              : [];
            const totalVotes = results.reduce((sum, r) => sum + r.count, 0);
            const maxVotes = results.reduce((m, r) => (r.count > m ? r.count : m), 0);
            const cardFeedback = feedback[election.id];

            const statusLabel =
              phase === 'open'
                ? 'Berlangsung'
                : phase === 'upcoming'
                ? 'Belum Dibuka'
                : phase === 'closed_waiting'
                ? 'Menunggu Hasil'
                : 'Selesai';

            return (
              <article
                key={election.id}
                className="panel-surface flex flex-col rounded-xl p-3 sm:rounded-2xl sm:p-7"
              >
                {/* Unboxed metadata row */}
                <p className="text-[11px] text-[#B9B6CE] sm:text-xs">
                  <span className="text-[#D3C9F2]">{election.category}</span>
                  <span className="mx-1 text-white/30 sm:mx-2">·</span>
                  <span className={phase === 'open' ? 'text-[#84E7C2]' : 'text-[#C4C2D6]'}>
                    {statusLabel}
                  </span>
                </p>

                <h3 className="mt-0.5 font-serif-display text-[17px] font-medium leading-snug text-white [text-wrap:balance] sm:mt-2 sm:text-3xl">
                  {election.title}
                </h3>
                {election.description && (
                  <p className="mt-2 hidden text-sm leading-relaxed text-[#C4C2D6] sm:block">
                    {election.description}
                  </p>
                )}

                {/* Schedule summary (desktop only to keep mobile crisp) */}
                <p className="mt-4 hidden text-xs leading-snug tabular-nums text-[#A8A6BF] sm:block">
                  Tutup: {formatIndonesianDate(election.endAt, true)}
                  <span className="mx-2 text-white/25">·</span>
                  Pengumuman: {formatIndonesianDate(election.announceAt, true)}
                </p>

                {/* Before announceAt: Clean minimal countdown strip */}
                {!isAnnounced && (
                  <div className="mt-2 flex items-center justify-between gap-2 border-y border-white/8 py-1.5 sm:mt-5 sm:gap-4 sm:rounded-xl sm:border sm:border-white/10 sm:bg-[#0F1118]/80 sm:px-4 sm:py-3.5">
                    <div className="flex min-w-0 items-center gap-1 text-[10.5px] text-[#B9B6CE] sm:gap-2.5 sm:text-xs sm:text-[#D0CEE0]">
                      <Lock className="h-3 w-3 shrink-0 text-[#B5A8E5] sm:h-4 sm:w-4" aria-hidden="true" />
                      <span className="truncate sm:hidden">Tertutup</span>
                      <span className="hidden sm:inline">
                        {copy?.votingClosedBanner || 'Hasil ditutup hingga pengumuman'}
                      </span>
                    </div>
                    <SealedCountdown announceAt={election.announceAt} />
                  </div>
                )}

                {/* Voting Options or Announced Result Diagram */}
                {isAnnounced ? (
                  <ElectionResultDiagram
                    results={results}
                    totalVotes={totalVotes}
                    maxVotes={maxVotes}
                  />
                ) : (
                  <div className="mt-2 space-y-1 sm:mt-6 sm:space-y-2.5">
                    {election.options.map((opt) => {
                      const chosen = userChoice
                        ? userChoice === opt.id
                        : selectedChoices[election.id] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(isBlocked) || Boolean(userChoice) || phase !== 'open'}
                          onClick={() => {
                            if (isBlocked || userChoice || phase !== 'open') return;
                            setSelectedChoices((prev) => ({ ...prev, [election.id]: opt.id }));
                          }}
                          className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors sm:min-h-[46px] sm:gap-3.5 sm:rounded-xl sm:p-3.5 ${
                            chosen
                              ? 'border-[#B5A8E5]/60 bg-[#D3C9F2]/14'
                              : 'border-white/6 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06] sm:border-white/12'
                          } disabled:cursor-default disabled:hover:bg-white/[0.03]`}
                        >
                          {opt.imageUrl && (
                            <SmartImage
                              src={opt.imageUrl}
                              alt={opt.label}
                              className="h-6 w-6 shrink-0 rounded-md border border-white/10 sm:h-12 sm:w-12 sm:rounded-lg"
                              imgClassName="h-full w-full object-cover"
                              variant="portrait"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-white sm:text-sm">{opt.label}</p>
                            {opt.description && (
                              <p className="mt-0.5 hidden text-xs text-[#B9B6CE] sm:block">{opt.description}</p>
                            )}
                          </div>
                          <div
                            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border sm:h-5 sm:w-5 ${
                              chosen
                                ? 'border-[#D3C9F2] bg-[#D3C9F2] text-[#12141C]'
                                : 'border-white/25'
                            }`}
                          >
                            {chosen && <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {cardFeedback && (
                  <p
                    role="status"
                    className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[10.5px] sm:mt-4 sm:px-3.5 sm:py-2.5 sm:text-xs ${
                      cardFeedback.type === 'ok'
                        ? 'border-[#0CC47E]/35 bg-[#0CC47E]/12 text-[#BFF6E1]'
                        : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                    }`}
                  >
                    {cardFeedback.text}
                  </p>
                )}

                {/* Vote Action Footer */}
                {!isAnnounced && (
                  <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 sm:mt-5 sm:border-t sm:border-white/10 sm:pt-4">
                    {userChoice ? (
                      <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#84E7C2] sm:gap-1.5 sm:text-xs">
                        <Check className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                        <span className="sm:hidden">Sudah memilih</span>
                        <span className="hidden sm:inline">Anda sudah menggunakan hak suara.</span>
                      </p>
                    ) : phase === 'open' ? (
                      <>
                        <p className="text-[10.5px] text-[#9E9CB5] sm:text-xs sm:text-[#A8A6BF]">
                          {canCastIdentity ? 'Pilihan rahasia' : 'Perlu masuk'}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSubmitVote(election)}
                          disabled={submittingId === election.id || Boolean(isBlocked)}
                          className="min-h-[34px] whitespace-nowrap rounded-lg bg-[#D3C9F2] px-3.5 py-1.5 text-[11px] font-semibold text-[#12141C] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[38px] sm:px-5 sm:py-2 sm:text-xs"
                        >
                          {submittingId === election.id
                            ? 'Mengirim...'
                            : canCastIdentity
                            ? 'Kirim Suara'
                            : 'Masuk'}
                        </button>
                      </>
                    ) : (
                      <p className="text-[10.5px] tabular-nums text-[#9E9CB5] sm:text-xs sm:text-[#A8A6BF]">
                        {phase === 'upcoming'
                          ? `Dibuka ${formatIndonesianDate(election.startAt, true)}`
                          : 'Voting ditutup'}
                      </p>
                    )}
                  </div>
                )}

                {/* Admin-only polling participants list (secret ballot preserved) */}
                {isAdmin && (() => {
                  const elReceipts = adminReceipts.filter((r) => r.electionId === election.id);
                  const isOpen = openParticipantsId === election.id;
                  return (
                    <div className="mt-2 border-t border-white/8 pt-2 sm:mt-4 sm:pt-3.5">
                      <button
                        type="button"
                        onClick={() => setOpenParticipantsId(isOpen ? null : election.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap sm:gap-1.5 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs ${
                          isOpen
                            ? 'border-[#84E7C2]/45 bg-[#0CC47E]/14 text-[#BFF6E1]'
                            : 'border-white/15 bg-white/[0.04] text-[#D8D6E6] hover:bg-white/10'
                        }`}
                      >
                        <Users className="h-3 w-3 text-[#84E7C2] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                        <span className="tabular-nums">
                          Peserta ({elReceipts.length}
                          {members.length > 0 ? `/${members.length}` : ''})
                        </span>
                        <ChevronDown
                          className={`h-3 w-3 transition-transform sm:h-3.5 sm:w-3.5 ${isOpen ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      {isOpen && (
                        <div className="mt-2">
                          <AttendanceListPanel
                            mode="polling"
                            registeredMembers={members}
                            entries={elReceipts.map((rec) => ({
                              id: rec.id,
                              memberId: rec.memberId,
                              displayName: resolveVoterName(rec),
                              timestamp: rec.createdAt,
                              onCancel:
                                adminEmail && adminUid
                                  ? async () => {
                                      await cancelVoteByAdmin(rec, adminEmail, adminUid);
                                      await onAdminAttendanceChanged?.();
                                    }
                                  : undefined,
                            }))}
                            onCancelError={(msg) =>
                              setFeedback((prev) => ({
                                ...prev,
                                [election.id]: { type: 'err', text: msg },
                              }))
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
});
