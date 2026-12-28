import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Calendar,
  FileText,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Network,
  RefreshCw,
  Share2,
  ShieldCheck,
  Users,
  Vote,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  Achievement,
  AdminEntry,
  AdminLog,
  AppearanceSettings,
  Election,
  EventItem,
  GalleryPhoto,
  Member,
  MemberAdminEntry,
  Officer,
  RsvpRecord,
  SiteSettings,
  SocialSettings,
  Suggestion,
  UserProfile,
  VoteReceipt,
} from '../types';
import { formatReadableError } from '../lib/firebase';
import { loadAdminBundle } from '../lib/firestoreApi';
import {
  AchievementsTab,
  ElectionsTab,
  EventsTab,
  GalleryTab,
  MembersTab,
  OfficersTab,
  SiteTab,
  SocialTab,
  SuggestionsTab,
} from './AdminContentTabs';
import {
  AdminsTab,
  LogsTab,
  UsersAndVotersTab,
} from './AdminUsersAndSystemTabs';

type TabKey =
  | 'site'
  | 'social'
  | 'officers'
  | 'members'
  | 'gallery'
  | 'achievements'
  | 'events'
  | 'elections'
  | 'suggestions'
  | 'users'
  | 'admins'
  | 'logs';

interface TabMeta {
  key: TabKey;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

interface TabGroup {
  title: string;
  shortTitle: string;
  items: TabMeta[];
}

const TAB_GROUPS: TabGroup[] = [
  {
    title: 'Utama',
    shortTitle: 'Utama',
    items: [
      {
        key: 'site',
        label: 'Beranda & Hero',
        shortLabel: 'Beranda',
        icon: LayoutDashboard,
      },
      {
        key: 'social',
        label: 'Media Sosial',
        shortLabel: 'Medsos',
        icon: Share2,
      },
    ],
  },
  {
    title: 'Data Angkatan',
    shortTitle: 'Angkatan',
    items: [
      {
        key: 'officers',
        label: 'Struktur Pengurus',
        shortLabel: 'Struktur',
        icon: Network,
      },
      {
        key: 'members',
        label: 'Daftar Anggota',
        shortLabel: 'Anggota',
        icon: Users,
      },
      {
        key: 'gallery',
        label: 'Gallery',
        shortLabel: 'Gallery',
        icon: ImageIcon,
      },
      {
        key: 'achievements',
        label: 'Prestasi',
        shortLabel: 'Prestasi',
        icon: Award,
      },
      {
        key: 'events',
        label: 'Acara',
        shortLabel: 'Acara',
        icon: Calendar,
      },
    ],
  },
  {
    title: 'Partisipasi',
    shortTitle: 'Partisipasi',
    items: [
      {
        key: 'elections',
        label: 'Voting Tertutup',
        shortLabel: 'Voting',
        icon: Vote,
      },
      {
        key: 'suggestions',
        label: 'Kotak Saran',
        shortLabel: 'Saran',
        icon: MessageSquareText,
      },
    ],
  },
  {
    title: 'Sistem',
    shortTitle: 'Sistem',
    items: [
      {
        key: 'users',
        label: 'Akun & Moderasi',
        shortLabel: 'Akun',
        icon: FileText,
      },
      {
        key: 'admins',
        label: 'Kelola Admin',
        shortLabel: 'Admin',
        icon: ShieldCheck,
      },
      {
        key: 'logs',
        label: 'Riwayat Log',
        shortLabel: 'Log',
        icon: History,
      },
    ],
  },
];

const ALL_TABS: TabMeta[] = TAB_GROUPS.flatMap((g) => g.items);

const MOBILE_PRIMARY_GROUPS: Array<{
  id: string;
  label: string;
  icon: LucideIcon;
  defaultTab: TabKey;
  groupIndex: number;
}> = [
  { id: 'appearance', label: 'Beranda', icon: LayoutDashboard, defaultTab: 'site', groupIndex: 0 },
  { id: 'cohort', label: 'Angkatan', icon: Users, defaultTab: 'members', groupIndex: 1 },
  { id: 'engage', label: 'Saran', icon: MessageSquareText, defaultTab: 'suggestions', groupIndex: 2 },
];

const MEMBER_BLOCKED_TABS = new Set<TabKey>(['suggestions', 'users', 'admins', 'logs']);

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  adminMode?: 'google' | 'member';
  actorMemberId?: string;
  adminEmail: string;
  adminUid: string;
  settings: SiteSettings;
  appearance: AppearanceSettings;
  social: SocialSettings;
  members: Member[];
  officers: Officer[];
  gallery: GalleryPhoto[];
  achievements: Achievement[];
  events: EventItem[];
  elections: Election[];
  isFromSeed: boolean;
  onPublicDataChanged: () => Promise<void>;
}

