import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Home,
  Image as ImageIcon,
  Info,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  Shield,
  Sparkles,
  User,
  Users,
  Vote,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AppearanceSettings, SiteCopySettings, SiteSettings, UserProfile } from '../types';
import {
  clampOverlayOpacity,
  HERO_ALIGN_X_CLASSES,
  HERO_ALIGN_Y_CLASSES,
  HERO_IMAGE_DESKTOP_POS_CLASSES,
  HERO_MOBILE_IMAGE_POS_CLASSES,
  HERO_SUBTITLE_SIZE_CLASSES,
  HERO_TITLE_SIZE_CLASSES,
  normalizeHeroLayout,
  sanitizeImageUrl,
} from '../utils/yearbook';

interface NavbarAndHeroProps {
  settings: SiteSettings;
  copy: SiteCopySettings;
  appearance: AppearanceSettings;
  memberName: string;
  memberPhotoUrl?: string;
  accountEmail: string;
  onLocalLogout: () => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  isModerator?: boolean;
  profile: UserProfile | null;
  authBusy: boolean;
  onLogin: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onNavigateSection?: (sectionId: string) => void;
  saranActive?: boolean;
  hideHero?: boolean;
}

export const NAV_LINKS = [
  { id: 'home', href: '#home', label: 'Home' },
  { id: 'tentang', href: '#tentang', label: 'Tentang' },
  { id: 'struktur', href: '#struktur', label: 'Struktur' },
  { id: 'anggota', href: '#anggota', label: 'Anggota' },
  { id: 'gallery', href: '#gallery', label: 'Gallery' },
  { id: 'prestasi', href: '#prestasi', label: 'Prestasi' },
  { id: 'acara', href: '#acara', label: 'Acara' },
  { id: 'voting', href: '#voting', label: 'Voting' },
];

const NAV_ICONS: Record<string, LucideIcon> = {
  home: Home,
  tentang: Info,
  struktur: Network,
  anggota: Users,
  gallery: ImageIcon,
  prestasi: Award,
  acara: Calendar,
  voting: Vote,
};

