import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, CheckCircle2, Eye, Plus, Search, ShieldAlert, Trash2, UserCheck, X } from 'lucide-react';
import type {
  AdminEntry,
  AdminLog,
  Election,
  EventItem,
  Member,
  MemberAdminEntry,
  RsvpRecord,
  Suggestion,
  UserProfile,
  VoteReceipt,
} from '../types';
import {
  addAdminEmail,
  addMemberAdmin,
  batchCancelAllUserActivityAndBlock,
  cancelRsvpByAdmin,
  cancelVoteByAdmin,
  deleteSuggestion,
  removeAdminEmail,
  removeMemberAdmin,
  setUserBlockedStatus,
} from '../lib/firestoreApi';
import { formatIndonesianDate, sortMembersAlphabetically } from '../utils/yearbook';
import { BOOTSTRAP_ADMIN_EMAIL } from '../lib/firebase';

const inputCls =
  'w-full rounded-lg border border-white/15 bg-[#12141C] px-3 py-2 text-sm text-white placeholder:text-[#7E7B96] focus:border-[#B5A8E5] focus:outline-none';

export function UsersAndVotersTab({
  users,
  elections,
  events,
  receipts,
  rsvps,
  suggestions,
  adminEmail,
  adminUid,
  onRefresh,
  notify,
}: {
  users: UserProfile[];
  elections: Election[];
  events: EventItem[];
  receipts: VoteReceipt[];
  rsvps: RsvpRecord[];
  suggestions: Suggestion[];
  adminEmail: string;
  adminUid: string;
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}) {
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inspectBackdropRef = useRef(false);

  const inspectUser = inspectUserId
    ? users.find((u) => u.uid === inspectUserId) ?? null
    : null;

  const receiptsByUser = (uid: string) => receipts.filter((r) => r.userId === uid);
  const rsvpsByUser = (uid: string) => rsvps.filter((r) => r.userId === uid);
  const suggestionsByUser = (uid: string) => suggestions.filter((s) => s.senderUid === uid);

  const electionTitle = (id: string) => elections.find((e) => e.id === id)?.title || id;
  const eventInfo = (id: string) => events.find((e) => e.id === id);

  const openInspect = (u: UserProfile) => {
    setInspectUserId(u.uid);
    setBlockReason(u.blockedReason || '');
    setConfirmKey(null);
  };

  const closeInspect = () => {
    setInspectUserId(null);
    setConfirmKey(null);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <p className="text-xs text-[#A8A6BF]">
        Kelola akun Google terdaftar, periksa partisipasi, dan batasi akun bila diperlukan. Daftar kehadiran per acara atau voting tersedia langsung di menu <strong className="font-medium text-white">Acara</strong> dan <strong className="font-medium text-white">Voting</strong>.
      </p>

      {users.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#A8A6BF]">Belum ada akun pengguna tercatat.</p>
      ) : (
        <>
          {/* Mobile Compact Card List */}
          <div className="divide-y divide-white/8 rounded-xl border border-white/10 md:hidden">
            {users.map((u) => {
              const userReceipts = receiptsByUser(u.uid);
              return (
                <div key={u.uid} className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-baseline gap-1.5">
                      <p className="truncate text-[13px] font-medium text-white">{u.displayName}</p>
                      <span
                        className={`shrink-0 text-[10.5px] font-medium ${
                          u.isBlocked ? 'text-rose-300' : 'text-[#84E7C2]'
                        }`}
                      >
                        · {u.isBlocked ? 'Diblokir' : 'Aktif'}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[#9C99B5]">
                      {u.email || u.phoneNumber || '-'}
                    </p>
                    <p className="truncate text-[11px] tabular-nums text-[#8E8BA6]">
                      {userReceipts.length === 0
                        ? 'Belum memilih'
                        : `${userReceipts.length} sesi voting`}
                      {u.lastLoginAt ? ` · ${formatIndonesianDate(u.lastLoginAt, false)}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openInspect(u)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-white/10"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Periksa
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-white/10 md:block">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-white/10 bg-white/[0.03] text-[#B9B6CE]">
                <tr>
                  <th className="px-4 py-3 font-medium">Pengguna (Display Name)</th>
                  <th className="px-4 py-3 font-medium">Login Terakhir</th>
                  <th className="px-4 py-3 font-medium">Partisipasi Voting</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {users.map((u) => {
                  const userReceipts = receiptsByUser(u.uid);
                  return (
                    <tr key={u.uid} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{u.displayName}</p>
                        <p className="text-[11px] text-[#9C99B5]">{u.email || u.phoneNumber || '-'}</p>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#C4C2D6]">
                        {u.lastLoginAt ? formatIndonesianDate(u.lastLoginAt, true) : '-'}
                      </td>
                      <td className="px-4 py-3 text-[#C4C2D6]">
                        {userReceipts.length === 0 ? (
                          <span className="text-[#8E8BA6]">Belum memilih</span>
                        ) : (
                          <span className="tabular-nums text-[#84E7C2]">
                            {userReceipts.length} sesi diikuti
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.isBlocked ? (
                          <span className="text-rose-300">Diblokir</span>
                        ) : (
                          <span className="text-[#84E7C2]">Aktif</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openInspect(u)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white hover:bg-white/10"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Periksa Akun
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}



      {/* Account Inspection & Moderation Modal (bottom sheet on mobile) */}
      {inspectUser && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Periksa akun ${inspectUser.displayName}`}
          className="fixed inset-0 z-[110] flex items-end justify-center bg-black/84 p-0 sm:items-center sm:p-4"
          onMouseDown={(e) => {
            inspectBackdropRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (inspectBackdropRef.current && e.target === e.currentTarget) {
              closeInspect();
            }
            inspectBackdropRef.current = false;
          }}
        >
          <div
            className="panel-surface flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:max-h-[88vh] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-white/20 sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3 sm:gap-4 sm:px-5 sm:py-4">
              <div className="min-w-0 space-y-0.5 sm:space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-semibold text-white sm:text-base">{inspectUser.displayName}</h4>
                  <span
                    className={`text-xs font-medium ${
                      inspectUser.isBlocked ? 'text-rose-300' : 'text-[#84E7C2]'
                    }`}
                  >
                    · {inspectUser.isBlocked ? 'Diblokir' : 'Aktif'}
                  </span>
                </div>
                <p className="truncate text-xs text-[#A8A6BF]">{inspectUser.email || inspectUser.phoneNumber || '-'}</p>
              </div>
              <button
                type="button"
                onClick={closeInspect}
                aria-label="Tutup pemeriksaan akun"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-xs sm:space-y-6 sm:px-5 sm:py-5">
              {/* Account Metadata */}
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:grid-cols-2">
                <div>
                  <span className="text-[#9C99B5]">Nama Google: </span>
                  <span className="text-white">{inspectUser.googleName || '-'}</span>
                </div>
                <div className="min-w-0 truncate">
                  <span className="text-[#9C99B5]">UID: </span>
                  <span className="font-mono text-[11px] text-[#D3C9F2]">{inspectUser.uid}</span>
                </div>
                <div>
                  <span className="text-[#9C99B5]">Pertama Masuk: </span>
                  <span className="tabular-nums text-white">
                    {inspectUser.createdAt ? formatIndonesianDate(inspectUser.createdAt, true) : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[#9C99B5]">Login Terakhir: </span>
                  <span className="tabular-nums text-white">
                    {inspectUser.lastLoginAt ? formatIndonesianDate(inspectUser.lastLoginAt, true) : '-'}
                  </span>
                </div>
                {inspectUser.isBlocked && inspectUser.blockedReason && (
                  <div className="sm:col-span-2 text-rose-200">
                    <span className="text-rose-300/80">Alasan Blokir: </span>
                    {inspectUser.blockedReason}
                  </div>
                )}
              </div>

              {/* (a) Votes Participation (without candidate choice) */}
              <div>
                <h5 className="font-semibold text-[#D3C9F2]">Partisipasi Voting (Tanpa Pilihan Kandidat)</h5>
                {receiptsByUser(inspectUser.uid).length === 0 ? (
                  <p className="mt-1 text-[#9C99B5]">Belum ada partisipasi voting.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {receiptsByUser(inspectUser.uid).map((rec) => {
                      const key = `vote:${rec.id}`;
                      return (
                        <li key={rec.id} className="flex flex-col gap-2 rounded-lg border border-white/10 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">{electionTitle(rec.electionId)}</p>
                            <p className="tabular-nums text-[11px] text-[#9C99B5]">
                              Waktu pilih: {rec.createdAt ? formatIndonesianDate(rec.createdAt, true) : '-'}
                            </p>
                          </div>
                          {confirmKey === key ? (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  setBusy(true);
                                  try {
                                    await cancelVoteByAdmin(rec, adminEmail, adminUid);
                                    setConfirmKey(null);
                                    await onRefresh();
                                    notify('ok', 'Vote berhasil dibatalkan.');
                                  } catch (err) {
                                    notify('err', err instanceof Error ? err.message : 'Gagal membatalkan vote.');
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="rounded-md border border-rose-400/40 bg-rose-500/25 px-2.5 py-1 text-[11px] text-rose-100"
                              >
                                Konfirmasi
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmKey(null)}
                                className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-[#C8C6DA]"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmKey(key)}
                              className="shrink-0 text-left text-rose-300 hover:underline sm:text-right"
                            >
                              Batalkan Vote
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* (b) RSVPs */}
              <div>
                <h5 className="font-semibold text-[#D3C9F2]">RSVP Acara</h5>
                {rsvpsByUser(inspectUser.uid).length === 0 ? (
                  <p className="mt-1 text-[#9C99B5]">Belum ada RSVP acara.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {rsvpsByUser(inspectUser.uid).map((rsvp) => {
                      const ev = eventInfo(rsvp.eventId);
                      const key = `rsvp:${rsvp.id}`;
                      return (
                        <li key={rsvp.id} className="flex flex-col gap-2 rounded-lg border border-white/10 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">{ev?.title || rsvp.eventId}</p>
                            <p className="tabular-nums text-[11px] text-[#9C99B5]">
                              {ev ? formatIndonesianDate(ev.startAt, true) : '-'}
                            </p>
                          </div>
                          {confirmKey === key ? (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  setBusy(true);
                                  try {
                                    await cancelRsvpByAdmin(rsvp, adminEmail, adminUid);
                                    setConfirmKey(null);
                                    await onRefresh();
                                    notify('ok', 'RSVP dibatalkan.');
                                  } catch (err) {
                                    notify('err', err instanceof Error ? err.message : 'Gagal membatalkan RSVP.');
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="rounded-md border border-rose-400/40 bg-rose-500/25 px-2.5 py-1 text-[11px] text-rose-100"
                              >
                                Konfirmasi
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmKey(null)}
                                className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-[#C8C6DA]"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmKey(key)}
                              className="shrink-0 text-left text-rose-300 hover:underline sm:text-right"
                            >
                              Batalkan RSVP
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* (c) Suggestions */}
              <div>
                <h5 className="font-semibold text-[#D3C9F2]">Saran Masuk dari Akun Ini</h5>
                {suggestionsByUser(inspectUser.uid).length === 0 ? (
                  <p className="mt-1 text-[#9C99B5]">Belum ada saran tercatat dari akun ini.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {suggestionsByUser(inspectUser.uid).map((sg) => {
                      const key = `sug:${sg.id}`;
                      return (
                        <li key={sg.id} className="space-y-1.5 rounded-lg border border-white/10 px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-white">
                              Untuk {sg.recipient}
                              {sg.category ? ` · ${sg.category}` : ''}
                              <span className="ml-2 font-normal text-[#A8A6BF]">({sg.status})</span>
                            </span>
                            {confirmKey === key ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await deleteSuggestion(sg.id, adminEmail, adminUid, sg.senderUid);
                                      setConfirmKey(null);
                                      await onRefresh();
                                      notify('ok', 'Saran dihapus.');
                                    } catch (err) {
                                      notify('err', err instanceof Error ? err.message : 'Gagal menghapus saran.');
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="rounded-md border border-rose-400/40 bg-rose-500/25 px-2.5 py-1 text-[11px] text-rose-100"
                                >
                                  Konfirmasi
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmKey(null)}
                                  className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-[#C8C6DA]"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmKey(key)}
                                className="text-rose-300 hover:underline"
                              >
                                Hapus Saran
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#D4D2E4]">{sg.message}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Anti-Spam Moderation & Batch Purge */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <h5 className="font-semibold text-white">Moderasi Anti-Spam</h5>
                <input
                  type="text"
                  maxLength={300}
                  placeholder="Alasan pembatasan / blokir (opsional)"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  className={inputCls}
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await setUserBlockedStatus(
                          inspectUser,
                          !inspectUser.isBlocked,
                          blockReason,
                          adminEmail,
                          adminUid
                        );
                        await onRefresh();
                        notify('ok', inspectUser.isBlocked ? 'Blokir akun dibuka.' : 'Akun diblokir.');
                      } catch (err) {
                        notify('err', err instanceof Error ? err.message : 'Gagal mengubah status blokir.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-60 ${
                      inspectUser.isBlocked
                        ? 'border border-[#0CC47E]/40 bg-[#0CC47E]/20 text-[#BFF6E1]'
                        : 'border border-rose-400/40 bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {inspectUser.isBlocked ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Buka Blokir
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        Blokir Akun
                      </>
                    )}
                  </button>

                  {confirmKey === 'purge_all' ? (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2">
                      <span className="text-[11px] text-rose-100">
                        Hapus seluruh vote, RSVP, saran & blokir akun ini?
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const res = await batchCancelAllUserActivityAndBlock({
                              targetUser: inspectUser,
                              receipts: receiptsByUser(inspectUser.uid),
                              rsvps: rsvpsByUser(inspectUser.uid),
                              suggestions: suggestionsByUser(inspectUser.uid),
                              reason: blockReason,
                              adminEmail,
                              adminUid,
                            });
                            setConfirmKey(null);
                            await onRefresh();
                            notify(
                              'ok',
                              `Akun diblokir & aktivitas dibersihkan (${res.deletedVotes} vote, ${res.deletedRsvps} RSVP, ${res.deletedSuggestions} saran).`
                            );
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Gagal membersihkan aktivitas akun.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-md bg-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/55"
                      >
                        Ya, Batalkan Semua & Blokir
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmKey(null)}
                        className="rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-[#E9E8F2]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmKey('purge_all')}
                      className="inline-flex items-center gap-2 rounded-lg border border-rose-400/35 bg-transparent px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/12 disabled:opacity-60"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Batalkan Semua Aktivitas & Blokir Akun
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export function AdminsTab({
  admins,
  members = [],
  memberAdmins = [],
  isFromSeed = false,
  adminEmail,
  adminUid,
  onRefresh,
  notify,
}: {
  admins: AdminEntry[];
  members?: Member[];
  memberAdmins?: MemberAdminEntry[];
  isFromSeed?: boolean;
  adminEmail: string;
  adminUid: string;
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}) {
  const [newEmail, setNewEmail] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [busy, setBusy] = useState(false);

  const memberAdminIds = new Set(memberAdmins.map((ma) => ma.memberId));
  const cleanSearch = memberSearch.trim().toLowerCase();
  const eligibleMembers = sortMembersAlphabetically(
    members.filter((m) => {
      if (memberAdminIds.has(m.id)) return false;
      if (!cleanSearch) return true;
      return m.fullName.toLowerCase().includes(cleanSearch);
    })
  );

  const selectedMember = eligibleMembers.find((m) => m.id === selectedMemberId) ?? null;

  const handleAddMemberAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    setBusy(true);
    try {
      await addMemberAdmin(selectedMember, adminEmail, adminUid);
      setSelectedMemberId('');
      setMemberSearch('');
      await onRefresh();
      notify('ok', `${selectedMember.fullName} ditambahkan sebagai moderator.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menambahkan moderator.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setBusy(true);
    try {
      await addAdminEmail(newEmail, adminEmail, adminUid);
      setNewEmail('');
      await onRefresh();
      notify('ok', 'Email admin ditambahkan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menambah email admin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Moderator from registered member name (no Google login) */}
      <section className="space-y-4">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserCheck className="h-4 w-4 text-[#D3C9F2]" aria-hidden="true" />
            Moderator (Tanpa Login Google)
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[#A8A6BF]">
            Anggota terpilih dapat mengedit konten publik (Beranda, Medsos, Struktur, Anggota, Gallery, Prestasi, Acara, Voting). Kotak Saran, Akun &amp; Moderasi, Kelola Admin, Riwayat Log, dan hapus data tetap khusus admin Google.
          </p>
        </div>

        {isFromSeed && (
          <p className="rounded-xl border border-amber-300/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
            Data anggota masih berupa pratinjau awal. Simpan data awal ke database dari tab Beranda terlebih dahulu sebelum menambahkan moderator.
          </p>
        )}

        <form onSubmit={handleAddMemberAdmin} className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8BA6]"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Cari nama anggota terdaftar..."
              value={memberSearch}
              onChange={(e) => {
                setMemberSearch(e.target.value);
                setSelectedMemberId('');
              }}
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedMember ? selectedMember.id : ''}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              disabled={isFromSeed || eligibleMembers.length === 0}
              aria-label="Pilih nama anggota untuk dijadikan moderator"
              className={inputCls}
            >
              <option value="">
                {eligibleMembers.length === 0
                  ? cleanSearch
                    ? 'Tidak ada nama anggota yang cocok'
                    : 'Semua anggota terdaftar sudah menjadi moderator'
                  : `Pilih nama anggota (${eligibleMembers.length} tersedia)`}
              </option>
              {eligibleMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                  {m.gender === 'L' ? ' (Banin)' : m.gender === 'P' ? ' (Banat)' : ''}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy || isFromSeed || !selectedMember}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Jadikan Moderator
            </button>
          </div>
        </form>

        <div className="divide-y divide-white/8 rounded-xl border border-white/10">
          {memberAdmins.length === 0 ? (
            <p className="px-4 py-4 text-xs text-[#9C99B5]">Belum ada moderator yang ditambahkan.</p>
          ) : (
            memberAdmins.map((ma) => (
              <div key={ma.id} className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs sm:gap-3 sm:px-4 sm:py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{ma.fullName}</p>
                  <p className="truncate text-[11px] text-[#9C99B5]">
                    Ditambahkan oleh {ma.addedBy}
                    {ma.addedAt ? ` · ${formatIndonesianDate(ma.addedAt, false)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await removeMemberAdmin(ma.memberId, ma.fullName, adminEmail, adminUid);
                      await onRefresh();
                      notify('ok', `Akses moderator ${ma.fullName} dicabut.`);
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Gagal mencabut akses moderator.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  aria-label={`Cabut moderator ${ma.fullName}`}
                  className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-white/10 text-rose-300 hover:bg-rose-500/12 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Section 2: Google-verified admin emails */}
      <section className="space-y-4 border-t border-white/10 pt-6">
        <div>
          <h4 className="text-sm font-semibold text-white">Daftar Email Admin (Login Google)</h4>
          <p className="mt-1 text-xs text-[#A8A6BF]">
            Admin utama: <span className="text-white">{BOOTSTRAP_ADMIN_EMAIL}</span>
          </p>
        </div>

        <form onSubmit={handleAddAdmin} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            required
            placeholder="email.admin@gmail.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Admin
          </button>
        </form>

        <div className="divide-y divide-white/8 rounded-xl border border-white/10">
          {admins.length === 0 ? (
            <p className="px-4 py-4 text-xs text-[#9C99B5]">Belum ada email admin tambahan.</p>
          ) : (
            admins.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs sm:gap-3 sm:px-4 sm:py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{a.email}</p>
                  <p className="truncate text-[11px] text-[#9C99B5]">Ditambahkan oleh {a.addedBy}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await removeAdminEmail(a.email, adminEmail, adminUid);
                      await onRefresh();
                      notify('ok', `Admin ${a.email} dihapus.`);
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Gagal menghapus admin.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  aria-label={`Hapus admin ${a.email}`}
                  className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-white/10 text-rose-300 hover:bg-rose-500/12 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export function LogsTab({ logs }: { logs: AdminLog[] }) {
  return (
    <div className="space-y-3">
      {logs.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#9C99B5]">Belum ada riwayat aktivitas admin.</p>
      ) : (
        <div className="divide-y divide-white/8 rounded-xl border border-white/10">
          {logs.map((log) => (
            <div key={log.id} className="px-3 py-2.5 text-xs sm:px-4 sm:py-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                <span className="font-semibold text-[#D3C9F2]">{log.action}</span>
                <span className="tabular-nums text-[11px] text-[#9C99B5] sm:text-xs">
                  {log.createdAt ? formatIndonesianDate(log.createdAt, true) : '-'}
                </span>
              </div>
              <p className="mt-1 text-white">{log.detail || log.summary}</p>
              <p className="mt-0.5 truncate text-[11px] text-[#9C99B5]">
                Oleh {log.adminEmail}
                {log.targetUid ? ` · Target UID: ${log.targetUid}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