export function AdminPanelModal({
  open,
  onClose,
  adminMode = 'google',
  actorMemberId,
  adminEmail,
  adminUid,
  settings,
  appearance,
  social,
  members,
  officers,
  gallery,
  achievements,
  events,
  elections,
  isFromSeed,
  onPublicDataChanged,
}: AdminPanelModalProps) {
  const isMemberMode = adminMode === 'member';
  const [tab, setTab] = useState<TabKey>('site');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [receipts, setReceipts] = useState<VoteReceipt[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRecord[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [admins, setAdmins] = useState<AdminEntry[]>([]);
  const [memberAdmins, setMemberAdmins] = useState<MemberAdminEntry[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);

  const onPublicDataChangedRef = useRef(onPublicDataChanged);
  onPublicDataChangedRef.current = onPublicDataChanged;

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const backdropMouseDownRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshAll = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      if (isMemberMode) {
        await onPublicDataChangedRef.current();
        if (!isMountedRef.current || reqId !== requestIdRef.current) return;
        setHasLoaded(true);
        return;
      }
      const [, bundle] = await Promise.all([
        onPublicDataChangedRef.current(),
        loadAdminBundle(),
      ]);
      if (!isMountedRef.current || reqId !== requestIdRef.current) return;
      setUsers(bundle.users);
      setReceipts(bundle.receipts);
      setRsvps(bundle.rsvps);
      setSuggestions(bundle.suggestions);
      setAdmins(bundle.admins);
      setMemberAdmins(bundle.memberAdmins);
      setLogs(bundle.logs);
      setHasLoaded(true);
      if (bundle.failedSections && bundle.failedSections.length > 0) {
        setNotice({
          type: 'err',
          text: `Sebagian data gagal dimuat (${bundle.failedSections.join(', ')}). Coba muat ulang beberapa saat lagi.`,
        });
      }
    } catch (err) {
      if (!isMountedRef.current || reqId !== requestIdRef.current) return;
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data admin.' });
    } finally {
      if (isMountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [isMemberMode]);

  const refreshPublicOnly = useCallback(async () => {
    await onPublicDataChangedRef.current();
  }, []);

  useEffect(() => {
    if (!open) return;
    setTab((prev) => (isMemberMode && MEMBER_BLOCKED_TABS.has(prev) ? 'site' : prev));
    setNotice(null);
    void refreshAll();
  }, [open, isMemberMode, refreshAll]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, mobileMenuOpen]);

  if (!open || typeof document === 'undefined') return null;

  const visibleTabGroups = isMemberMode
    ? TAB_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((i) => !MEMBER_BLOCKED_TABS.has(i.key)),
      })).filter((g) => g.items.length > 0)
    : TAB_GROUPS;
  const visibleAllTabs: TabMeta[] = visibleTabGroups.flatMap((g) => g.items);
  const mobilePrimaryGroups = isMemberMode
    ? [
        { id: 'appearance', label: 'Beranda', icon: LayoutDashboard, defaultTab: 'site' as TabKey, groupIndex: 0 },
        { id: 'cohort', label: 'Angkatan', icon: Users, defaultTab: 'members' as TabKey, groupIndex: 1 },
        { id: 'engage', label: 'Voting', icon: Vote, defaultTab: 'elections' as TabKey, groupIndex: 2 },
      ]
    : MOBILE_PRIMARY_GROUPS;

  const effectiveTab: TabKey = isMemberMode && MEMBER_BLOCKED_TABS.has(tab) ? 'site' : tab;
  const notify = (type: 'ok' | 'err', text: string) =>
    setNotice({ type, text: type === 'err' ? formatReadableError(text) : text });
  const activeGroupIndex = visibleTabGroups.findIndex((g) => g.items.some((i) => i.key === effectiveTab));
  const activeGroup = visibleTabGroups[activeGroupIndex >= 0 ? activeGroupIndex : 0];
  const activeMeta = visibleAllTabs.find((t) => t.key === effectiveTab) || ALL_TABS[0];
  const ActiveIcon = activeMeta.icon;
  const showInitialLoading = loading && !hasLoaded && effectiveTab !== 'site' && effectiveTab !== 'social';
  const newSuggestionsCount = !isMemberMode && hasLoaded
    ? suggestions.filter((s) => s.status === 'baru').length
    : 0;
  const isMoreGroupActive =
    mobileMenuOpen || !mobilePrimaryGroups.some((g) => g.groupIndex === activeGroupIndex);
  const identityLabel = isMemberMode ? `Moderator · ${adminEmail}` : adminEmail;

  const getBadgeCount = (key: TabKey): number | null => {
    if (key === 'officers') return officers.length;
    if (key === 'members') return members.length;
    if (key === 'gallery') return gallery.length;
    if (key === 'achievements') return achievements.length;
    if (key === 'events') return events.length;
    if (key === 'elections') return elections.length;
    if (key === 'suggestions') {
      if (!hasLoaded) return null;
      return newSuggestionsCount || suggestions.length;
    }
    return null;
  };

  const selectTab = (next: TabKey) => {
    setTab(next);
    setMobileMenuOpen(false);
    setNotice(null);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isMemberMode ? 'Panel Moderator Atmosfer' : 'Panel Admin Atmosfer'}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#08090E]/94 p-0 sm:items-center sm:p-5"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropMouseDownRef.current && e.target === e.currentTarget) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        className="animate-modal-settle panel-surface flex h-[96dvh] w-full max-w-7xl flex-col overflow-hidden rounded-t-2xl border border-white/12 sm:h-[92vh] sm:rounded-2xl lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Desktop Grouped Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-white/10 bg-[#0E1018]/80">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="font-serif-italic text-2xl text-white">
              {isMemberMode ? 'Panel Moderator' : 'Panel Admin'}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-[#9E9CB5]" title={identityLabel}>
              {identityLabel}
            </p>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label={isMemberMode ? 'Menu Panel Moderator' : 'Menu Panel Admin'}>
            {visibleTabGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7E7B96]">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = effectiveTab === item.key;
                    const badge = getBadgeCount(item.key);
                    const isNewSuggestions =
                      item.key === 'suggestions' && newSuggestionsCount > 0;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectTab(item.key)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#D3C9F2] text-[#12141C]'
                            : 'text-[#C4C2D6] hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badge !== null && badge > 0 && (
                          <span
                            className={`shrink-0 text-[10px] tabular-nums ${
                              active
                                ? 'text-[#12141C]/75 font-semibold'
                                : isNewSuggestions
                                  ? 'text-[#D3C9F2] font-semibold'
                                  : 'text-[#7E7B96]'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Content Pane */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Mobile Sheet Handle */}
          <div className="mx-auto mt-1.5 h-1 w-9 shrink-0 rounded-full bg-white/20 lg:hidden" aria-hidden="true" />

          {/* Header (ultra-compact on mobile, roomy on desktop) */}
          <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 sm:h-auto sm:gap-3 sm:px-6 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-[#D3C9F2] sm:h-9 sm:w-9">
                <ActiveIcon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <h2 className="truncate text-sm font-semibold text-white sm:text-base lg:text-lg">
                    {activeMeta.label}
                  </h2>
                  <span className="shrink-0 text-[10px] text-[#8E8BA6] lg:hidden">
                    · {activeGroup.shortTitle}
                  </span>
                  {loading && (
                    <span className="hidden shrink-0 text-[11px] text-[#9E9CB5] sm:inline">
                      Memperbarui...
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={loading}
                aria-label="Muat ulang data admin"
                title="Muat ulang data"
                className="inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border border-white/12 text-xs text-[#D4D2E4] hover:bg-white/10 hover:text-white disabled:opacity-50 sm:w-auto sm:px-2.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span className="hidden sm:inline">Segarkan</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isMemberMode ? 'Tutup Panel Moderator' : 'Tutup Panel Admin'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {notice && (
            <div
              role="status"
              className={`mx-3 mt-2.5 flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-[11px] sm:mx-6 sm:mt-4 sm:gap-3 sm:px-4 sm:py-2.5 sm:text-xs ${
                notice.type === 'ok'
                  ? 'border-[#0CC47E]/35 bg-[#0CC47E]/12 text-[#BFF6E1]'
                  : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="shrink-0 p-1 opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-6 sm:py-6">
            {/* Mobile Horizontal Sub-Tab Strip (scrolls with content, never eats sticky height) */}
            {activeGroup.items.length > 1 && (
              <nav
                aria-label={`Submenu ${activeGroup.title}`}
                className="mb-3 -mx-3 flex items-center gap-1 overflow-x-auto border-b border-white/10 px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden"
              >
                {activeGroup.items.map((item) => {
                  const active = effectiveTab === item.key;
                  const badge = getBadgeCount(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectTab(item.key)}
                      className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-medium transition-colors ${
                        active ? 'text-[#EFEAFC]' : 'text-[#9E9CB5] hover:text-white'
                      }`}
                    >
                      <span>{item.shortLabel}</span>
                      {badge !== null && badge > 0 && (
                        <span
                          className={`text-[10px] tabular-nums ${
                            active ? 'text-[#D3C9F2]' : 'text-[#7E7B96]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#D3C9F2]"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>
            )}

            {showInitialLoading ? (
              <p className="py-12 text-center text-xs text-[#A8A6BF]">Memuat data terbaru...</p>
            ) : (
              <div key={effectiveTab} className="animate-tab-fade">
                {effectiveTab === 'site' && (
                  <SiteTab
                    settings={settings}
                    appearance={appearance}
                    isFromSeed={isFromSeed}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshPublicOnly}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'social' && (
                  <SocialTab
                    social={social}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshPublicOnly}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'members' && (
                  <MembersTab
                    members={members}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshPublicOnly}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'officers' && (
                  <OfficersTab
                    officers={officers}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshPublicOnly}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'gallery' && (
                  <GalleryTab
                    gallery={gallery}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshPublicOnly}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'achievements' && (
                  <AchievementsTab
                    achievements={achievements}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshPublicOnly}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'events' && (
                  <EventsTab
                    events={events}
                    members={members}
                    rsvps={rsvps}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshAll}
                    notify={notify}
                  />
                )}
                {effectiveTab === 'elections' && (
                  <ElectionsTab
                    elections={elections}
                    members={members}
                    receipts={receipts}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    actorMemberId={actorMemberId}
                    canDelete={!isMemberMode}
                    onRefresh={refreshAll}
                    notify={notify}
                  />
                )}
                {!isMemberMode && effectiveTab === 'suggestions' && (
                  <SuggestionsTab
                    suggestions={suggestions}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    onRefresh={refreshAll}
                    notify={notify}
                  />
                )}
                {!isMemberMode && effectiveTab === 'users' && (
                  <UsersAndVotersTab
                    users={users}
                    elections={elections}
                    events={events}
                    receipts={receipts}
                    rsvps={rsvps}
                    suggestions={suggestions}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    onRefresh={refreshAll}
                    notify={notify}
                  />
                )}
                {!isMemberMode && effectiveTab === 'admins' && (
                  <AdminsTab
                    admins={admins}
                    members={members}
                    memberAdmins={memberAdmins}
                    isFromSeed={isFromSeed}
                    adminEmail={adminEmail}
                    adminUid={adminUid}
                    onRefresh={refreshAll}
                    notify={notify}
                  />
                )}
                {!isMemberMode && effectiveTab === 'logs' && <LogsTab logs={logs} />}
              </div>
            )}
          </div>

          {/* Mobile Bottom Tab Bar */}
          <nav
            aria-label="Navigasi utama panel admin"
            className="grid shrink-0 grid-cols-4 border-t border-white/10 bg-[#0E1018]/98 pb-[env(safe-area-inset-bottom)] lg:hidden"
          >
            {mobilePrimaryGroups.map((item) => {
              const Icon = item.icon;
              const active = !mobileMenuOpen && activeGroupIndex === item.groupIndex;
              const showSugBadge = !isMemberMode && item.id === 'engage' && newSuggestionsCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (activeGroupIndex !== item.groupIndex) {
                      selectTab(item.defaultTab);
                    } else {
                      setMobileMenuOpen(false);
                    }
                  }}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors ${
                    active ? 'text-[#D3C9F2]' : 'text-[#8E8BA6] hover:text-[#D4D2E4]'
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    {showSugBadge && (
                      <span className="absolute -right-2.5 -top-1 text-[9px] font-semibold tabular-nums text-[#D3C9F2]">
                        {newSuggestionsCount}
                      </span>
                    )}
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors ${
                isMoreGroupActive ? 'text-[#D3C9F2]' : 'text-[#8E8BA6] hover:text-[#D4D2E4]'
              }`}
            >
              <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="whitespace-nowrap">Menu</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Mobile All-Menus Bottom Sheet Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[105] flex flex-col justify-end bg-black/78 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            role="dialog"
            aria-label={isMemberMode ? 'Semua Menu Moderator' : 'Semua Menu Admin'}
            className="animate-modal-settle flex max-h-[82dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/15 bg-[#12141C] pb-[calc(env(safe-area-inset-bottom)+1rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-white/20" aria-hidden="true" />
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white">
                  {isMemberMode ? 'Semua Menu Moderator' : 'Semua Menu Admin'}
                </h3>
                <p className="truncate text-[11px] text-[#9E9CB5]">{identityLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup daftar menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto px-4 py-3.5 space-y-4">
              {visibleTabGroups.map((group) => (
                <div key={group.title}>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8E8BA6]">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = effectiveTab === item.key;
                      const badge = getBadgeCount(item.key);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => selectTab(item.key)}
                          className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#D3C9F2] bg-[#D3C9F2] text-[#12141C]'
                              : 'border-white/8 bg-white/[0.03] text-[#D4D2E4] hover:bg-white/[0.07]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.shortLabel}</span>
                          </span>
                          {badge !== null && badge > 0 && (
                            <span
                              className={`shrink-0 text-[10px] tabular-nums ${
                                active ? 'font-semibold text-[#12141C]/75' : 'text-[#8E8BA6]'
                              }`}
                            >
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