export function NavbarAndHero({
  settings,
  copy,
  appearance,
  memberName,
  memberPhotoUrl = '',
  accountEmail,
  onLocalLogout,
  isSignedIn,
  isAdmin,
  isModerator = false,
  profile,
  authBusy,
  onLogin,
  onOpenProfile,
  onOpenAdmin,
  onNavigateSection,
  saranActive = false,
  hideHero = false,
}: NavbarAndHeroProps) {
  const navLinks = [
    { id: 'home', href: '#home', label: copy.navHome || 'Home' },
    { id: 'tentang', href: '#tentang', label: copy.navTentang || 'Tentang' },
    { id: 'struktur', href: '#struktur', label: copy.navStruktur || 'Struktur' },
    { id: 'anggota', href: '#anggota', label: copy.navAnggota || 'Anggota' },
    { id: 'gallery', href: '#gallery', label: copy.navGallery || 'Gallery' },
    { id: 'prestasi', href: '#prestasi', label: copy.navPrestasi || 'Prestasi' },
    { id: 'acara', href: '#acara', label: copy.navAcara || 'Acara' },
    { id: 'voting', href: '#voting', label: copy.navVoting || 'Voting' },
  ];
  const brandLabel = copy.brandName || 'Ikdar 14';
  const saranLabel = copy.navSaran || 'Saran';
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>('home');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [mobileHeroImgFailed, setMobileHeroImgFailed] = useState(false);
  const [brandIconFailed, setBrandIconFailed] = useState(false);

  const brandIconSrc = sanitizeImageUrl(appearance.brandIconUrl || '');
  const safeAvatarSrc = sanitizeImageUrl(memberPhotoUrl || profile?.photoURL || '');
  const heroSrc = sanitizeImageUrl(appearance.heroImageUrl || '');
  const heroMobileSrc = sanitizeImageUrl(appearance.heroImageUrlMobile || '');
  const overlayOpacity = clampOverlayOpacity(appearance.heroOverlayOpacity, 0.55);

  const headerRef = useRef<HTMLElement | null>(null);
  const navContainerRef = useRef<HTMLElement | null>(null);
  const navItemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const manualTargetRef = useRef<{ id: string; until: number } | null>(null);
  const sectionOffsetsRef = useRef<Array<{ id: string; top: number }>>([]);
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const getHeaderOffset = useCallback(() => {
    const h = headerRef.current?.offsetHeight;
    if (h && h > 0) return h;
    return typeof window !== 'undefined' && window.innerWidth >= 1280 ? 100 : 60;
  }, []);

  const measureSectionOffsets = useCallback(() => {
    const scrollY = window.scrollY;
    const offsets: Array<{ id: string; top: number }> = [];
    for (const link of NAV_LINKS) {
      const el = document.getElementById(link.id);
      if (!el) continue;
      offsets.push({ id: link.id, top: el.getBoundingClientRect().top + scrollY });
    }
    sectionOffsetsRef.current = offsets;
  }, []);

  const computeActiveFromScroll = useCallback((): string => {
    const scrollY = window.scrollY;
    const headerHeight = getHeaderOffset();
    const docEl = document.documentElement;
    const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);

    if (scrollY <= 48) {
      return 'home';
    }
    if (maxScroll > 0 && scrollY >= maxScroll - 32) {
      return NAV_LINKS[NAV_LINKS.length - 1].id;
    }

    const offsets = sectionOffsetsRef.current;
    if (offsets.length === 0) {
      measureSectionOffsets();
    }

    const probeY = scrollY + headerHeight + Math.min(160, window.innerHeight * 0.22);
    let current = NAV_LINKS[0].id;

    for (const entry of sectionOffsetsRef.current) {
      if (entry.top <= probeY) {
        current = entry.id;
      } else {
        break;
      }
    }

    return current;
  }, [getHeaderOffset, measureSectionOffsets]);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(sectionId);
      if (!el) return;
      const headerHeight = getHeaderOffset();
      const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerHeight + 8);
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    },
    [getHeaderOffset]
  );

  const handleSectionLinkClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string, closeMobile = false) => {
      e.preventDefault();
      if (closeMobile) setMobileOpen(false);
      setActiveId(sectionId);
      manualTargetRef.current = { id: sectionId, until: Date.now() + 1000 };
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${sectionId}`);
      }
      if (saranActive) {
        onNavigateSection?.(sectionId);
      } else {
        onNavigateSection?.(sectionId);
        scrollToSection(sectionId);
      }
    },
    [onNavigateSection, saranActive, scrollToSection]
  );

  useEffect(() => {
    setHeroImgFailed(false);
  }, [heroSrc]);

  useEffect(() => {
    setMobileHeroImgFailed(false);
  }, [heroMobileSrc]);

  useEffect(() => {
    setBrandIconFailed(false);
  }, [brandIconSrc]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  // Unified deterministic scroll-spy + header background state
  useEffect(() => {
    let rafId = 0;

    const releaseManualLock = () => {
      manualTargetRef.current = null;
    };

    const syncAll = () => {
      rafId = 0;
      const nextScrolled = window.scrollY > 36;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      if (hideHero || saranActive) return;

      const computed = computeActiveFromScroll();
      const lock = manualTargetRef.current;
      if (lock) {
        if (computed === lock.id || Date.now() > lock.until) {
          manualTargetRef.current = null;
          setActiveId((prev) => (prev === computed ? prev : computed));
        }
        return;
      }

      setActiveId((prev) => (prev === computed ? prev : computed));
    };

    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(syncAll);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === ' '
      ) {
        releaseManualLock();
      }
    };

    const onResizeOrHash = () => {
      measureSectionOffsets();
      scheduleSync();
    };

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', onResizeOrHash, { passive: true });
    window.addEventListener('hashchange', onResizeOrHash);
    window.addEventListener('wheel', releaseManualLock, { passive: true });
    window.addEventListener('touchstart', releaseManualLock, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    // Re-sync after initial paint / returning from #saran
    measureSectionOffsets();
    syncAll();
    const t1 = window.setTimeout(onResizeOrHash, 150);
    const t2 = window.setTimeout(onResizeOrHash, 450);

    return () => {
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', onResizeOrHash);
      window.removeEventListener('hashchange', onResizeOrHash);
      window.removeEventListener('wheel', releaseManualLock);
      window.removeEventListener('touchstart', releaseManualLock);
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hideHero, saranActive, computeActiveFromScroll, measureSectionOffsets]);

  // Keep desktop sliding pill locked exactly behind the active nav item
  const measureActivePill = useCallback(() => {
    const container = navContainerRef.current;
    const activeEl = !saranActive ? navItemRefs.current[activeId] : null;
    if (!container || !activeEl) {
      setPillStyle((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    setPillStyle((prev) =>
      prev.left === left && prev.width === width && prev.ready
        ? prev
        : { left, width, ready: width > 0 }
    );
  }, [activeId, saranActive]);

  useLayoutEffect(() => {
    measureActivePill();
  }, [measureActivePill, copy.navHome, copy.navTentang, copy.navStruktur, copy.navAnggota, copy.navGallery, copy.navPrestasi, copy.navAcara, copy.navVoting]);

  useEffect(() => {
    const container = navContainerRef.current;
    if (!container) return;

    const onResize = () => {
      if (window.innerWidth >= 1280) {
        measureActivePill();
      }
    };
    window.addEventListener('resize', onResize, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && window.innerWidth >= 1280) {
      ro = new ResizeObserver(onResize);
      ro.observe(container);
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(onResize);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [measureActivePill]);

  const hasCustomMobileHero = Boolean(heroMobileSrc) && !mobileHeroImgFailed;
  const fallbackHeroSrc = heroImgFailed ? (hasCustomMobileHero ? heroMobileSrc : '') : heroSrc;
  const showHeroImage = Boolean(fallbackHeroSrc) || hasCustomMobileHero;
  const heroLayout = normalizeHeroLayout(appearance);
  const heroMobileFitCls =
    heroLayout.heroMobileImageFit === 'contain' ? 'object-contain md:object-cover' : 'object-cover';
  const heroImgPositionCls = `${HERO_MOBILE_IMAGE_POS_CLASSES[heroLayout.heroMobileImagePosition]} ${HERO_IMAGE_DESKTOP_POS_CLASSES[heroLayout.heroImagePosition]}`;
  const heroAlignXCls = HERO_ALIGN_X_CLASSES[heroLayout.heroAlignX];
  const heroAlignYCls = HERO_ALIGN_Y_CLASSES[heroLayout.heroAlignY];
  const heroTitle =
    (appearance.heroTitle || '').trim() ||
    `WELCOME TO ${(settings.batchName || 'Atmosfer').toUpperCase()}`;
  const heroSubtitle = (appearance.heroSubtitle || '').trim() || settings.slogan;
  const primaryCtaLabel = (appearance.heroPrimaryCtaLabel ?? 'Jelajahi Anggota').trim();
  const secondaryCtaLabel = (appearance.heroSecondaryCtaLabel ?? 'Lihat Gallery').trim();

  return (
    <>
      <header
        ref={headerRef}
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-200 ${
          scrolled || mobileOpen
            ? 'border-b border-white/12 bg-[#12141C]/96'
            : 'border-b border-white/6 bg-[#12141C]/72'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3.5 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
          {/* Brand Wordmark */}
          <a
            href="#home"
            onClick={(e) => handleSectionLinkClick(e, 'home', true)}
            className="inline-flex items-center gap-2.5 font-serif-italic whitespace-nowrap shrink-0 text-xl font-medium tracking-tight text-white transition-opacity hover:opacity-85 sm:text-2xl"
          >
            {brandIconSrc && !brandIconFailed ? (
              <img
                src={brandIconSrc}
                alt={`Ikon ${brandLabel}`}
                onError={() => setBrandIconFailed(true)}
                className="h-8 w-8 shrink-0 rounded-full border border-white/18 bg-white/5 object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#B5A8E5]/40 bg-[#B5A8E5]/15 text-[#D3C9F2]"
              >
                <Sparkles className="h-4 w-4" />
              </span>
            )}
            <span>{brandLabel}</span>
          </a>

          {/* Desktop Navigation with Smooth Sliding Active Pill Indicator */}
          <nav
            ref={navContainerRef}
            aria-label="Navigasi utama"
            className="relative hidden items-center gap-1 rounded-full border border-white/10 bg-[#12141C]/78 px-1.5 py-1 xl:flex"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-1 left-0 rounded-full bg-[#D3C9F2] transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                pillStyle.ready && !saranActive ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                transform: `translate3d(${pillStyle.left}px, 0, 0)`,
                width: `${pillStyle.width}px`,
              }}
            />
            {navLinks.map((link) => {
              const isActive = !saranActive && activeId === link.id;
              return (
                <a
                  key={link.id}
                  ref={(el) => {
                    navItemRefs.current[link.id] = el;
                  }}
                  href={link.href}
                  onClick={(e) => handleSectionLinkClick(e, link.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative z-10 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors duration-200 ${
                    isActive
                      ? 'font-semibold text-[#12141C]'
                      : 'text-[#CECCE0] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#B5A8E5]/35 bg-[#B5A8E5]/12 px-3 py-1.5 text-xs font-medium text-[#E5DFFA] transition-colors hover:bg-[#B5A8E5]/22"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                {isModerator ? 'Panel Moderator' : 'Panel Admin'}
              </button>
            )}
            <a
              href="#saran"
              onClick={(e) => {
                e.preventDefault();
                setActiveId('saran');
                onNavigateSection?.('saran');
              }}
              aria-current={saranActive ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                saranActive
                  ? 'border-[#D3C9F2]/60 bg-[#D3C9F2] text-[#12141C] font-semibold'
                  : 'border-white/15 bg-white/6 text-[#E5E3F2] hover:bg-white/14 hover:text-white'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {saranLabel}
            </a>
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/14"
            >
              {safeAvatarSrc ? (
                <img
                  src={safeAvatarSrc}
                  alt=""
                  className="h-4 w-4 shrink-0 rounded-full object-cover border border-white/15"
                />
              ) : (
                <User className="h-3.5 w-3.5 text-[#D3C9F2]" aria-hidden="true" />
              )}
              <span className="max-w-[110px] truncate">
                {profile?.displayName || memberName || 'Profil Saya'}
              </span>
            </button>
          </div>

          {/* Mobile / Tablet Compact Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors xl:hidden sm:h-10 sm:w-10 ${
              mobileOpen
                ? 'border-[#D3C9F2]/45 bg-[#D3C9F2]/15 text-[#EFEAFC]'
                : 'border-white/12 bg-white/[0.04] text-white hover:bg-white/10'
            }`}
          >
            {mobileOpen ? <X className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
          </button>
        </div>

        {/* Desktop Member Session Greeting Bar (hidden on mobile to keep top bar minimal) */}
        <div className="hidden border-t border-white/8 bg-[#0E1018]/82 xl:block">
          <div className="mx-auto flex max-w-7xl flex-nowrap items-center justify-between gap-2 px-3.5 py-1 text-[11px] sm:px-6 sm:py-1.5 sm:text-xs lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-x-2 text-[#D8D6E6]">
              <span className="truncate font-medium text-white">
                Halo, <span className="text-[#D3C9F2]">{memberName}</span>
              </span>
              {accountEmail && (
                <>
                  <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                    ·
                  </span>
                  <span className="hidden max-w-[260px] truncate text-[#A8A6BF] sm:inline">
                    {accountEmail}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onLocalLogout}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#E5E3F2] transition-colors hover:border-rose-400/45 hover:bg-rose-500/18 hover:text-rose-100 whitespace-nowrap sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              {isSignedIn ? 'Keluar' : 'Ganti Nama'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Floating Glass Menu Popover */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-[#07080D]/45 xl:hidden"
          />
          <div
            role="dialog"
            aria-label="Menu navigasi"
            className="animate-modal-settle fixed right-3 top-[62px] z-50 w-[min(calc(100vw-1.5rem),292px)] overflow-hidden rounded-2xl border border-white/14 bg-[#141722]/98 sm:right-6 sm:top-[72px] xl:hidden"
          >
            {/* Compact Account Row (tappable to edit name & profile photo) */}
            <div className="flex items-center justify-between gap-2 border-b border-white/8 px-3 py-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenProfile();
                }}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 text-left transition-colors hover:bg-white/[0.06]"
              >
                {safeAvatarSrc ? (
                  <img
                    src={safeAvatarSrc}
                    alt={memberName}
                    className="h-8 w-8 shrink-0 rounded-full border border-white/15 object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D3C9F2]/16 text-[11px] font-semibold uppercase text-[#E5DFFA]"
                  >
                    {(memberName || 'A').charAt(0)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">{memberName}</p>
                  <p className="truncate text-[10px] text-[#B5A8E5]">
                    {accountEmail || 'Ubah nama & foto'}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  if (isSignedIn) {
                    onLocalLogout();
                  } else {
                    onLogin();
                  }
                }}
                disabled={!isSignedIn && authBusy}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium text-[#B9B6CE] transition-colors hover:bg-rose-500/14 hover:text-rose-200 disabled:opacity-50"
              >
                <LogOut className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{isSignedIn ? 'Keluar' : 'Ganti'}</span>
              </button>
            </div>

            {/* Borderless Minimal 2-Column Nav Links */}
            <nav aria-label="Navigasi seluler" className="grid grid-cols-2 gap-1 p-2">
              {navLinks.map((link) => {
                const isActive = !saranActive && activeId === link.id;
                const Icon = NAV_ICONS[link.id] || Sparkles;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => handleSectionLinkClick(e, link.id, true)}
                    className={`flex min-h-[40px] items-center gap-2 rounded-xl px-2.5 py-2 text-[12.5px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#D3C9F2]/16 text-white'
                        : 'text-[#C8C6DA] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#D3C9F2]' : 'text-[#8E8BA6]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{link.label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Slim Quick Actions Footer */}
            <div className="flex items-center gap-1.5 border-t border-white/8 bg-[#0E1018]/55 p-2">
              <a
                href="#saran"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveId('saran');
                  setMobileOpen(false);
                  onNavigateSection?.('saran');
                }}
                aria-current={saranActive ? 'page' : undefined}
                className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  saranActive
                    ? 'bg-[#D3C9F2] font-semibold text-[#12141C]'
                    : 'bg-white/[0.06] text-[#EFEAFC] hover:bg-white/[0.11]'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{saranLabel}</span>
              </a>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAdmin();
                  }}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#B5A8E5]/16 px-2.5 py-1.5 text-xs font-medium text-[#EFEAFC] transition-colors hover:bg-[#B5A8E5]/26"
                >
                  <Shield className="h-3.5 w-3.5 shrink-0 text-[#D3C9F2]" aria-hidden="true" />
                  <span>{isModerator ? 'Moderator' : 'Admin'}</span>
                </button>
              )}

              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenProfile();
                  }}
                  aria-label="Profil Saya"
                  className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-[#D4D2E4] transition-colors hover:bg-white/[0.11] hover:text-white"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* Fullscreen Editorial Hero (full viewport across laptop, tablet, and phone) */}
      {!hideHero && (
      <section
        id="home"
        className={`relative flex min-h-screen min-h-[100svh] supports-[height:100dvh]:min-h-[100dvh] w-full overflow-hidden bg-[#12141C] ${heroAlignYCls}`}
      >
        {/* Background Photo or Seamless Mesh Gradient Fallback */}
        <div className="absolute inset-0 z-0 overflow-hidden bg-[#12141C]">
          {showHeroImage ? (
            <picture className="block h-full w-full">
              {hasCustomMobileHero && (
                <source media="(max-width: 767px)" srcSet={heroMobileSrc} />
              )}
              <img
                src={fallbackHeroSrc || heroMobileSrc}
                alt={`Foto bersama angkatan ${settings.batchName}`}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const current = e.currentTarget.currentSrc || e.currentTarget.src;
                  let isMobileMatch = false;
                  if (hasCustomMobileHero) {
                    try {
                      isMobileMatch =
                        current === heroMobileSrc ||
                        current === new URL(heroMobileSrc, window.location.href).href;
                    } catch {
                      isMobileMatch = current === heroMobileSrc;
                    }
                  }
                  if (isMobileMatch) {
                    setMobileHeroImgFailed(true);
                  } else {
                    setHeroImgFailed(true);
                  }
                }}
                className={`animate-hero-bg absolute inset-0 h-full w-full min-h-full min-w-full ${heroMobileFitCls} ${heroImgPositionCls}`}
              />
            </picture>
          ) : (
            <div
              aria-hidden="true"
              className="atmosfer-canvas animate-hero-bg h-full w-full"
            />
          )}

          {/* Adjustable dark overlay scrim from settings/appearance */}
          <div
            aria-hidden="true"
            className="absolute inset-0 transition-opacity duration-200"
            style={{
              backgroundColor: `rgba(18, 20, 28, ${overlayOpacity})`,
            }}
          />

          {/* Seamless bottom fade into dark canvas */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(18,20,28,0.34) 0%, rgba(18,20,28,0.06) 46%, rgba(18,20,28,0.82) 88%, rgba(18,20,28,1) 100%)',
            }}
          />

          {/* Subtle ambient tint harmonizing with lavender/cobalt mesh (desktop/tablet only) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden opacity-45 sm:block"
            style={{
              background:
                'radial-gradient(ellipse 58% 48% at 16% 60%, rgba(181,168,229,0.28), transparent 68%), radial-gradient(ellipse 52% 44% at 86% 52%, rgba(46,79,214,0.32), transparent 70%)',
            }}
          />
        </div>

        {/* Customizable Hero Content */}
        <div
          className={`animate-page-fade relative z-10 mx-auto flex w-full max-w-6xl flex-col px-4 pt-8 sm:px-6 lg:px-8 ${heroAlignXCls.items} ${heroAlignXCls.text}`}
        >
          <h1
            className={`max-w-4xl whitespace-pre-line font-bold leading-[1.06] tracking-tight text-white [text-wrap:balance] ${HERO_TITLE_SIZE_CLASSES[heroLayout.heroTitleSize]}`}
          >
            {heroTitle}
          </h1>

          {heroSubtitle && (
            <p
              className={`mt-5 max-w-2xl whitespace-pre-line font-serif-italic leading-relaxed text-[#E7E4F6] [text-wrap:balance] ${HERO_SUBTITLE_SIZE_CLASSES[heroLayout.heroSubtitleSize]}`}
            >
              {heroSubtitle}
            </p>
          )}

          {(primaryCtaLabel || secondaryCtaLabel) && (
            <div className={`mt-9 flex flex-wrap items-center gap-3.5 ${heroAlignXCls.justify}`}>
              {primaryCtaLabel && (
                <a
                  href="#anggota"
                  onClick={(e) => handleSectionLinkClick(e, 'anggota')}
                  className="inline-flex items-center justify-center rounded-xl bg-[#D3C9F2] px-6 py-3 text-sm font-semibold text-[#12141C] transition-opacity hover:opacity-90"
                >
                  {primaryCtaLabel}
                </a>
              )}
              {secondaryCtaLabel && (
                <a
                  href="#gallery"
                  onClick={(e) => handleSectionLinkClick(e, 'gallery')}
                  className="inline-flex items-center justify-center rounded-xl border border-white/22 bg-[#12141C]/72 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/12"
                >
                  {secondaryCtaLabel}
                </a>
              )}
            </div>
          )}
        </div>
      </section>
      )}
    </>
  );
}
