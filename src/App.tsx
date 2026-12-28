import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BackgroundOrnaments } from './components/Ornaments';
import { NavbarAndHero } from './components/NavbarAndHero';
import { AboutAndSocialSection } from './components/AboutAndSocialSection';
import { AnggotaSection, StrukturSection } from './components/KeluargaSection';
import { PotretSection } from './components/PotretSection';
import { PrestasiSection } from './components/PrestasiSection';
import { AcaraSection } from './components/AcaraSection';
import { VotingSection } from './components/VotingSection';
import { LoginGatePage } from './components/LoginGatePage';

const AdminPanelModal = lazy(() =>
  import('./components/AdminPanelModal').then((m) => ({ default: m.AdminPanelModal }))
);
const SaranSection = lazy(() =>
  import('./components/SaranSection').then((m) => ({ default: m.SaranSection }))
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
import {
  DEFAULT_APPEARANCE_SETTINGS,
  DEFAULT_COPY_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SOCIAL_SETTINGS,
  SEED_ACHIEVEMENTS,
  SEED_ELECTIONS,
  SEED_EVENTS,
  SEED_GALLERY,
  SEED_MEMBERS,
  SEED_OFFICERS,
} from './data/seedData';
import {
  checkMemberAdmin,
  fetchAdminAttendance,
  fetchAnnouncedVoteTallies,
  fetchMemberRsvps,
  fetchMemberVoteReceipts,
  fetchUserRsvps,
  fetchUserVotes,
  loadPublicYearbook,
  updateOwnMemberProfile,
  type PublicYearbookData,
} from './lib/firestoreApi';
import type { RsvpRecord, VoteReceipt } from './types';
import { findRegisteredMember } from './utils/yearbook';

const VISITOR_NAME_KEY = 'ikdar14_visitor_name';

function readStoredVisitorName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(VISITOR_NAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

function AtmosferApp() {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    authBusy,
    authError,
    clearAuthError,
    loginWithGoogle,
    logout,
    updateOwnDisplayName,
  } = useAuth();

  const [visitorName, setVisitorName] = useState<string>(readStoredVisitorName);
  const [directoryReady, setDirectoryReady] = useState(false);
  const [gateNotice, setGateNotice] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [saranOpen, setSaranOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hash === '#saran'
  );

  useEffect(() => {
    const syncHash = () => {
      setSaranOpen(window.location.hash === '#saran');
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const [data, setData] = useState<PublicYearbookData>({
    settings: DEFAULT_SITE_SETTINGS,
    copy: DEFAULT_COPY_SETTINGS,
    appearance: DEFAULT_APPEARANCE_SETTINGS,
    social: DEFAULT_SOCIAL_SETTINGS,
    members: SEED_MEMBERS,
    officers: SEED_OFFICERS,
    gallery: SEED_GALLERY,
    achievements: SEED_ACHIEVEMENTS,
    events: SEED_EVENTS,
    elections: SEED_ELECTIONS,
    isFromSeed: true,
  });

  const [rsvpEventIds, setRsvpEventIds] = useState<string[]>([]);
  const [userVotes, setUserVotes] = useState<Record<string, string>>({});
  const [announcedTallies, setAnnouncedTallies] = useState<Record<string, string[]>>({});
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const handleVerifyAndEnter = useCallback(
    (name: string): { ok: boolean; error?: string } => {
      const matched = findRegisteredMember(name, data.members);
      if (!matched) {
        return {
          ok: false,
          error:
            'Nama tidak terdaftar. Hanya orang yang sudah didaftarkan oleh admin di web ini yang dapat masuk.',
        };
      }
      const canonical = matched.fullName.trim().slice(0, 80);
      setVisitorName(canonical);
      setGateNotice(null);
      try {
        window.localStorage.setItem(VISITOR_NAME_KEY, canonical);
      } catch {
        // ignore storage errors
      }
      window.scrollTo({ top: 0 });
      return { ok: true };
    },
    [data.members]
  );

  const handleChangeName = useCallback(() => {
    setVisitorName('');
    setGateNotice(null);
    try {
      window.localStorage.removeItem(VISITOR_NAME_KEY);
    } catch {
      // ignore storage errors
    }
    window.scrollTo({ top: 0 });
  }, []);

  const handleLogout = useCallback(async () => {
    setProfileOpen(false);
    setAdminOpen(false);
    await logout();
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0 });
  }, [logout]);

  const refreshPublic = useCallback(async () => {
    try {
      const nextData = await loadPublicYearbook();
      setData(nextData);
      if (!nextData.isFromSeed) {
        const tallies = await fetchAnnouncedVoteTallies(nextData.elections).catch(() => ({}));
        setAnnouncedTallies(tallies);
      } else {
        setAnnouncedTallies({});
      }
    } catch (error) {
      console.error('Gagal memuat data buku tahunan:', error);
    } finally {
      setDirectoryReady(true);
    }
  }, []);

  useEffect(() => {
    void refreshPublic();
  }, [refreshPublic]);

  const [adminRsvps, setAdminRsvps] = useState<RsvpRecord[]>([]);
  const [adminReceipts, setAdminReceipts] = useState<VoteReceipt[]>([]);
  const [memberAdminId, setMemberAdminId] = useState<string | null>(null);

  const userUid = user?.uid ?? null;
  const isVerifiedAdmin = Boolean(user && isAdmin);
  const matchedVisitor = directoryReady && visitorName ? findRegisteredMember(visitorName, data.members) : null;
  const hasRegisteredVisitor = Boolean(matchedVisitor);
  const activeMemberId = !userUid && matchedVisitor ? matchedVisitor.id : null;

  useEffect(() => {
    if (userUid || !activeMemberId || data.isFromSeed) {
      setMemberAdminId(null);
      return;
    }
    let active = true;
    checkMemberAdmin(activeMemberId)
      .then((ok) => {
        if (!active) return;
        setMemberAdminId(ok ? activeMemberId : null);
      })
      .catch(() => {
        if (active) setMemberAdminId(null);
      });
    return () => {
      active = false;
    };
  }, [userUid, activeMemberId, data.isFromSeed]);

  const isMemberAdmin = Boolean(!userUid && matchedVisitor && memberAdminId === matchedVisitor.id);
  const hasAdminAccess = isVerifiedAdmin || isMemberAdmin;

  const refreshAdminAttendance = useCallback(async () => {
    if (!isVerifiedAdmin || data.isFromSeed) return;
    try {
      const att = await fetchAdminAttendance();
      setAdminRsvps(att.rsvps);
      setAdminReceipts(att.receipts);
    } catch (error) {
      console.error('Gagal memuat daftar kehadiran admin:', error);
    }
  }, [isVerifiedAdmin, data.isFromSeed]);

  useEffect(() => {
    if (!isVerifiedAdmin || data.isFromSeed) {
      setAdminRsvps([]);
      setAdminReceipts([]);
      return;
    }
    let active = true;
    fetchAdminAttendance()
      .then((att) => {
        if (!active) return;
        setAdminRsvps(att.rsvps);
        setAdminReceipts(att.receipts);
      })
      .catch((error) => {
        console.error('Gagal memuat daftar kehadiran admin:', error);
      });
    return () => {
      active = false;
    };
  }, [isVerifiedAdmin, data.isFromSeed]);

  const handlePublicDataChanged = useCallback(async () => {
    await refreshPublic();
    if (isVerifiedAdmin) {
      void refreshAdminAttendance();
    }
  }, [refreshPublic, isVerifiedAdmin, refreshAdminAttendance]);

  useEffect(() => {
    if (userUid) {
      let active = true;
      fetchUserRsvps(userUid)
        .then((ids) => {
          if (active) setRsvpEventIds(ids);
        })
        .catch((error) => {
          console.error('Gagal memuat RSVP pengguna:', error);
        });
      fetchUserVotes(userUid)
        .then((votes) => {
          if (active) setUserVotes(votes);
        })
        .catch((error) => {
          console.error('Gagal memuat riwayat voting pengguna:', error);
        });
      return () => {
        active = false;
      };
    }

    if (activeMemberId && !data.isFromSeed) {
      let active = true;
      fetchMemberRsvps(activeMemberId, data.events)
        .then((ids) => {
          if (active) setRsvpEventIds(ids);
        })
        .catch((error) => {
          console.error('Gagal memuat RSVP anggota:', error);
        });
      fetchMemberVoteReceipts(activeMemberId, data.elections)
        .then((votes) => {
          if (active) setUserVotes(votes);
        })
        .catch((error) => {
          console.error('Gagal memuat status voting anggota:', error);
        });
      return () => {
        active = false;
      };
    }

    setRsvpEventIds([]);
    setUserVotes({});
  }, [userUid, activeMemberId, data.isFromSeed, data.events, data.elections]);

  // Automatically revoke stored visitor name if admin removes or renames them
  useEffect(() => {
    if (!directoryReady || !authReady || isVerifiedAdmin || !visitorName) return;
    if (!matchedVisitor) {
      setVisitorName('');
      try {
        window.localStorage.removeItem(VISITOR_NAME_KEY);
      } catch {
        // ignore storage errors
      }
      setGateNotice('Nama Anda sudah tidak terdaftar di daftar anggota. Silakan hubungi admin.');
    }
  }, [directoryReady, authReady, isVerifiedAdmin, visitorName, matchedVisitor]);

  const needsGate = !authReady || (!isVerifiedAdmin && (!directoryReady || !hasRegisteredVisitor));

  // Replay smooth fade-in whenever navigating via navbar/footer links
  const triggerSectionFade = useCallback(
    (sectionId: string) => {
      if (sectionId === 'saran') {
        setSaranOpen(true);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', '#saran');
          window.scrollTo({ top: 0 });
        }
        return;
      }

      const wasSaranOpen = saranOpen;
      if (wasSaranOpen) {
        setSaranOpen(false);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', `#${sectionId}`);
        }
      }

      const applyFadeAndScroll = () => {
        const el = document.getElementById(sectionId);
        if (!el) return;
        if (wasSaranOpen) {
          el.scrollIntoView({ behavior: 'auto' });
        }
        el.classList.add('is-visible');
      };

      if (wasSaranOpen) {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(applyFadeAndScroll);
        });
      } else {
        applyFadeAndScroll();
      }
    },
    [saranOpen]
  );

  // Scroll-triggered fade-in for each section in main
  useEffect(() => {
    if (needsGate || saranOpen) return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section'));
    if (sections.length === 0) return;

    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      sections.forEach((s) => s.classList.add('is-visible'));
      return;
    }

    const currentHashId = window.location.hash.replace(/^#/, '');
    sections.forEach((s) => {
      const rect = s.getBoundingClientRect();
      s.classList.add('section-fade');
      if (rect.top < window.innerHeight * 0.96 || (currentHashId && s.id === currentHashId)) {
        s.classList.add('is-visible');
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.02,
        rootMargin: '80px 0px -24px 0px',
      }
    );

    sections.forEach((s) => {
      if (!s.classList.contains('is-visible')) {
        observer.observe(s);
      }
    });

    return () => observer.disconnect();
  }, [needsGate, saranOpen]);

  const handleRsvpChange = useCallback(
    (eventId: string, joined: boolean) => {
      setRsvpEventIds((prev) =>
        joined ? Array.from(new Set([...prev, eventId])) : prev.filter((id) => id !== eventId)
      );
      if (isVerifiedAdmin) {
        void refreshAdminAttendance();
      }
    },
    [isVerifiedAdmin, refreshAdminAttendance]
  );

  const handleVoteCast = useCallback(
    (electionId: string, optionId: string) => {
      setUserVotes((prev) => ({ ...prev, [electionId]: optionId }));
      if (isVerifiedAdmin) {
        void refreshAdminAttendance();
      }
    },
    [isVerifiedAdmin, refreshAdminAttendance]
  );

  const handleRequireRsvpLogin = useCallback(() => {
    setNoticeMsg('Fitur RSVP memerlukan verifikasi akun agar kehadiran tercatat akurat tanpa duplikasi.');
  }, []);

  const handleRequireVoteLogin = useCallback(() => {
    setNoticeMsg('Fitur voting tertutup memerlukan verifikasi akun agar satu orang hanya memberi satu suara.');
  }, []);

  const handleOpenProfile = useCallback(() => setProfileOpen(true), []);
  const handleCloseProfile = useCallback(() => setProfileOpen(false), []);
  const handleOpenAdmin = useCallback(() => setAdminOpen(true), []);
  const handleCloseAdmin = useCallback(() => setAdminOpen(false), []);
  const handleBackHome = useCallback(() => triggerSectionFade('home'), [triggerSectionFade]);

  const handleSaveMemberProfile = useCallback(
    async (memberId: string, fullName: string, photoUrl: string) => {
      const cleanName = fullName.trim();
      const collision = data.members.find(
        (m) => m.id !== memberId && m.fullName.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (collision) {
        throw new Error('Nama lengkap tersebut sudah digunakan anggota lain.');
      }
      const saved = await updateOwnMemberProfile(memberId, cleanName, photoUrl);
      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId ? { ...m, fullName: saved.fullName, photoUrl: saved.photoUrl } : m
        ),
      }));
      setVisitorName(saved.fullName);
      try {
        window.localStorage.setItem(VISITOR_NAME_KEY, saved.fullName);
      } catch {
        // ignore storage errors
      }
      void refreshPublic();
    },
    [data.members, refreshPublic]
  );
  const handleLocalLogout = useCallback(() => {
    if (isVerifiedAdmin) {
      void handleLogout();
    } else {
      handleChangeName();
    }
  }, [isVerifiedAdmin, handleLogout, handleChangeName]);

  if (needsGate) {
    return (
      <LoginGatePage
        brandIconUrl={data.appearance.brandIconUrl}
        brandName={data.copy.brandName || 'Ikdar 14'}
        authReady={authReady}
        directoryReady={directoryReady}
        authBusy={authBusy}
        authError={authError}
        gateNotice={gateNotice}
        nonAdminGoogleEmail={user && !isAdmin ? user.email || 'Akun Google' : null}
        initialName={visitorName}
        onClearError={clearAuthError}
        onVerifyAndEnter={handleVerifyAndEnter}
        onLoginAdmin={loginWithGoogle}
        onLogoutGoogle={handleLogout}
      />
    );
  }

  return (
    <div className="atmosfer-canvas relative min-h-screen w-full text-[#F1F0F7]">
      <BackgroundOrnaments />

      {authError && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-rose-400/35 bg-[#191522]/96 px-4 py-3 text-xs text-rose-200"
        >
          <p className="leading-relaxed">{authError}</p>
          <button
            type="button"
            onClick={clearAuthError}
            aria-label="Tutup pesan error"
            className="shrink-0 text-rose-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-[#B5A8E5]/35 bg-[#161925]/96 px-4 py-3 text-xs text-[#EFEAFA]"
        >
          <p className="leading-relaxed">{noticeMsg}</p>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            aria-label="Tutup pemberitahuan"
            className="shrink-0 text-[#B9B6CE] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <NavbarAndHero
        settings={data.settings}
        copy={data.copy}
        appearance={data.appearance}
        memberName={isVerifiedAdmin && user ? profile?.displayName || user.displayName || 'Admin' : visitorName}
        memberPhotoUrl={profile?.photoURL || matchedVisitor?.photoUrl || ''}
        accountEmail={isVerifiedAdmin && user ? user.email || '' : ''}
        onLocalLogout={handleLocalLogout}
        isSignedIn={Boolean(user)}
        isAdmin={hasAdminAccess}
        isModerator={isMemberAdmin}
        profile={profile}
        authBusy={authBusy}
        onLogin={handleChangeName}
        onOpenProfile={handleOpenProfile}
        onOpenAdmin={handleOpenAdmin}
        onNavigateSection={triggerSectionFade}
        saranActive={saranOpen}
        hideHero={saranOpen}
      />

      <main className="relative z-10">
        {saranOpen ? (
          <Suspense fallback={<div className="min-h-[60vh]" />}>
            <SaranSection
              copy={data.copy}
              isSignedIn={Boolean(user)}
              userUid={user?.uid}
              isBlocked={profile?.isBlocked}
              blockedReason={profile?.blockedReason}
              onBack={handleBackHome}
            />
          </Suspense>
        ) : (
          <>
            <AboutAndSocialSection
              settings={data.settings}
              copy={data.copy}
              appearance={data.appearance}
              social={data.social}
              members={data.members}
            />
            <StrukturSection officers={data.officers} copy={data.copy} />
            <AnggotaSection members={data.members} copy={data.copy} />
            <PotretSection photos={data.gallery} copy={data.copy} />
            <PrestasiSection achievements={data.achievements} copy={data.copy} />
            <AcaraSection
              events={data.events}
              copy={data.copy}
              rsvpEventIds={rsvpEventIds}
              onRsvpChange={handleRsvpChange}
              isSignedIn={Boolean(user)}
              userUid={user?.uid}
              userDisplayName={profile?.displayName || matchedVisitor?.fullName || visitorName}
              memberId={!user && matchedVisitor ? matchedVisitor.id : undefined}
              memberFullName={!user && matchedVisitor ? matchedVisitor.fullName : undefined}
              isBlocked={profile?.isBlocked}
              blockedReason={profile?.blockedReason}
              isFromSeed={data.isFromSeed}
              onRequireLogin={handleRequireRsvpLogin}
              isAdmin={isVerifiedAdmin}
              members={data.members}
              adminRsvps={adminRsvps}
              adminEmail={user?.email || ''}
              adminUid={user?.uid || ''}
              onAdminAttendanceChanged={refreshAdminAttendance}
            />
            <VotingSection
              elections={data.elections}
              copy={data.copy}
              userVotes={userVotes}
              announcedTallies={announcedTallies}
              isSignedIn={Boolean(user)}
              userUid={user?.uid}
              userDisplayName={profile?.displayName || matchedVisitor?.fullName || visitorName}
              memberId={!user && matchedVisitor ? matchedVisitor.id : undefined}
              memberFullName={!user && matchedVisitor ? matchedVisitor.fullName : undefined}
              isBlocked={profile?.isBlocked}
              blockedReason={profile?.blockedReason}
              isFromSeed={data.isFromSeed}
              onVoteCast={handleVoteCast}
              onRequireLogin={handleRequireVoteLogin}
              onOpenProfile={handleOpenProfile}
              isAdmin={isVerifiedAdmin}
              members={data.members}
              adminReceipts={adminReceipts}
              adminEmail={user?.email || ''}
              adminUid={user?.uid || ''}
              onAdminAttendanceChanged={refreshAdminAttendance}
            />
          </>
        )}
      </main>

      {/* Editorial 2-Column Footer (compact on mobile) */}
      <footer className="relative z-10 border-t border-white/10 bg-[#12141C]/92 py-7 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 sm:gap-10 md:grid-cols-12">
            <div className="md:col-span-7">
              <p className="font-serif-italic text-xl text-white sm:text-2xl">
                {data.settings.batchName || 'Atmosfer'}
              </p>
              <p className="mt-1.5 line-clamp-2 max-w-md text-xs leading-relaxed text-[#B9B6CE] sm:mt-3 sm:line-clamp-none sm:text-sm">
                {data.settings.footerDescription || data.settings.slogan}
              </p>
            </div>

            <div className="md:col-span-5">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[#D3C9F2] sm:text-xs">
                {data.copy.footerQuickLinkTitle || 'Quick Link'}
              </p>
              <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:mt-4 sm:grid-cols-4 sm:gap-x-6 sm:gap-y-2.5 md:grid-cols-2 sm:text-sm">
                {[
                  { id: 'home', href: '#home', label: data.copy.navHome || 'Home' },
                  { id: 'tentang', href: '#tentang', label: data.copy.navTentang || 'Tentang' },
                  { id: 'struktur', href: '#struktur', label: data.copy.navStruktur || 'Struktur' },
                  { id: 'anggota', href: '#anggota', label: data.copy.navAnggota || 'Anggota' },
                  { id: 'gallery', href: '#gallery', label: data.copy.navGallery || 'Gallery' },
                  { id: 'prestasi', href: '#prestasi', label: data.copy.navPrestasi || 'Prestasi' },
                  { id: 'acara', href: '#acara', label: data.copy.navAcara || 'Acara' },
                  { id: 'voting', href: '#voting', label: data.copy.navVoting || 'Voting' },
                ].map((link) => (
                  <li key={link.id} className="min-w-0">
                    <a
                      href={link.href}
                      onClick={(e) => {
                        if (saranOpen) e.preventDefault();
                        triggerSectionFade(link.id);
                      }}
                      className="block truncate text-[#B9B6CE] transition-colors hover:text-white"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 flex flex-row items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-[#8E8BA6] sm:mt-10 sm:pt-6 sm:text-xs">
            <p className="truncate">
              © <span className="tabular-nums">{new Date().getFullYear()}</span>{' '}
              {data.settings.batchName || 'Atmosfer'}.{' '}
              {data.copy.footerCopyrightSuffix || 'Hak cipta kenangan bersama.'}
            </p>
            <div className="flex shrink-0 items-center gap-4">
              <p className="hidden text-[#9C99B5] sm:block">{data.settings.slogan}</p>
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => void loginWithGoogle()}
                  className="text-[11px] text-[#7E7B96] transition-colors hover:text-[#D3C9F2]"
                >
                  Admin
                </button>
              )}
            </div>
          </div>
        </div>
      </footer>

      {profileOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            open={profileOpen}
            profile={profile}
            member={!user ? matchedVisitor : null}
            isFromSeed={data.isFromSeed}
            onClose={handleCloseProfile}
            onSaveDisplayName={updateOwnDisplayName}
            onSaveMemberProfile={handleSaveMemberProfile}
            onLogout={async () => {
              if (user) {
                await handleLogout();
              } else {
                handleChangeName();
              }
            }}
          />
        </Suspense>
      )}

      {hasAdminAccess && adminOpen && (
        <Suspense fallback={null}>
          <AdminPanelModal
            open={adminOpen}
            onClose={handleCloseAdmin}
            adminMode={isVerifiedAdmin ? 'google' : 'member'}
            actorMemberId={isVerifiedAdmin ? undefined : matchedVisitor?.id}
            adminEmail={
              isVerifiedAdmin && user
                ? user.email || ''
                : matchedVisitor?.fullName || visitorName
            }
            adminUid={isVerifiedAdmin && user ? user.uid : `m_${matchedVisitor?.id || ''}`}
            settings={data.settings}
            appearance={data.appearance}
            social={data.social}
            members={data.members}
            officers={data.officers}
            gallery={data.gallery}
            achievements={data.achievements}
            events={data.events}
            elections={data.elections}
            isFromSeed={data.isFromSeed}
            onPublicDataChanged={handlePublicDataChanged}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AtmosferApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
