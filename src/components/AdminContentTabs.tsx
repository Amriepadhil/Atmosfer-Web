import { useEffect, useState } from 'react';
import { ChevronDown, Database, ExternalLink, Monitor, Pencil, Plus, RotateCcw, Search, ShieldCheck, Smartphone, Sparkles, Trash2, X } from 'lucide-react';
import { AttendanceListPanel } from './AttendanceListPanel';
import type {
  Achievement,
  AppearanceSettings,
  Election,
  ElectionOption,
  EventItem,
  GalleryPhoto,
  GallerySpan,
  HeroAlignX,
  HeroAlignY,
  HeroImagePosition,
  HeroMobileImageFit,
  HeroMobileImagePosition,
  HeroSubtitleSize,
  HeroTitleSize,
  Member,
  MemberGender,
  Officer,
  OfficerDivision,
  RsvpRecord,
  SiteSettings,
  SocialSettings,
  Suggestion,
  SuggestionRecipient,
  SuggestionStatus,
  VoteReceipt,
} from '../types';
import {
  cancelRsvpByAdmin,
  cancelVoteByAdmin,
  deleteAchievement,
  deleteElection,
  deleteEvent,
  deleteGalleryPhoto,
  deleteMember,
  deleteOfficer,
  deleteSuggestion,
  resetAppearanceSettings,
  saveAchievement,
  saveAppearanceSettings,
  saveElection,
  saveEvent,
  saveGalleryPhoto,
  saveMember,
  saveOfficer,
  saveSiteSettings,
  saveSocialSettings,
  seedInitialDataToFirestore,
  updateSuggestionStatus,
} from '../lib/firestoreApi';
import {
  buildOfficerTree,
  clampOverlayOpacity,
  collectDescendantIds,
  compareOfficersByRank,
  countDivisionRoots,
  filterSuggestions,
  flattenOfficerTree,
  formatIndonesianDate,
  getOfficerAkarLabel,
  getOfficerAkarLevel,
  HERO_IMAGE_POS_CLASSES,
  HERO_MOBILE_IMAGE_POS_CLASSES,
  isLegacyChair1Role,
  isLegacyChair2Role,
  isLegacyChair3Role,
  MAX_DIVISION_CHAIRS,
  MAX_OFFICER_AKAR_LEVEL,
  normalizeHeroLayout,
  normalizeOfficerDivision,
  normalizeSocialUrl,
  partitionOfficersByDivision,
  sortFlattenedOfficersByRank,
  sortMembersAlphabetically,
  sanitizeImageUrl,
  slugifyId,
} from '../utils/yearbook';
import { ImageFileInput } from './ImageFileInput';

interface SharedAdminProps {
  adminEmail: string;
  adminUid: string;
  actorMemberId?: string;
  canDelete?: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

const inputCls =
  'w-full rounded-lg border border-white/15 bg-[#12141C] px-3 py-2 text-sm text-white placeholder:text-[#7E7B96] focus:border-[#B5A8E5] focus:outline-none';

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function safeIsoDate(raw: string, label: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`${label} tidak valid.`);
  }
  return d.toISOString();
}

function MobileAccordion({
  title,
  subtitle,
  icon: Icon,
  defaultOpenMobile = false,
  className = '',
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  defaultOpenMobile?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpenMobile);
  return (
    <div
      className={`rounded-xl border border-white/10 bg-[#12141C]/50 lg:rounded-none lg:border-0 lg:bg-transparent ${className}`}
    >
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left lg:hidden"
      >
        <div className="flex min-w-0 items-center gap-2">
          {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#D3C9F2]" aria-hidden="true" />}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{title}</p>
            {subtitle && <p className="truncate text-[10.5px] text-[#8E8BA6]">{subtitle}</p>}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#A8A6BF] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <div className={`${open ? 'block border-t border-white/8 px-3 py-3' : 'hidden'} lg:block lg:border-t-0 lg:p-0`}>
        {children}
      </div>
    </div>
  );
}

function AdminCollapsibleForm({
  addLabel,
  editLabel,
  isEditing = false,
  open,
  onToggle,
  children,
}: {
  addLabel: string;
  editLabel?: string;
  isEditing?: boolean;
  open: boolean;
  onToggle: (next: boolean) => void;
  children: React.ReactNode;
}) {
  const expanded = open || isEditing;
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onToggle(!expanded)}
        aria-expanded={expanded}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors sm:hidden ${
          expanded
            ? 'border-white/12 bg-white/[0.04] text-[#D8D6E6]'
            : 'border-[#B5A8E5]/35 bg-[#D3C9F2]/12 text-[#EFEAFC]'
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          {expanded ? (
            <X className="h-4 w-4 shrink-0 text-[#A8A6BF]" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4 shrink-0 text-[#D3C9F2]" aria-hidden="true" />
          )}
          <span className="truncate">
            {isEditing ? editLabel || 'Sedang Mengedit' : expanded ? 'Tutup Form' : addLabel}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#A8A6BF] transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <div className={expanded ? 'block' : 'hidden sm:block'}>{children}</div>
    </div>
  );
}

export function SiteTab({
  settings,
  appearance,
  isFromSeed,
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & {
  settings: SiteSettings;
  appearance: AppearanceSettings;
  isFromSeed: boolean;
}) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [siteDirty, setSiteDirty] = useState(false);

  const [appForm, setAppForm] = useState<AppearanceSettings>(appearance);
  const [appDirty, setAppDirty] = useState(false);
  const [previewHeroFailed, setPreviewHeroFailed] = useState(false);
  const [previewMobileHeroFailed, setPreviewMobileHeroFailed] = useState(false);
  const [previewIconFailed, setPreviewIconFailed] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mobileSection, setMobileSection] = useState<'tampilan' | 'identitas' | 'pratinjau'>('tampilan');

  const [busySite, setBusySite] = useState(false);
  const [busyApp, setBusyApp] = useState(false);
  const [confirmResetApp, setConfirmResetApp] = useState(false);

  useEffect(() => {
    if (!siteDirty) setForm(settings);
  }, [settings, siteDirty]);

  useEffect(() => {
    if (!appDirty) setAppForm(appearance);
  }, [appearance, appDirty]);

  const previewIconSrc = sanitizeImageUrl(appForm.brandIconUrl || '');
  const previewHeroSrc = sanitizeImageUrl(appForm.heroImageUrl || '');
  const previewMobileHeroSrc = sanitizeImageUrl(appForm.heroImageUrlMobile || '');
  const safeOpacity = clampOverlayOpacity(appForm.heroOverlayOpacity, 0.55);

  useEffect(() => {
    setPreviewHeroFailed(false);
  }, [previewHeroSrc]);

  useEffect(() => {
    setPreviewMobileHeroFailed(false);
  }, [previewMobileHeroSrc]);

  useEffect(() => {
    setPreviewIconFailed(false);
  }, [previewIconSrc]);

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusySite(true);
    try {
      await saveSiteSettings(form, adminEmail, adminUid, actorMemberId);
      setSiteDirty(false);
      await onRefresh();
      notify('ok', 'Pengaturan beranda, Tentang, dan footer berhasil disimpan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setBusySite(false);
    }
  };

  const handleSaveAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyApp(true);
    try {
      await saveAppearanceSettings(
        { ...appForm, heroOverlayOpacity: safeOpacity },
        adminEmail,
        adminUid,
        actorMemberId
      );
      setAppDirty(false);
      await onRefresh();
      notify('ok', 'Tampilan hero dan banner Tentang berhasil disimpan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan tampilan.');
    } finally {
      setBusyApp(false);
    }
  };

  const handleResetAppearance = async () => {
    setBusyApp(true);
    try {
      await resetAppearanceSettings(adminEmail, adminUid, actorMemberId);
      setAppDirty(false);
      setConfirmResetApp(false);
      await onRefresh();
      notify('ok', 'Tampilan hero dan banner Tentang dikembalikan ke default.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal mereset tampilan.');
    } finally {
      setBusyApp(false);
    }
  };

  const handleSeed = async () => {
    setBusySite(true);
    try {
      await seedInitialDataToFirestore(adminEmail, adminUid);
      await onRefresh();
      notify('ok', 'Data awal Atmosfer berhasil dimuat ke Firestore.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memuat data awal.');
    } finally {
      setBusySite(false);
    }
  };

  const parseOptionalCount = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.min(10000, Math.floor(parsed));
  };

  return (
    <div className="space-y-4 sm:space-y-8">
      {isFromSeed && canDelete && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#B5A8E5]/35 bg-[#B5A8E5]/10 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <p className="text-xs leading-relaxed text-[#E9E4FA]">
            Firestore saat ini masih kosong sehingga halaman publik menampilkan data pratinjau awal. Klik tombol di samping untuk menyimpan data awal ke database agar semua fitur (RSVP, voting, edit) berjalan langsung.
          </p>
          <button
            type="button"
            disabled={busySite}
            onClick={handleSeed}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Muat Data Awal
          </button>
        </div>
      )}

      {/* Mobile-only 3-pane switcher to prevent stacking long forms */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#0E1018]/80 p-1 lg:hidden">
        {(
          [
            ['tampilan', 'Tampilan'],
            ['identitas', 'Identitas'],
            ['pratinjau', 'Pratinjau'],
          ] as const
        ).map(([key, label]) => {
          const active = mobileSection === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setMobileSection(key)}
              aria-pressed={active}
              className={`min-h-[38px] rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                active ? 'bg-[#D3C9F2] text-[#12141C]' : 'text-[#A8A6BF] hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* 1. Tampilan Hero & Banner Tentang (settings/appearance) */}
      <form
        onSubmit={handleSaveAppearance}
        className={`space-y-3.5 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:space-y-4 sm:p-5 ${
          mobileSection === 'identitas' ? 'hidden lg:block' : 'block'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Kustomisasi Home &amp; Banner Tentang</h3>
          </div>
          {confirmResetApp ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyApp}
                onClick={handleResetAppearance}
                className="rounded-lg border border-amber-300/45 bg-amber-500/20 px-3 py-1.5 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30 disabled:opacity-60"
              >
                Ya, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetApp(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#C8C6DA] hover:bg-white/10"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busyApp}
              onClick={() => setConfirmResetApp(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#D8D6E6] hover:bg-white/10 disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset ke Default
            </button>
          )}
        </div>

        {(() => {
          const layout = normalizeHeroLayout(appForm);
          const previewTitleText =
            (appForm.heroTitle || '').trim() ||
            `WELCOME TO ${(form.batchName || 'ATMOSFER').toUpperCase()}`;
          const previewSubtitleText = (appForm.heroSubtitle || '').trim() || form.slogan;
          const previewPrimaryCta = (appForm.heroPrimaryCtaLabel ?? 'Jelajahi Anggota').trim();
          const previewSecondaryCta = (appForm.heroSecondaryCtaLabel ?? 'Lihat Gallery').trim();

          const previewTitleSizeMap: Record<HeroTitleSize, string> = {
            sm: 'text-xs',
            md: 'text-sm',
            lg: 'text-base',
            xl: 'text-lg',
          };
          const previewSubSizeMap: Record<HeroSubtitleSize, string> = {
            sm: 'text-[9px]',
            md: 'text-[10px]',
            lg: 'text-xs',
          };
          const previewAlignXMap: Record<HeroAlignX, string> = {
            left: 'items-start text-left',
            center: 'items-center text-center',
            right: 'items-end text-right',
          };
          const previewAlignYMap: Record<HeroAlignY, string> = {
            top: 'justify-start pt-4',
            center: 'justify-center',
            bottom: 'justify-end pb-4',
          };

          const segBtn = (active: boolean) =>
            `rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              active
                ? 'border-[#D3C9F2] bg-[#D3C9F2] text-[#12141C]'
                : 'border-white/12 bg-[#12141C] text-[#C8C6DA] hover:bg-white/10'
            }`;

          return (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className={`space-y-3.5 sm:space-y-4 ${mobileSection === 'pratinjau' ? 'hidden lg:block' : 'block'}`}>
                <ImageFileInput
                  label="Ikon / Logo Navbar (Sebelah Kiri Ikdar 14)"
                  helperText="Rasio 1:1 (persegi) dengan crop & optimasi WebP HD. Kosongkan untuk ikon bintang bawaan."
                  value={appForm.brandIconUrl || ''}
                  maxDimension={512}
                  maxChars={90_000}
                  previewShape="circle"
                  defaultAspect="1:1"
                  onChange={(next) => {
                    setAppForm({ ...appForm, brandIconUrl: next });
                    setAppDirty(true);
                  }}
                />

                <ImageFileInput
                  label="Gambar Hero Paling Atas (Laptop / Desktop)"
                  helperText="Rekomendasi lanskap (16:9). Output otomatis terkompresi agar tetap cepat."
                  value={appForm.heroImageUrl}
                  maxDimension={1920}
                  maxChars={350_000}
                  defaultAspect="16:9"
                  onChange={(next) => {
                    setAppForm({ ...appForm, heroImageUrl: next });
                    setAppDirty(true);
                  }}
                />

                <div>
                  <span className="mb-1.5 block text-xs text-[#C8C6DA]">Fokus Posisi Gambar Hero (Laptop)</span>
                  <div className="flex flex-wrap gap-2">
                    {([
                      ['top', 'Atas'],
                      ['center', 'Tengah'],
                      ['bottom', 'Bawah'],
                    ] as Array<[HeroImagePosition, string]>).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setAppForm({ ...appForm, heroImagePosition: val });
                          setAppDirty(true);
                        }}
                        className={segBtn(layout.heroImagePosition === val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile-specific Hero Background Settings */}
                <MobileAccordion
                  title="Background Home — Handphone"
                  subtitle="Foto potret & mode tampilan layar HP"
                  icon={Smartphone}
                  className="lg:rounded-xl lg:border lg:border-[#B5A8E5]/20 lg:bg-[#12141C]/55 lg:p-3.5"
                >
                <div className="space-y-3">
                  <div className="hidden items-center gap-2 lg:flex">
                    <Smartphone className="h-3.5 w-3.5 text-[#D3C9F2]" aria-hidden="true" />
                    <p className="text-xs font-semibold text-white">Background Home — Handphone</p>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#A8A6BF]">
                    Agar background tidak terpotong di layar HP, unggah gambar khusus potret (9:16) atau ubah mode tampilan menjadi <strong className="text-[#EFEAFC]">Utuh</strong>.
                  </p>

                  <ImageFileInput
                    label="Gambar Hero Khusus Handphone (opsional)"
                    helperText="Rekomendasi potret (9:16). Kosongkan jika ingin memakai gambar laptop."
                    value={appForm.heroImageUrlMobile || ''}
                    maxDimension={1280}
                    maxChars={280_000}
                    defaultAspect="9:16"
                    onChange={(next) => {
                      setAppForm({ ...appForm, heroImageUrlMobile: next });
                      setAppDirty(true);
                    }}
                  />

                  <div>
                    <span className="mb-1.5 block text-[11px] text-[#C8C6DA]">Mode Tampilan di Handphone</span>
                    <div className="flex flex-wrap gap-2">
                      {([
                        ['cover', 'Penuh (Cover)'],
                        ['contain', 'Utuh (Tanpa Potong)'],
                      ] as Array<[HeroMobileImageFit, string]>).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setAppForm({ ...appForm, heroMobileImageFit: val });
                            setAppDirty(true);
                          }}
                          className={segBtn(layout.heroMobileImageFit === val)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-[11px] text-[#C8C6DA]">Fokus Posisi di Handphone</span>
                    <div className="flex flex-wrap gap-1.5">
                      {([
                        ['left', 'Kiri'],
                        ['center', 'Tengah'],
                        ['right', 'Kanan'],
                        ['top', 'Atas'],
                        ['bottom', 'Bawah'],
                      ] as Array<[HeroMobileImagePosition, string]>).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setAppForm({ ...appForm, heroMobileImagePosition: val });
                            setAppDirty(true);
                          }}
                          className={segBtn(layout.heroMobileImagePosition === val)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                </MobileAccordion>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="text-[#C8C6DA]" htmlFor="hero-overlay-slider">
                      Kepekatan Overlay Hero
                    </label>
                    <span className="tabular-nums font-semibold text-[#D3C9F2]">
                      {Math.round(safeOpacity * 100)}% ({safeOpacity.toFixed(2)})
                    </span>
                  </div>
                  <input
                    id="hero-overlay-slider"
                    type="range"
                    min={0.25}
                    max={0.85}
                    step={0.05}
                    value={safeOpacity}
                    onChange={(e) => {
                      setAppForm({
                        ...appForm,
                        heroOverlayOpacity: clampOverlayOpacity(Number(e.target.value), 0.55),
                      });
                      setAppDirty(true);
                    }}
                    className="w-full accent-[#B5A8E5]"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-[#8E8BA6] tabular-nums">
                    <span>25% (Terang)</span>
                    <span>55% (Default)</span>
                    <span>85% (Gelap)</span>
                  </div>
                </div>

                <MobileAccordion
                  title="Tulisan di Home (Hero)"
                  subtitle="Judul, subjudul & label tombol"
                  className="lg:border-t lg:border-white/10 lg:pt-4"
                >
                <div className="space-y-3">
                  <p className="hidden text-xs font-semibold text-white lg:block">Tulisan di Home (Hero)</p>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#A8A6BF]">
                      Judul Utama Hero (kosongkan untuk otomatis)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={120}
                      value={appForm.heroTitle || ''}
                      onChange={(e) => {
                        setAppForm({ ...appForm, heroTitle: e.target.value });
                        setAppDirty(true);
                      }}
                      placeholder={`Otomatis: WELCOME TO ${(form.batchName || 'ATMOSFER').toUpperCase()}`}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#A8A6BF]">
                      Subjudul / Slogan Hero (kosongkan untuk pakai slogan beranda)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={240}
                      value={appForm.heroSubtitle || ''}
                      onChange={(e) => {
                        setAppForm({ ...appForm, heroSubtitle: e.target.value });
                        setAppDirty(true);
                      }}
                      placeholder={form.slogan}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[#A8A6BF]">
                        Tombol Utama (kosong = sembunyi)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={appForm.heroPrimaryCtaLabel ?? 'Jelajahi Anggota'}
                        onChange={(e) => {
                          setAppForm({ ...appForm, heroPrimaryCtaLabel: e.target.value });
                          setAppDirty(true);
                        }}
                        placeholder="Jelajahi Anggota"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#A8A6BF]">
                        Tombol Sekunder (kosong = sembunyi)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={appForm.heroSecondaryCtaLabel ?? 'Lihat Gallery'}
                        onChange={(e) => {
                          setAppForm({ ...appForm, heroSecondaryCtaLabel: e.target.value });
                          setAppDirty(true);
                        }}
                        placeholder="Lihat Gallery"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
                </MobileAccordion>

                <MobileAccordion
                  title="Ukuran & Letak Font"
                  subtitle="Ukuran judul, perataan & posisi vertikal"
                  className="lg:border-t lg:border-white/10 lg:pt-4"
                >
                <div className="space-y-3">
                  <p className="hidden text-xs font-semibold text-white lg:block">Ukuran &amp; Letak Font</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <span className="mb-1.5 block text-[11px] text-[#A8A6BF]">Ukuran Judul</span>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          ['sm', 'Kecil'],
                          ['md', 'Sedang'],
                          ['lg', 'Besar'],
                          ['xl', 'Ekstra'],
                        ] as Array<[HeroTitleSize, string]>).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setAppForm({ ...appForm, heroTitleSize: val });
                              setAppDirty(true);
                            }}
                            className={segBtn(layout.heroTitleSize === val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="mb-1.5 block text-[11px] text-[#A8A6BF]">Ukuran Subjudul</span>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          ['sm', 'Kecil'],
                          ['md', 'Sedang'],
                          ['lg', 'Besar'],
                        ] as Array<[HeroSubtitleSize, string]>).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setAppForm({ ...appForm, heroSubtitleSize: val });
                              setAppDirty(true);
                            }}
                            className={segBtn(layout.heroSubtitleSize === val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <span className="mb-1.5 block text-[11px] text-[#A8A6BF]">Perataan Horizontal</span>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          ['left', 'Kiri'],
                          ['center', 'Tengah'],
                          ['right', 'Kanan'],
                        ] as Array<[HeroAlignX, string]>).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setAppForm({ ...appForm, heroAlignX: val });
                              setAppDirty(true);
                            }}
                            className={segBtn(layout.heroAlignX === val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="mb-1.5 block text-[11px] text-[#A8A6BF]">Posisi Vertikal</span>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          ['top', 'Atas'],
                          ['center', 'Tengah'],
                          ['bottom', 'Bawah'],
                        ] as Array<[HeroAlignY, string]>).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setAppForm({ ...appForm, heroAlignY: val });
                              setAppDirty(true);
                            }}
                            className={segBtn(layout.heroAlignY === val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                </MobileAccordion>

                <MobileAccordion
                  title="Banner Foto Bagian Tentang"
                  subtitle="Opsional · latar bagian statistik"
                  className="lg:border-t lg:border-white/10 lg:pt-4"
                >
                <div>
                  <ImageFileInput
                    label="Banner Foto Bagian Tentang (opsional)"
                    helperText="Mendukung crop & output HD (1600px WebP). Kosongkan jika ingin memakai latar gradasi."
                    value={appForm.aboutBannerImageUrl}
                    maxDimension={1600}
                    maxChars={260_000}
                    defaultAspect="16:9"
                    onChange={(next) => {
                      setAppForm({ ...appForm, aboutBannerImageUrl: next });
                      setAppDirty(true);
                    }}
                  />
                </div>
                </MobileAccordion>
              </div>

              {/* Live Preview */}
              <div className={`space-y-3 self-start lg:sticky lg:top-2 ${mobileSection === 'pratinjau' ? 'block' : 'hidden lg:block'}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium tracking-[0.08em] text-[#B9B6CE]">
                    Pratinjau Langsung
                  </p>
                  <div className="inline-flex items-center rounded-lg border border-white/12 bg-[#12141C] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      aria-pressed={previewDevice === 'desktop'}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                        previewDevice === 'desktop'
                          ? 'bg-[#D3C9F2] text-[#12141C]'
                          : 'text-[#A8A6BF] hover:text-white'
                      }`}
                    >
                      <Monitor className="h-3 w-3" aria-hidden="true" />
                      Laptop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      aria-pressed={previewDevice === 'mobile'}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                        previewDevice === 'mobile'
                          ? 'bg-[#D3C9F2] text-[#12141C]'
                          : 'text-[#A8A6BF] hover:text-white'
                      }`}
                    >
                      <Smartphone className="h-3 w-3" aria-hidden="true" />
                      Handphone
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#12141C] px-3.5 py-2.5">
                  {previewIconSrc && !previewIconFailed ? (
                    <img
                      src={previewIconSrc}
                      alt="Pratinjau ikon navbar"
                      onError={() => setPreviewIconFailed(true)}
                      className="h-7 w-7 shrink-0 rounded-full border border-white/18 bg-white/5 object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#B5A8E5]/40 bg-[#B5A8E5]/15 text-[#D3C9F2]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <span className="font-serif-italic text-base font-medium text-white">Ikdar 14</span>
                </div>

                {previewDevice === 'desktop' ? (
                  <div className="relative h-56 overflow-hidden rounded-xl border border-white/12 bg-[#12141C]">
                    {previewHeroSrc && !previewHeroFailed ? (
                      <img
                        src={previewHeroSrc}
                        alt="Pratinjau hero laptop"
                        onError={() => setPreviewHeroFailed(true)}
                        className={`h-full w-full object-cover ${HERO_IMAGE_POS_CLASSES[layout.heroImagePosition]}`}
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{
                          background:
                            'radial-gradient(circle at 22% 45%, rgba(181,168,229,0.42), transparent 55%), radial-gradient(circle at 78% 35%, rgba(46,79,214,0.42), transparent 55%), #12141C',
                        }}
                      />
                    )}
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(180deg, rgba(18,20,28,${safeOpacity * 0.85}) 0%, rgba(18,20,28,${safeOpacity}) 60%, rgba(18,20,28,${Math.min(0.95, safeOpacity + 0.25)}) 100%)`,
                      }}
                    />
                    <div
                      className={`relative z-10 flex h-full flex-col px-4 ${previewAlignXMap[layout.heroAlignX]} ${previewAlignYMap[layout.heroAlignY]}`}
                    >
                      <p
                        className={`max-w-[88%] whitespace-pre-line font-bold leading-tight tracking-tight text-white ${previewTitleSizeMap[layout.heroTitleSize]}`}
                      >
                        {previewTitleText}
                      </p>
                      {previewSubtitleText && (
                        <p
                          className={`mt-1.5 max-w-[85%] whitespace-pre-line font-serif-italic leading-snug text-[#E7E4F6] ${previewSubSizeMap[layout.heroSubtitleSize]}`}
                        >
                          {previewSubtitleText}
                        </p>
                      )}
                      {(previewPrimaryCta || previewSecondaryCta) && (
                        <div
                          className={`mt-3 flex flex-wrap gap-1.5 ${
                            layout.heroAlignX === 'left'
                              ? 'justify-start'
                              : layout.heroAlignX === 'right'
                                ? 'justify-end'
                                : 'justify-center'
                          }`}
                        >
                          {previewPrimaryCta && (
                            <span className="rounded-md bg-[#D3C9F2] px-2 py-0.5 text-[9px] font-semibold text-[#12141C]">
                              {previewPrimaryCta}
                            </span>
                          )}
                          {previewSecondaryCta && (
                            <span className="rounded-md border border-white/25 bg-[#12141C]/55 px-2 py-0.5 text-[9px] text-white">
                              {previewSecondaryCta}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-center rounded-xl border border-white/10 bg-[#0D0F16] py-3">
                    <div className="relative aspect-[9/16] h-[300px] overflow-hidden rounded-2xl border-2 border-white/20 bg-[#12141C] shadow-lg">
                      {previewMobileHeroSrc && !previewMobileHeroFailed ? (
                        <img
                          src={previewMobileHeroSrc}
                          alt="Pratinjau hero handphone"
                          onError={() => setPreviewMobileHeroFailed(true)}
                          className={`absolute inset-0 h-full w-full ${
                            layout.heroMobileImageFit === 'contain' ? 'object-contain' : 'object-cover'
                          } ${HERO_MOBILE_IMAGE_POS_CLASSES[layout.heroMobileImagePosition]}`}
                        />
                      ) : previewHeroSrc && !previewHeroFailed ? (
                        <img
                          src={previewHeroSrc}
                          alt="Pratinjau hero handphone (memakai gambar laptop)"
                          onError={() => setPreviewHeroFailed(true)}
                          className={`absolute inset-0 h-full w-full ${
                            layout.heroMobileImageFit === 'contain' ? 'object-contain' : 'object-cover'
                          } ${HERO_MOBILE_IMAGE_POS_CLASSES[layout.heroMobileImagePosition]}`}
                        />
                      ) : (
                        <div
                          className="absolute inset-0 h-full w-full"
                          style={{
                            background:
                              'radial-gradient(circle at 22% 45%, rgba(181,168,229,0.42), transparent 55%), radial-gradient(circle at 78% 35%, rgba(46,79,214,0.42), transparent 55%), #12141C',
                          }}
                        />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background: `linear-gradient(180deg, rgba(18,20,28,${safeOpacity * 0.85}) 0%, rgba(18,20,28,${safeOpacity}) 60%, rgba(18,20,28,${Math.min(0.95, safeOpacity + 0.25)}) 100%)`,
                        }}
                      />
                      <div
                        className={`relative z-10 flex h-full flex-col px-3 ${previewAlignXMap[layout.heroAlignX]} ${previewAlignYMap[layout.heroAlignY]}`}
                      >
                        <p className="max-w-[92%] whitespace-pre-line text-sm font-bold leading-tight tracking-tight text-white">
                          {previewTitleText}
                        </p>
                        {previewSubtitleText && (
                          <p className="mt-1 max-w-[90%] whitespace-pre-line font-serif-italic text-[10px] leading-snug text-[#E7E4F6]">
                            {previewSubtitleText}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <p className="text-[10px] text-[#8E8BA6]">
                  {previewDevice === 'desktop' ? (
                    <>
                      Laptop — Fokus: <span className="text-[#D3C9F2]">{layout.heroImagePosition}</span> · Posisi: <span className="text-[#D3C9F2]">{layout.heroAlignX} / {layout.heroAlignY}</span>
                    </>
                  ) : (
                    <>
                      Handphone — Mode: <span className="text-[#D3C9F2]">{layout.heroMobileImageFit === 'contain' ? 'Utuh' : 'Penuh'}</span> · Fokus: <span className="text-[#D3C9F2]">{layout.heroMobileImagePosition}</span> · Sumber: <span className="text-[#D3C9F2]">{previewMobileHeroSrc && !previewMobileHeroFailed ? 'Gambar HP' : 'Gambar Laptop'}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
          );
        })()}

        <button
          type="submit"
          disabled={busyApp}
          className="rounded-lg bg-[#D3C9F2] px-5 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
        >
          {busyApp ? 'Menyimpan...' : 'Simpan Tampilan'}
        </button>
      </form>

      {/* 2. Identitas Beranda, Tentang, & Footer (settings/site) */}
      <form
        onSubmit={handleSaveSite}
        className={`space-y-3.5 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:space-y-4 sm:p-5 ${
          mobileSection === 'identitas' ? 'block' : 'hidden lg:block'
        }`}
      >
        <div>
          <h3 className="text-sm font-semibold text-white">Identitas Beranda, Tentang &amp; Footer</h3>
          <p className="text-[11px] text-[#A8A6BF]">
            Ubah teks utama angkatan, angka manual laki-laki/perempuan (opsional), serta kredit footer.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-[#C8C6DA]">Nama Angkatan / Kelas</label>
            <input
              type="text"
              required
              maxLength={80}
              value={form.batchName}
              onChange={(e) => {
                setForm({ ...form, batchName: e.target.value });
                setSiteDirty(true);
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">Tahun</label>
            <input
              type="text"
              required
              maxLength={4}
              pattern="[0-9]{4}"
              value={form.year}
              onChange={(e) => {
                setForm({ ...form, year: e.target.value });
                setSiteDirty(true);
              }}
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">Badge Kecil Hero</label>
            <input
              type="text"
              maxLength={100}
              value={form.heroKicker}
              onChange={(e) => {
                setForm({ ...form, heroKicker: e.target.value });
                setSiteDirty(true);
              }}
              placeholder="OFFICIAL WEBSITE"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">Slogan Beranda</label>
            <input
              type="text"
              required
              maxLength={240}
              value={form.slogan}
              onChange={(e) => {
                setForm({ ...form, slogan: e.target.value });
                setSiteDirty(true);
              }}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#C8C6DA]">Deskripsi Bagian Tentang</label>
          <textarea
            rows={3}
            maxLength={800}
            value={form.aboutDescription || ''}
            onChange={(e) => {
              setForm({ ...form, aboutDescription: e.target.value });
              setSiteDirty(true);
            }}
            placeholder="Ceritakan singkat tentang kebersamaan angkatan..."
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">
              Override Jumlah Laki-Laki (kosong = otomatis)
            </label>
            <input
              type="number"
              min={0}
              max={10000}
              value={form.maleCountOverride ?? ''}
              onChange={(e) => {
                setForm({ ...form, maleCountOverride: parseOptionalCount(e.target.value) });
                setSiteDirty(true);
              }}
              placeholder="Otomatis dari data anggota"
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">
              Override Jumlah Perempuan (kosong = otomatis)
            </label>
            <input
              type="number"
              min={0}
              max={10000}
              value={form.femaleCountOverride ?? ''}
              onChange={(e) => {
                setForm({ ...form, femaleCountOverride: parseOptionalCount(e.target.value) });
                setSiteDirty(true);
              }}
              placeholder="Otomatis dari data anggota"
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">Deskripsi Singkat Footer</label>
            <input
              type="text"
              maxLength={300}
              value={form.footerDescription || ''}
              onChange={(e) => {
                setForm({ ...form, footerDescription: e.target.value });
                setSiteDirty(true);
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C8C6DA]">Kredit Footer</label>
            <input
              type="text"
              maxLength={160}
              value={form.footerCredit || ''}
              onChange={(e) => {
                setForm({ ...form, footerCredit: e.target.value });
                setSiteDirty(true);
              }}
              placeholder="Dikelola bersama oleh Keluarga Atmosfer."
              className={inputCls}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busySite}
          className="rounded-lg bg-[#D3C9F2] px-5 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
        >
          {busySite ? 'Menyimpan...' : 'Simpan Pengaturan Beranda'}
        </button>
      </form>
    </div>
  );
}

const SOCIAL_PLATFORMS = [
  {
    key: 'youtube' as const,
    title: 'YouTube',
    subtitle: 'Kanal video dokumentasi, aftermovie, atau arsip kegiatan angkatan.',
    urlKey: 'tiktokUrl' as const,
    labelKey: 'tiktokLabel' as const,
    imageKey: 'tiktokImageUrl' as const,
    placeholder: 'youtube.com/@atmosfer atau https://youtube.com/@atmosfer',
    labelPlaceholder: 'Video & dokumentasi angkatan',
    accent: 'text-[#F59BA8]',
  },
  {
    key: 'instagram' as const,
    title: 'Instagram',
    subtitle: 'Akun resmi foto keseharian, pengumuman, dan reuni angkatan.',
    urlKey: 'instagramUrl' as const,
    labelKey: 'instagramLabel' as const,
    imageKey: 'instagramImageUrl' as const,
    placeholder: 'instagram.com/atmosfer atau https://instagram.com/atmosfer',
    labelPlaceholder: '@atmosfer.official',
    accent: 'text-[#D3C9F2]',
  },
  {
    key: 'spotify' as const,
    title: 'Spotify Playlist',
    subtitle: 'Playlist lagu kenangan bersama yang bisa diputar anggota kapan saja.',
    urlKey: 'spotifyUrl' as const,
    labelKey: 'spotifyLabel' as const,
    imageKey: 'spotifyImageUrl' as const,
    placeholder: 'open.spotify.com/playlist/...',
    labelPlaceholder: 'Playlist kenangan angkatan',
    accent: 'text-[#84E7C2]',
  },
];

export function SocialTab({
  social,
  adminEmail,
  adminUid,
  actorMemberId,
  onRefresh,
  notify,
}: SharedAdminProps & {
  social: SocialSettings;
}) {
  const [socialForm, setSocialForm] = useState<SocialSettings>(social);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openPlatform, setOpenPlatform] = useState<Record<string, boolean>>({
    youtube: true,
    instagram: false,
    spotify: false,
  });

  useEffect(() => {
    if (!dirty) setSocialForm(social);
  }, [social, dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const checks = SOCIAL_PLATFORMS.map((p) => ({
      title: p.title,
      urlKey: p.urlKey,
      res: normalizeSocialUrl(socialForm[p.urlKey]),
    }));
    const invalid = checks.find((c) => !c.res.valid);
    if (invalid) {
      notify('err', `${invalid.title}: ${invalid.res.error}`);
      return;
    }

    const normalized: SocialSettings = {
      ...socialForm,
      tiktokUrl: checks.find((c) => c.urlKey === 'tiktokUrl')?.res.url || '',
      instagramUrl: checks.find((c) => c.urlKey === 'instagramUrl')?.res.url || '',
      spotifyUrl: checks.find((c) => c.urlKey === 'spotifyUrl')?.res.url || '',
    };

    setBusy(true);
    try {
      await saveSocialSettings(normalized, adminEmail, adminUid, actorMemberId);
      setSocialForm(normalized);
      setDirty(false);
      await onRefresh();
      notify('ok', 'Link & tampilan media sosial berhasil disimpan dan langsung aktif di web.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan link media sosial.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="space-y-3 sm:space-y-4">
        {SOCIAL_PLATFORMS.map((item) => {
          const rawUrl = socialForm[item.urlKey];
          const urlCheck = normalizeSocialUrl(rawUrl);
          const isVisible = urlCheck.valid && Boolean(urlCheck.url);
          const isOpenMobile = Boolean(openPlatform[item.key]);

          return (
            <div
              key={item.key}
              className="overflow-hidden rounded-xl border border-white/10 bg-[#12141C]/55 sm:p-5"
            >
              {/* Mobile accordion header */}
              <button
                type="button"
                onClick={() =>
                  setOpenPlatform((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                aria-expanded={isOpenMobile}
                className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left sm:hidden"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`truncate text-sm font-semibold ${item.accent}`}>
                    {item.title}
                  </span>
                  <span
                    className={`shrink-0 text-[11px] font-medium ${
                      !urlCheck.valid
                        ? 'text-rose-300'
                        : isVisible
                        ? 'text-[#84E7C2]'
                        : 'text-[#8E8BA6]'
                    }`}
                  >
                    · {!urlCheck.valid ? 'Belum valid' : isVisible ? 'Aktif' : 'Tersembunyi'}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#A8A6BF] transition-transform duration-200 ${
                    isOpenMobile ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <div className={`${isOpenMobile ? 'block border-t border-white/8 p-3.5' : 'hidden'} sm:block sm:border-t-0 sm:p-0`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
                  <div className="hidden sm:block">
                    <div className="flex items-center gap-2.5">
                      <h4 className={`text-sm font-semibold ${item.accent}`}>{item.title}</h4>
                      <span
                        className={`text-[11px] font-medium ${
                          !urlCheck.valid
                            ? 'text-rose-300'
                            : isVisible
                            ? 'text-[#84E7C2]'
                            : 'text-[#8E8BA6]'
                        }`}
                      >
                        {!urlCheck.valid ? 'Format belum valid' : isVisible ? 'Ditampilkan' : 'Disembunyikan'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#9E9CB5]">{item.subtitle}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isVisible && (
                      <a
                        href={urlCheck.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-medium text-[#E5DFFA] transition-colors hover:bg-white/10"
                      >
                        Tes Link
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    {rawUrl.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSocialForm({ ...socialForm, [item.urlKey]: '' });
                          setDirty(true);
                        }}
                        className="min-h-[34px] whitespace-nowrap rounded-lg border border-white/12 px-2.5 py-1 text-[11px] text-[#B9B6CE] transition-colors hover:border-rose-400/35 hover:text-rose-200"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3 lg:gap-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#A8A6BF]">
                      URL {item.title}
                    </label>
                    <input
                      type="text"
                      inputMode="url"
                      maxLength={500}
                      value={rawUrl}
                      onChange={(e) => {
                        setSocialForm({ ...socialForm, [item.urlKey]: e.target.value });
                        setDirty(true);
                      }}
                      placeholder={item.placeholder}
                      className={inputCls}
                    />
                    {!urlCheck.valid ? (
                      <p className="mt-1 text-[11px] text-rose-300">{urlCheck.error}</p>
                    ) : rawUrl.trim() && rawUrl.trim() !== urlCheck.url ? (
                      <p className="mt-1 truncate text-[11px] text-[#9E9CB5]">
                        Akan disimpan sebagai: {urlCheck.url}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-[#A8A6BF]">
                      Label / Handle {item.title}
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={socialForm[item.labelKey]}
                      onChange={(e) => {
                        setSocialForm({ ...socialForm, [item.labelKey]: e.target.value });
                        setDirty(true);
                      }}
                      placeholder={item.labelPlaceholder}
                      className={inputCls}
                    />
                    <p className="mt-1 text-[11px] text-[#7E7B96]">
                      Ditampilkan sebagai deskripsi singkat di bawah nama {item.title}.
                    </p>
                  </div>

                  <ImageFileInput
                    label="Pratinjau Gambar (opsional)"
                    value={socialForm[item.imageKey]}
                    maxDimension={1024}
                    maxChars={240_000}
                    previewShape="rect"
                    defaultAspect="4:3"
                    compact
                    onChange={(next) => {
                      setSocialForm({ ...socialForm, [item.imageKey]: next });
                      setDirty(true);
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-0 flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#161925] px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <p className="hidden text-[11px] text-[#A8A6BF] sm:block">
          {dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua tautan sudah tersimpan.'}
        </p>
        <p className="truncate text-[11px] text-[#A8A6BF] sm:hidden">
          {dirty ? 'Belum disimpan' : 'Tersimpan'}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setSocialForm(social);
                setDirty(false);
              }}
              className="whitespace-nowrap rounded-lg border border-white/15 px-3 py-2 text-xs text-[#C8C6DA] hover:bg-white/10 sm:px-4"
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            disabled={busy}
            className="whitespace-nowrap rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60 sm:px-5"
          >
            {busy ? 'Menyimpan...' : 'Simpan Medsos'}
          </button>
        </div>
      </div>
    </form>
  );
}

export function MembersTab({
  members,
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & { members: Member[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<MemberGender>('');
  const [handle, setHandle] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [order, setOrder] = useState(members.length + 1);
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'semua' | 'banin' | 'banat'>('semua');
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const baninCount = members.filter((m) => m.gender === 'L').length;
  const banatCount = members.filter((m) => m.gender === 'P').length;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleMembers = sortMembersAlphabetically(
    members.filter((m) => {
      if (genderFilter === 'banin' && m.gender !== 'L') return false;
      if (genderFilter === 'banat' && m.gender !== 'P') return false;
      if (!normalizedQuery) return true;
      return (
        m.fullName.toLowerCase().includes(normalizedQuery) ||
        Boolean(m.handle && m.handle.toLowerCase().includes(normalizedQuery))
      );
    })
  );

  const resetForm = () => {
    setEditingId(null);
    setFullName('');
    setGender('');
    setHandle('');
    setPhotoUrl('');
    setOrder(members.length + 1);
    setFormOpen(false);
  };

  const startEdit = (m: Member) => {
    setEditingId(m.id);
    setFullName(m.fullName);
    setGender(m.gender === 'L' || m.gender === 'P' ? m.gender : '');
    setHandle(m.handle || '');
    setPhotoUrl(m.photoUrl || '');
    setOrder(m.order);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setBusy(true);
    try {
      await saveMember(
        { id: editingId || undefined, fullName, role: '', gender, handle, photoUrl, order },
        adminEmail,
        adminUid,
        actorMemberId
      );
      resetForm();
      await onRefresh();
      notify('ok', editingId ? 'Data anggota diperbarui.' : 'Anggota berhasil ditambahkan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan anggota.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-start gap-2 rounded-xl border border-[#B5A8E5]/25 bg-[#B5A8E5]/8 px-3 py-2.5 text-[11px] leading-relaxed text-[#E5E2F5] sm:gap-2.5 sm:px-4 sm:py-3 sm:text-xs">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D3C9F2] sm:h-4 sm:w-4" aria-hidden="true" />
        <p>
          Daftar ini sekaligus mengatur <strong className="font-semibold text-white">akses masuk website</strong>. Menghapus nama akan langsung mencabut aksesnya.
        </p>
      </div>

      <AdminCollapsibleForm
        addLabel="Tambah Anggota Baru"
        editLabel="Edit Data Anggota"
        isEditing={Boolean(editingId)}
        open={formOpen}
        onToggle={setFormOpen}
      >
      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-white">
            {editingId ? 'Edit Data Anggota' : 'Tambah Anggota Baru'}
          </p>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#C8C6DA] hover:bg-white/10"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Batal Edit
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Nama lengkap"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputCls}
          />
          <div
            role="group"
            aria-label="Pilih Banin atau Banat"
            className="grid min-h-[38px] grid-cols-2 gap-1.5 rounded-lg border border-white/12 bg-[#12141C] p-1"
          >
            <button
              type="button"
              aria-pressed={gender === 'L'}
              title="Banin (Laki-laki) — klik ulang untuk mengosongkan"
              onClick={() => setGender((prev) => (prev === 'L' ? '' : 'L'))}
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                gender === 'L'
                  ? 'border border-[#7EA7E8]/55 bg-[#7EA7E8]/20 text-[#DCE9FF]'
                  : 'border border-transparent text-[#A8A6BF] hover:bg-white/8 hover:text-white'
              }`}
            >
              Banin (L)
            </button>
            <button
              type="button"
              aria-pressed={gender === 'P'}
              title="Banat (Perempuan) — klik ulang untuk mengosongkan"
              onClick={() => setGender((prev) => (prev === 'P' ? '' : 'P'))}
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                gender === 'P'
                  ? 'border border-[#84E7C2]/55 bg-[#84E7C2]/20 text-[#D6FAEC]'
                  : 'border border-transparent text-[#A8A6BF] hover:bg-white/8 hover:text-white'
              }`}
            >
              Banat (P)
            </button>
          </div>
          <input
            type="text"
            placeholder="@username Instagram (opsional)"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            className={inputCls}
          />
          <ImageFileInput
            label="Foto Anggota (opsional)"
            value={photoUrl}
            maxDimension={1080}
            maxChars={500_000}
            previewShape="circle"
            defaultAspect="1:1"
            compact
            onChange={setPhotoUrl}
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              className="w-20 rounded-lg border border-white/15 bg-[#12141C] px-2.5 py-2 text-sm tabular-nums text-white"
              aria-label="Urutan tampil"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#D3C9F2] px-3 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
            >
              {editingId ? (
                'Simpan Perubahan'
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tambah
                </>
              )}
            </button>
          </div>
        </div>
      </form>
      </AdminCollapsibleForm>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { key: 'semua', label: 'Semua', count: members.length },
                { key: 'banin', label: 'Banin', count: baninCount },
                { key: 'banat', label: 'Banat', count: banatCount },
              ] as const
            ).map((item) => {
              const active = genderFilter === item.key;
              const activeCls =
                item.key === 'banin'
                  ? 'border-[#7EA7E8]/60 bg-[#7EA7E8]/20 text-[#DCE9FF]'
                  : item.key === 'banat'
                  ? 'border-[#84E7C2]/60 bg-[#84E7C2]/20 text-[#D6FAEC]'
                  : 'border-[#D3C9F2] bg-[#D3C9F2] text-[#12141C]';
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setGenderFilter(item.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? activeCls
                      : 'border-white/12 bg-[#12141C] text-[#C8C6DA] hover:bg-white/10'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active && item.key === 'semua'
                        ? 'text-[#12141C]/75'
                        : active
                        ? 'text-current/80'
                        : 'text-[#8E8BA6]'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8BA6]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama terdaftar..."
              aria-label="Cari anggota terdaftar"
              className="w-full rounded-lg border border-white/12 bg-[#12141C] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#7E7B96] focus:border-[#B5A8E5] focus:outline-none"
            />
          </div>
        </div>
        <p className="text-[11px] font-medium tabular-nums text-[#9C99B5]">
          Menampilkan {visibleMembers.length} dari {members.length} anggota
          <span aria-hidden="true" className="mx-1.5 text-white/25">·</span>
          <span className="text-[#7EA7E8]">Banin {baninCount}</span>
          <span aria-hidden="true" className="mx-1.5 text-white/25">·</span>
          <span className="text-[#84E7C2]">Banat {banatCount}</span>
        </p>

        <div className="divide-y divide-white/8 rounded-xl border border-white/10">
          {visibleMembers.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-[#9C99B5]">
              {members.length === 0
                ? 'Belum ada anggota terdaftar. Tambahkan nama di atas agar anggota dapat masuk.'
                : normalizedQuery
                ? 'Tidak ada nama yang cocok dengan pencarian.'
                : `Belum ada anggota ${genderFilter === 'banin' ? 'Banin' : 'Banat'} yang ditandai.`}
            </p>
          ) : (
            visibleMembers.map((m, idx) => (
          <div key={m.id} className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm sm:gap-3 sm:px-4 sm:py-3">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-white sm:text-sm">
                <span className="mr-1.5 tabular-nums text-[11px] text-[#9C99B5] sm:mr-2 sm:text-xs">#{idx + 1}</span>
                {m.fullName}
                {m.gender && (
                  <span
                    className={`ml-1.5 text-[11px] font-normal sm:ml-2 ${
                      m.gender === 'L' ? 'text-[#7EA7E8]' : 'text-[#84E7C2]'
                    }`}
                  >
                    · {m.gender === 'L' ? 'Banin' : 'Banat'}
                  </span>
                )}
              </p>
              <p className={`truncate text-[11px] sm:text-xs ${m.handle ? 'text-[#D3C9F2]' : 'text-[#8E8BA6]'}`}>
                {m.handle || 'Belum ada Instagram'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => startEdit(m)}
                aria-label={`Edit ${m.fullName}`}
                className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-white hover:bg-white/10"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Edit</span>
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteMember(m.id, m.fullName, adminEmail, adminUid);
                      if (editingId === m.id) resetForm();
                      await onRefresh();
                      notify('ok', `Anggota ${m.fullName} dihapus.`);
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Gagal menghapus.');
                    }
                  }}
                  aria-label={`Hapus ${m.fullName}`}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-white/10 text-rose-300 hover:bg-rose-500/12"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function OfficersTab({
  officers,
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & { officers: Officer[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [division, setDivision] = useState<OfficerDivision>('banin');
  const [parentId, setParentId] = useState<string>('');
  const [period, setPeriod] = useState('2025–2027');
  const [photoUrl, setPhotoUrl] = useState('');
  const [order, setOrder] = useState(officers.length + 1);
  const [divisionFilter, setDivisionFilter] = useState<'semua' | OfficerDivision>('semua');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const { banin: baninList, banat: banatList } = partitionOfficersByDivision(officers);
  const baninFlat = sortFlattenedOfficersByRank(flattenOfficerTree(buildOfficerTree(baninList)));
  const banatFlat = sortFlattenedOfficersByRank(flattenOfficerTree(buildOfficerTree(banatList)));
  const parentDepthById = new Map<string, number>();
  for (const item of [...baninFlat, ...banatFlat]) {
    parentDepthById.set(item.officer.id, item.depth);
  }

  const blockedParentIds = editingId ? collectDescendantIds(officers, editingId) : new Set<string>();
  const availableParents = officers
    .filter(
      (o) =>
        o.id !== editingId &&
        !blockedParentIds.has(o.id) &&
        normalizeOfficerDivision(o.division) === division
    )
    .sort((a, b) => {
      const depthDiff = (parentDepthById.get(a.id) ?? 0) - (parentDepthById.get(b.id) ?? 0);
      if (depthDiff !== 0) return depthDiff;
      return compareOfficersByRank(a, b);
    });
  const availableParentGroups = Array.from({ length: MAX_OFFICER_AKAR_LEVEL - 1 }, (_, idx) => {
    const childLevel = idx + 2; // Akar 2 .. Akar 6
    const parentLevel = idx + 1; // Akar 1 .. Akar 5
    const items = availableParents.filter((p) => {
      const pDepth = parentDepthById.get(p.id) ?? 0;
      const computedChildLevel = Math.min(getOfficerAkarLevel(pDepth) + 1, MAX_OFFICER_AKAR_LEVEL);
      return computedChildLevel === childLevel;
    });
    return { childLevel, parentLevel, items };
  }).filter((g) => g.items.length > 0);
  const selectedParent = parentId ? officers.find((o) => o.id === parentId) || null : null;
  const selectedTargetLevel = selectedParent
    ? Math.min(getOfficerAkarLevel(parentDepthById.get(selectedParent.id) ?? 0) + 1, MAX_OFFICER_AKAR_LEVEL)
    : 1;
  const baninRootCount = countDivisionRoots(officers, 'banin');
  const banatRootCount = countDivisionRoots(officers, 'banat');
  const activeDivisionRootCount = countDivisionRoots(officers, division, editingId);
  const activeDivisionFull = !parentId && activeDivisionRootCount >= MAX_DIVISION_CHAIRS;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setRole('');
    setDivision('banin');
    setParentId('');
    setPeriod('2025–2027');
    setPhotoUrl('');
    setOrder(officers.length + 1);
    setFormOpen(false);
  };

  const startEdit = (off: Officer) => {
    setEditingId(off.id);
    setName(off.name);
    setRole(off.role);
    setDivision(normalizeOfficerDivision(off.division));
    setParentId(off.parentId || '');
    setPeriod(off.period);
    setPhotoUrl(off.photoUrl || '');
    setOrder(off.order);
    setConfirmDeleteId(null);
    setFormOpen(true);
  };

  const handleDivisionChange = (nextDivision: OfficerDivision) => {
    setDivision(nextDivision);
    if (parentId) {
      const currentParent = officers.find((o) => o.id === parentId);
      if (!currentParent || normalizeOfficerDivision(currentParent.division) !== nextDivision) {
        setParentId('');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role.trim() || !name.trim()) return;
    if (!parentId && countDivisionRoots(officers, division, editingId) >= MAX_DIVISION_CHAIRS) {
      const divLabel = division === 'banat' ? 'Banat' : 'Banin';
      notify(
        'err',
        `Struktur ${divLabel} sudah memiliki ${MAX_DIVISION_CHAIRS} pengurus Akar 1. Pilih Induk Struktur untuk Akar 2–Akar ${MAX_OFFICER_AKAR_LEVEL} atau ubah yang ada.`
      );
      return;
    }
    setBusy(true);
    try {
      await saveOfficer(
        {
          id: editingId || undefined,
          name,
          role,
          division,
          parentId: parentId || null,
          period,
          photoUrl,
          order,
        },
        adminEmail,
        adminUid,
        actorMemberId
      );
      resetForm();
      await onRefresh();
      notify('ok', editingId ? 'Data pengurus berhasil diperbarui.' : 'Pengurus baru berhasil ditambahkan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan pengurus.');
    } finally {
      setBusy(false);
    }
  };

  const groupedSections =
    divisionFilter === 'banin'
      ? [{ key: 'banin' as const, label: 'Banin', items: baninFlat }]
      : divisionFilter === 'banat'
      ? [{ key: 'banat' as const, label: 'Banat', items: banatFlat }]
      : [
          { key: 'banin' as const, label: 'Banin', items: baninFlat },
          { key: 'banat' as const, label: 'Banat', items: banatFlat },
        ].filter((group) => group.items.length > 0);
  const totalDisplayed = groupedSections.reduce((acc, g) => acc + g.items.length, 0);

  const startAddChild = (parent: Officer) => {
    const parentDiv = normalizeOfficerDivision(parent.division);
    const siblingCount = officers.filter((o) => o.parentId === parent.id).length;
    setEditingId(null);
    setName('');
    setRole('');
    setDivision(parentDiv);
    setParentId(parent.id);
    setPeriod(parent.period || '2025–2027');
    setPhotoUrl('');
    setOrder(siblingCount + 1);
    setConfirmDeleteId(null);
    setFormOpen(true);
  };

  const hasLegacyChairs = officers.some(
    (o) => !o.parentId && (isLegacyChair1Role(o.role) || isLegacyChair2Role(o.role) || isLegacyChair3Role(o.role))
  );

  const handleCleanupLegacyChairs = async () => {
    setBusy(true);
    try {
      const legacyChair3 = officers.filter((o) => !o.parentId && isLegacyChair3Role(o.role));
      for (const off of officers) {
        if (!off.parentId && (isLegacyChair1Role(off.role) || isLegacyChair2Role(off.role))) {
          await saveOfficer(
            {
              ...off,
              role: isLegacyChair1Role(off.role) ? 'Ketua' : 'Wakil',
            },
            adminEmail,
            adminUid,
            actorMemberId
          );
        }
      }
      for (const c3 of legacyChair3) {
        const div = normalizeOfficerDivision(c3.division);
        const target =
          officers.find((o) => normalizeOfficerDivision(o.division) === div && !o.parentId && (isLegacyChair2Role(o.role) || /^wakil\b/i.test(o.role.trim()))) ||
          officers.find((o) => normalizeOfficerDivision(o.division) === div && !o.parentId && o.id !== c3.id);
        const children = officers.filter((o) => o.parentId === c3.id);
        await deleteOfficer(
          c3.id,
          c3.name,
          children,
          target ? target.id : null,
          adminEmail,
          adminUid
        );
      }
      await onRefresh();
      notify('ok', 'Data pimpinan berhasil dirapihkan menjadi Ketua & Wakil.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal merapihkan data pimpinan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {hasLegacyChairs && canDelete && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-amber-300/35 bg-amber-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-amber-100">
            Ditemukan data lama (<strong>Ketua 1 / 2 / 3</strong>) di database. Rapihkan permanen agar Ketua 3 dihapus serta menjadi <strong>Ketua</strong> &amp; <strong>Wakil</strong>.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCleanupLegacyChairs()}
            className="shrink-0 rounded-lg bg-[#D3C9F2] px-3.5 py-1.5 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Merapihkan...' : 'Rapihkan di Database'}
          </button>
        </div>
      )}
      <AdminCollapsibleForm
        addLabel="Tambah Pengurus Baru"
        editLabel="Edit Data Pengurus"
        isEditing={Boolean(editingId)}
        open={formOpen}
        onToggle={setFormOpen}
      >
      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-white">
            {editingId ? 'Edit Data Pengurus' : 'Tambah Pengurus dalam Bagan Akar'}
          </p>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#C8C6DA] hover:bg-white/10"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Batal Edit
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Divisi Struktur</label>
            <select
              value={division}
              onChange={(e) => handleDivisionChange(e.target.value as OfficerDivision)}
              className={inputCls}
            >
              <option value="banin">Banin</option>
              <option value="banat">Banat</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Nama Lengkap</label>
            <input
              required
              placeholder="Nama pengurus"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Jabatan</label>
            <input
              required
              placeholder={division === 'banat' ? 'Mis. Ketua Banat / Sekretaris Banat' : 'Mis. Ketua Banin / Sekretaris Banin'}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">
              Induk Struktur ({division === 'banat' ? 'Banat' : 'Banin'})
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className={inputCls}
            >
              <option value="">Akar 1 — Puncak Struktur (Tanpa Induk)</option>
              {availableParentGroups.map((grp) => (
                <optgroup
                  key={grp.childLevel}
                  label={`Akar ${grp.childLevel} (di bawah Akar ${grp.parentLevel})`}
                >
                  {grp.items.map((p) => (
                    <option key={p.id} value={p.id}>
                      Akar {grp.parentLevel} · {p.role} — {p.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {activeDivisionFull ? (
              <p className="mt-1 text-[11px] text-amber-200/90">
                Kuota Akar 1 {division === 'banat' ? 'Banat' : 'Banin'} penuh ({activeDivisionRootCount}/{MAX_DIVISION_CHAIRS}). Pilih induk di atas untuk menempatkan di Akar 2–Akar {MAX_OFFICER_AKAR_LEVEL}.
              </p>
            ) : selectedParent ? (
              <p className="mt-1 text-[11px] tabular-nums text-[#84E7C2]">
                Posisi di bagan: Akar {selectedTargetLevel} (di bawah {selectedParent.role} — {selectedParent.name})
              </p>
            ) : (
              <p className="mt-1 text-[11px] tabular-nums text-[#9C99B5]">
                Posisi di bagan: Akar 1 (tanpa induk, kuota {activeDivisionRootCount}/{MAX_DIVISION_CHAIRS})
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Periode</label>
            <input
              required
              placeholder="2025–2027"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Urutan Cabang</label>
            <input
              type="number"
              min={0}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>
        <div className="max-w-sm">
          <ImageFileInput
            label="Foto Pengurus (opsional)"
            value={photoUrl}
            maxDimension={1080}
            maxChars={500_000}
            previewShape="circle"
            defaultAspect="1:1"
            compact
            onChange={setPhotoUrl}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
        >
          {editingId ? 'Simpan Perubahan Pengurus' : 'Tambah Pengurus'}
        </button>
      </form>
      </AdminCollapsibleForm>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              { key: 'semua', label: 'Semua', count: officers.length },
              { key: 'banin', label: 'Banin', count: officers.filter((o) => normalizeOfficerDivision(o.division) === 'banin').length },
              { key: 'banat', label: 'Banat', count: officers.filter((o) => normalizeOfficerDivision(o.division) === 'banat').length },
            ] as const
          ).map((item) => {
            const active = divisionFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setDivisionFilter(item.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#D3C9F2] bg-[#D3C9F2] text-[#12141C]'
                    : 'border-white/12 bg-[#12141C] text-[#C8C6DA] hover:bg-white/10'
                }`}
              >
                <span>{item.label}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'text-[#12141C]/75' : 'text-[#8E8BA6]'}`}>
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#A8A6BF] tabular-nums">
          <span>
            Akar 1 Banin:{' '}
            <strong className={baninRootCount >= MAX_DIVISION_CHAIRS ? 'text-amber-200' : 'text-[#7EA7E8]'}>
              {baninRootCount}/{MAX_DIVISION_CHAIRS}
            </strong>
          </span>
          <span>
            Akar 1 Banat:{' '}
            <strong className={banatRootCount >= MAX_DIVISION_CHAIRS ? 'text-amber-200' : 'text-[#84E7C2]'}>
              {banatRootCount}/{MAX_DIVISION_CHAIRS}
            </strong>
          </span>
        </div>
      </div>

      <div className="divide-y divide-white/8 rounded-xl border border-white/10">
        {totalDisplayed === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-[#A8A6BF]">Belum ada pengurus tersimpan.</p>
        ) : (
          groupedSections.map((group) => (
            <div key={group.key} className="divide-y divide-white/8">
              {divisionFilter === 'semua' && (
                <div className="flex items-center justify-between bg-white/[0.03] px-4 py-2 text-[11px] font-semibold">
                  <span className={group.key === 'banat' ? 'text-[#84E7C2]' : 'text-[#7EA7E8]'}>
                    {group.label}
                  </span>
                  <span className="tabular-nums text-[#8E8BA6]">{group.items.length} pengurus</span>
                </div>
              )}
              {group.items.map((entry) => {
                const off = entry.officer;
                const directChildren = officers.filter((c) => c.parentId === off.id);
                const isConfirming = confirmDeleteId === off.id;
                const offDiv = normalizeOfficerDivision(off.division);
                return (
                  <div
                    key={off.id}
                    className="flex flex-col gap-2.5 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium text-white">
                        <span className="text-[11px] font-semibold tabular-nums text-[#9C99B5]">
                          {getOfficerAkarLabel(entry.depth)}
                        </span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span className="text-xs font-semibold text-[#D3C9F2]">{off.role}</span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span>{off.name}</span>
                        <span className={`text-[11px] font-normal ${offDiv === 'banat' ? 'text-[#84E7C2]' : 'text-[#7EA7E8]'}`}>
                          ({offDiv === 'banat' ? 'Banat' : 'Banin'})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#A8A6BF]">
                        {entry.parent ? (
                          <>
                            Induk:{' '}
                            <span className="text-[#D4D2E4]">
                              {getOfficerAkarLabel(parentDepthById.get(entry.parent.id) ?? 0)} · {entry.parent.role} — {entry.parent.name}
                            </span>{' '}
                            ·{' '}
                          </>
                        ) : null}
                        Periode {off.period}
                        {entry.totalDescendantCount > 0 && (
                          <span className="ml-2 tabular-nums text-[#84E7C2]">
                            · {entry.directChildCount} divisi
                            {entry.totalDescendantCount > entry.directChildCount
                              ? ` (${entry.totalDescendantCount} total)`
                              : ''}
                          </span>
                        )}
                      </p>
                    </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startAddChild(off)}
                    title={`Tambah ${getOfficerAkarLabel(entry.depth + 1)} di bawah ${off.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#84E7C2]/30 bg-[#84E7C2]/8 px-2.5 py-1.5 text-xs text-[#BFF6E1] hover:bg-[#84E7C2]/18"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Divisi
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(off)}
                    aria-label={`Edit pengurus ${off.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white hover:bg-white/10"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  {canDelete && (isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await deleteOfficer(
                              off.id,
                              off.name,
                              directChildren,
                              off.parentId,
                              adminEmail,
                              adminUid
                            );
                            if (editingId === off.id) resetForm();
                            setConfirmDeleteId(null);
                            await onRefresh();
                            notify(
                              'ok',
                              directChildren.length > 0
                                ? `Pengurus dihapus & ${directChildren.length} divisi dipindahkan ke induk sebelumnya.`
                                : 'Pengurus dihapus.'
                            );
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Gagal menghapus pengurus.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-lg bg-rose-500/25 border border-rose-400/40 px-2.5 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/35"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-[#C8C6DA] hover:bg-white/10"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(off.id)}
                      aria-label={`Hapus pengurus ${off.name}`}
                      className="rounded-lg border border-white/10 p-2 text-rose-300 hover:bg-rose-500/12"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function GalleryTab({
  gallery,
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & { gallery: GalleryPhoto[] }) {
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [span, setSpan] = useState<GallerySpan>('normal');
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) {
      notify('err', 'Klik "Tambahkan File" untuk memilih foto terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      await saveGalleryPhoto(
        { title, caption, dateLabel, imageUrl, span, order: gallery.length + 1 },
        adminEmail,
        adminUid,
        actorMemberId
      );
      setTitle('');
      setCaption('');
      setDateLabel('');
      setImageUrl('');
      setSpan('normal');
      setFormOpen(false);
      await onRefresh();
      notify('ok', 'Foto ditambahkan ke Potret Bersama.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menambah foto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <AdminCollapsibleForm
        addLabel="Tambah Foto Baru"
        open={formOpen}
        onToggle={setFormOpen}
      >
      <form onSubmit={handleAdd} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4">
        <p className="text-xs font-semibold text-white">Tambah Foto Potret Bersama</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input required placeholder="Judul momen" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <input placeholder="Waktu (mis. Agustus 2025)" value={dateLabel} onChange={(e) => setDateLabel(e.target.value)} className={inputCls} />
          <ImageFileInput
            label="File Foto"
            required
            value={imageUrl}
            maxDimension={1920}
            maxChars={680_000}
            defaultAspect="4:3"
            onChange={setImageUrl}
          />
          <select value={span} onChange={(e) => setSpan(e.target.value as GallerySpan)} className={`${inputCls} self-end`}>
            <option value="normal">Ukuran Normal (1 kolom)</option>
            <option value="wide">Lebar (2 kolom)</option>
            <option value="tall">Tinggi (2 baris)</option>
          </select>
        </div>
        <input placeholder="Keterangan momen" value={caption} onChange={(e) => setCaption(e.target.value)} className={inputCls} />
        <button type="submit" disabled={busy} className="rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C]">
          Tambah Foto
        </button>
      </form>
      </AdminCollapsibleForm>

      <div className="divide-y divide-white/8 rounded-xl border border-white/10">
        {gallery.map((g) => (
          <div key={g.id} className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm sm:gap-3 sm:px-4 sm:py-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-white">{g.title}</p>
              <p className="truncate text-xs text-[#A8A6BF]">
                {g.dateLabel || '-'} · {g.span}
              </p>
            </div>
            {canDelete && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteGalleryPhoto(g.id, g.title, adminEmail, adminUid);
                    await onRefresh();
                    notify('ok', 'Foto dihapus.');
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Gagal menghapus.');
                  }
                }}
                aria-label={`Hapus foto ${g.title}`}
                className="rounded-lg border border-white/10 p-2 text-rose-300 hover:bg-rose-500/12"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EventsTab({
  events,
  members = [],
  rsvps = [],
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & { events: EventItem[]; members?: Member[]; rsvps?: RsvpRecord[] }) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(() => events[0]?.id ?? null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startAt) return;
    setBusy(true);
    try {
      await saveEvent(
        {
          title,
          location,
          startAt: safeIsoDate(startAt, 'Waktu mulai acara'),
          endAt: safeIsoDate(endAt || startAt, 'Waktu selesai acara'),
          imageUrl,
          description,
        },
        adminEmail,
        adminUid,
        actorMemberId
      );
      setTitle('');
      setLocation('');
      setStartAt('');
      setEndAt('');
      setImageUrl('');
      setDescription('');
      setFormOpen(false);
      await onRefresh();
      notify('ok', 'Agenda acara ditambahkan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menambah acara.');
    } finally {
      setBusy(false);
    }
  };

  const resolveMemberName = (r: RsvpRecord) => {
    if (r.memberId) {
      const m = members.find((item) => item.id === r.memberId);
      if (m) return m.fullName;
    }
    return r.displayName;
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <AdminCollapsibleForm
        addLabel="Tambah Agenda Acara"
        open={formOpen}
        onToggle={setFormOpen}
      >
      <form onSubmit={handleAdd} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4">
        <p className="text-xs font-semibold text-white">Tambah Agenda Acara</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input required placeholder="Nama acara" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <input required placeholder="Lokasi / Tautan" value={location} onChange={(e) => setLocation(e.target.value)} className={inputCls} />
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Mulai</label>
            <input required type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Selesai</label>
            <input required type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className={inputCls} />
          </div>
        </div>
        <ImageFileInput
          label="Gambar Sampul Acara (opsional)"
          value={imageUrl}
          maxDimension={1920}
          maxChars={680_000}
          defaultAspect="16:9"
          onChange={setImageUrl}
        />
        <textarea rows={2} placeholder="Deskripsi singkat acara" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
        <button type="submit" disabled={busy} className="rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C]">
          Tambah Acara
        </button>
      </form>
      </AdminCollapsibleForm>

      <div className="divide-y divide-white/8 rounded-xl border border-white/10">
        {events.map((ev) => {
          const evRsvps = rsvps.filter((r) => r.eventId === ev.id);
          const isExpanded = expandedEventId === ev.id;
          return (
            <div key={ev.id} className="px-3 py-2.5 text-sm sm:px-4 sm:py-3">
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{ev.title}</p>
                  <p className="truncate text-xs text-[#A8A6BF]">
                    {formatIndonesianDate(ev.startAt, true)} · {ev.location}
                    {canDelete && (
                      <>
                        {' '}·{' '}
                        <span className="tabular-nums text-[#84E7C2]">
                          {evRsvps.length}
                          {members.length > 0 ? `/${members.length}` : ''} hadir
                        </span>
                      </>
                    )}
                  </p>
                </div>
                {canDelete && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedEventId(isExpanded ? null : ev.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                        isExpanded
                          ? 'border-[#84E7C2]/45 bg-[#0CC47E]/14 text-[#BFF6E1]'
                          : 'border-white/12 text-[#E5DFFA] hover:bg-white/10'
                      }`}
                    >
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                      Kehadiran
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteEvent(ev.id, ev.title, adminEmail, adminUid);
                          await onRefresh();
                          notify('ok', 'Acara dihapus.');
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Gagal menghapus.');
                        }
                      }}
                      aria-label={`Hapus acara ${ev.title}`}
                      className="rounded-lg border border-white/10 p-2 text-rose-300 hover:bg-rose-500/12"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {canDelete && isExpanded && (
                <div className="mt-3">
                  <AttendanceListPanel
                    mode="event"
                    registeredMembers={members}
                    entries={evRsvps.map((r) => ({
                      id: r.id,
                      memberId: r.memberId,
                      displayName: resolveMemberName(r),
                      timestamp: r.createdAt,
                      onCancel: async () => {
                        await cancelRsvpByAdmin(r, adminEmail, adminUid);
                        await onRefresh();
                        notify('ok', `Kehadiran ${resolveMemberName(r)} dibatalkan.`);
                      },
                    }))}
                    onCancelError={(msg) => notify('err', msg)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ElectionsTab({
  elections,
  members = [],
  receipts = [],
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & { elections: Election[]; members?: Member[]; receipts?: VoteReceipt[] }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Polling Angkatan');
  const [description, setDescription] = useState('');
  const [startAt, setStartAt] = useState(toLocalDatetimeInput(new Date().toISOString()));
  const [endAt, setEndAt] = useState(toLocalDatetimeInput(new Date(Date.now() + 7 * 86400000).toISOString()));
  const [announceAt, setAnnounceAt] = useState(toLocalDatetimeInput(new Date(Date.now() + 8 * 86400000).toISOString()));
  const [status, setStatus] = useState<'aktif' | 'arsip'>('aktif');
  const [options, setOptions] = useState<ElectionOption[]>([
    { id: 'opt_1', label: '', description: '', imageUrl: '' },
    { id: 'opt_2', label: '', description: '', imageUrl: '' },
  ]);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [expandedElectionId, setExpandedElectionId] = useState<string | null>(() => elections[0]?.id ?? null);

  const resolveVoterName = (rec: VoteReceipt) => {
    if (rec.memberId) {
      const m = members.find((item) => item.id === rec.memberId);
      if (m) return m.fullName;
    }
    return rec.voterDisplayName;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveElection(
        {
          title,
          category,
          description,
          startAt: safeIsoDate(startAt, 'Waktu mulai voting'),
          endAt: safeIsoDate(endAt, 'Waktu tutup voting'),
          announceAt: safeIsoDate(announceAt, 'Waktu pengumuman hasil'),
          status,
          options: options.map((o, i) => ({
            ...o,
            id: o.id || `${slugifyId(o.label)}_${i + 1}`,
          })),
        },
        adminEmail,
        adminUid,
        actorMemberId
      );
      setTitle('');
      setDescription('');
      setOptions([
        { id: 'opt_1', label: '', description: '', imageUrl: '' },
        { id: 'opt_2', label: '', description: '', imageUrl: '' },
      ]);
      setFormOpen(false);
      await onRefresh();
      notify('ok', 'Sesi voting baru berhasil disimpan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal membuat sesi voting.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <AdminCollapsibleForm
        addLabel="Buat Sesi Voting Baru"
        open={formOpen}
        onToggle={setFormOpen}
      >
      <form onSubmit={handleCreate} className="space-y-3.5 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:space-y-4 sm:p-4">
        <p className="text-xs font-semibold text-white">Buat Sesi Voting / Polling Baru</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input required placeholder="Judul sesi voting" value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputCls} sm:col-span-2`} />
          <input required placeholder="Kategori" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
        </div>
        <textarea rows={2} placeholder="Deskripsi singkat sesi voting" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Mulai</label>
            <input required type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Tutup Voting</label>
            <input required type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Waktu Pengumuman</label>
            <input required type="datetime-local" value={announceAt} onChange={(e) => setAnnounceAt(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A6BF]">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as 'aktif' | 'arsip')} className={inputCls}>
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#D8D6E6]">Daftar Opsi Pilihan</span>
            <button
              type="button"
              onClick={() =>
                setOptions((prev) => [
                  ...prev,
                  { id: `opt_${Date.now().toString(36)}`, label: '', description: '', imageUrl: '' },
                ])
              }
              className="text-xs text-[#D3C9F2] hover:underline"
            >
              + Tambah Opsi
            </button>
          </div>
          {options.map((opt, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                required
                placeholder={`Nama opsi ${idx + 1}`}
                value={opt.label}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                  )
                }
                className={inputCls}
              />
              <input
                placeholder="Keterangan (opsional)"
                value={opt.description || ''}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                  )
                }
                className={inputCls}
              />
              <div className="flex items-center gap-2">
                <ImageFileInput
                  className="min-w-0 flex-1"
                  value={opt.imageUrl || ''}
                  maxDimension={640}
                  maxChars={75_000}
                  previewShape="square"
                  defaultAspect="1:1"
                  compact
                  onChange={(next) =>
                    setOptions((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, imageUrl: next } : item))
                    )
                  }
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Hapus opsi ${idx + 1}`}
                    className="rounded-lg border border-white/10 px-2.5 text-rose-300 hover:bg-rose-500/12"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button type="submit" disabled={busy} className="rounded-lg bg-[#D3C9F2] px-5 py-2 text-xs font-semibold text-[#12141C]">
          {busy ? 'Menyimpan...' : 'Simpan Sesi Voting'}
        </button>
      </form>
      </AdminCollapsibleForm>

      <div className="divide-y divide-white/8 rounded-xl border border-white/10">
        {elections.map((el) => {
          const elReceipts = receipts.filter((r) => r.electionId === el.id);
          const isExpanded = expandedElectionId === el.id;
          return (
            <div key={el.id} className="px-3 py-2.5 text-sm sm:px-4 sm:py-3">
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{el.title}</p>
                  <p className="truncate text-xs text-[#A8A6BF]">
                    {el.category} · {el.status}
                    {canDelete && (
                      <>
                        {' '}·{' '}
                        <span className="tabular-nums text-[#84E7C2]">
                          {elReceipts.length}
                          {members.length > 0 ? `/${members.length}` : ''} memilih
                        </span>
                      </>
                    )}
                  </p>
                </div>
                {canDelete && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedElectionId(isExpanded ? null : el.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                        isExpanded
                          ? 'border-[#84E7C2]/45 bg-[#0CC47E]/14 text-[#BFF6E1]'
                          : 'border-white/12 text-[#E5DFFA] hover:bg-white/10'
                      }`}
                    >
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                      Peserta
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteElection(el.id, el.title, adminEmail, adminUid);
                          await onRefresh();
                          notify('ok', 'Sesi voting dihapus.');
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Gagal menghapus.');
                        }
                      }}
                      aria-label={`Hapus sesi ${el.title}`}
                      className="rounded-lg border border-white/10 p-2 text-rose-300 hover:bg-rose-500/12"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {canDelete && isExpanded && (
                <div className="mt-3">
                  <AttendanceListPanel
                    mode="polling"
                    registeredMembers={members}
                    entries={elReceipts.map((rec) => ({
                      id: rec.id,
                      memberId: rec.memberId,
                      displayName: resolveVoterName(rec),
                      timestamp: rec.createdAt,
                      onCancel: async () => {
                        await cancelVoteByAdmin(rec, adminEmail, adminUid);
                        await onRefresh();
                        notify('ok', `Suara ${resolveVoterName(rec)} dibatalkan.`);
                      },
                    }))}
                    onCancelError={(msg) => notify('err', msg)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SUGGESTION_STATUS_LABELS: Record<SuggestionStatus, string> = {
  baru: 'Baru',
  dibaca: 'Sudah Dibaca',
  selesai: 'Selesai',
};

export function SuggestionsTab({
  suggestions,
  adminEmail,
  adminUid,
  onRefresh,
  notify,
}: SharedAdminProps & { suggestions: Suggestion[] }) {
  const [recipientFilter, setRecipientFilter] = useState<'Semua' | SuggestionRecipient>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | SuggestionStatus>('Semua');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = filterSuggestions(suggestions, recipientFilter, statusFilter);

  const handleStatus = async (s: Suggestion, nextStatus: SuggestionStatus) => {
    if (s.status === nextStatus) return;
    setBusyId(s.id);
    try {
      await updateSuggestionStatus(s.id, nextStatus, adminEmail, adminUid, s.senderUid);
      await onRefresh();
      notify('ok', `Status saran diperbarui menjadi ${SUGGESTION_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memperbarui status saran.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (s: Suggestion) => {
    setBusyId(s.id);
    try {
      await deleteSuggestion(s.id, adminEmail, adminUid, s.senderUid);
      setConfirmDeleteId(null);
      await onRefresh();
      notify('ok', 'Saran dihapus dari Kotak Saran.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menghapus saran.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-5">
      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-4">
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 text-[11px] text-[#A8A6BF]">Tujuan:</span>
          {(['Semua', 'Admin', 'Ketua Angkatan'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRecipientFilter(item)}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                recipientFilter === item
                  ? 'bg-[#D3C9F2] text-[#12141C]'
                  : 'border border-white/12 text-[#C8C6DA] hover:bg-white/8'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 text-[11px] text-[#A8A6BF]">Status:</span>
          {(['Semua', 'baru', 'dibaca', 'selesai'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-[#0CC47E]/25 text-[#BFF6E1] border border-[#0CC47E]/45'
                  : 'border border-white/12 text-[#C8C6DA] hover:bg-white/8'
              }`}
            >
              {st === 'Semua' ? 'Semua' : SUGGESTION_STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-[#A8A6BF] sm:text-xs">
        Menampilkan <span className="tabular-nums text-white">{filtered.length}</span> dari{' '}
        <span className="tabular-nums text-white">{suggestions.length}</span> saran masuk. Hanya dapat dibaca oleh admin.
      </p>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#9C99B5]">
          Tidak ada saran yang cocok dengan filter saat ini.
        </p>
      ) : (
        <div className="space-y-2.5 sm:space-y-3">
          {filtered.map((s) => {
            const isConfirming = confirmDeleteId === s.id;
            const isBusy = busyId === s.id;
            const statusTone =
              s.status === 'selesai'
                ? 'text-[#84E7C2]'
                : s.status === 'dibaca'
                  ? 'text-[#B7D5F6]'
                  : 'text-[#E8C58E]';
            return (
              <article
                key={s.id}
                className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:space-y-3 sm:p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-white">
                      {s.senderName || 'Anonim'}
                      <span className="ml-2 font-normal text-[#D3C9F2]">→ {s.recipient}</span>
                      {s.category && (
                        <span className="ml-2 font-normal text-[#A8A6BF]">· {s.category}</span>
                      )}
                    </p>
                    <p className="tabular-nums text-[11px] text-[#9C99B5]">
                      {s.createdAt ? formatIndonesianDate(s.createdAt, true) : '-'}
                      {s.senderUid ? ' · Pengirim tercatat (login)' : ' · Pengirim tamu'}
                    </p>
                  </div>
                  <span className={`font-semibold ${statusTone}`}>
                    {SUGGESTION_STATUS_LABELS[s.status]}
                  </span>
                </div>

                <p className="whitespace-pre-line text-sm leading-relaxed text-[#E9E8F2]">
                  {s.message}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(['baru', 'dibaca', 'selesai'] as SuggestionStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={isBusy || s.status === st}
                        onClick={() => void handleStatus(s, st)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                          s.status === st
                            ? 'border-[#B5A8E5]/50 bg-[#B5A8E5]/15 text-[#E5DFFA]'
                            : 'border-white/12 text-[#C8C6DA] hover:bg-white/10'
                        }`}
                      >
                        {SUGGESTION_STATUS_LABELS[st]}
                      </button>
                    ))}
                  </div>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(s)}
                        className="rounded-lg border border-rose-400/40 bg-rose-500/25 px-2.5 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/35"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#C8C6DA] hover:bg-white/10"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(s.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/12"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Hapus
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AchievementsTab({
  achievements,
  adminEmail,
  adminUid,
  actorMemberId,
  canDelete = true,
  onRefresh,
  notify,
}: SharedAdminProps & { achievements: Achievement[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState(achievements.length + 1);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setYear(String(new Date().getFullYear()));
    setImageUrl('');
    setDescription('');
    setOrder(achievements.length + 1);
    setFormOpen(false);
  };

  const startEdit = (ach: Achievement) => {
    setEditingId(ach.id);
    setTitle(ach.title);
    setYear(ach.year || '');
    setImageUrl(ach.imageUrl || '');
    setDescription(ach.description || '');
    setOrder(ach.order);
    setConfirmDeleteId(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setBusy(true);
    try {
      await saveAchievement(
        { id: editingId || undefined, title, year, imageUrl, description, order },
        adminEmail,
        adminUid,
        actorMemberId
      );
      resetForm();
      await onRefresh();
      notify('ok', editingId ? 'Prestasi diperbarui.' : 'Prestasi baru ditambahkan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan prestasi.');
    } finally {
      setBusy(false);
    }
  };

  const sorted = [...achievements].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return (b.year || '').localeCompare(a.year || '');
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <AdminCollapsibleForm
        addLabel="Tambah Prestasi Baru"
        editLabel="Edit Prestasi Angkatan"
        isEditing={Boolean(editingId)}
        open={formOpen}
        onToggle={setFormOpen}
      >
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-white">
            {editingId ? 'Edit Prestasi Angkatan' : 'Tambah Prestasi Baru'}
          </p>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#C8C6DA] hover:bg-white/10"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            required
            maxLength={140}
            placeholder="Judul prestasi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${inputCls} sm:col-span-2`}
          />
          <input
            maxLength={4}
            pattern="[0-9]{4}"
            placeholder="Tahun (mis. 2024)"
            value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className={`${inputCls} tabular-nums`}
          />
          <input
            type="number"
            min={0}
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            aria-label="Urutan tampil"
            className={`${inputCls} tabular-nums`}
          />
        </div>

        <ImageFileInput
          label="Foto / Poster Prestasi (opsional)"
          value={imageUrl}
          maxDimension={1920}
          maxChars={680_000}
          defaultAspect="4:3"
          onChange={setImageUrl}
        />

        <textarea
          required
          rows={2}
          maxLength={600}
          placeholder="Deskripsi singkat pencapaian..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={inputCls}
        />

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
        >
          {editingId ? 'Simpan Perubahan Prestasi' : 'Tambah Prestasi'}
        </button>
      </form>
      </AdminCollapsibleForm>

      <div className="divide-y divide-white/8 rounded-xl border border-white/10">
        {sorted.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-[#A8A6BF]">Belum ada data prestasi.</p>
        ) : (
          sorted.map((ach) => {
            const isConfirming = confirmDeleteId === ach.id;
            return (
              <div
                key={ach.id}
                className="flex flex-col gap-2.5 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">
                    <span className="mr-2 tabular-nums text-xs text-[#9C99B5]">#{ach.order}</span>
                    {ach.title}
                    {ach.year && (
                      <span className="ml-2 tabular-nums text-xs font-normal text-[#84E7C2]">
                        {ach.year}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[#A8A6BF]">{ach.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(ach)}
                    aria-label={`Edit prestasi ${ach.title}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white hover:bg-white/10"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  {canDelete && (isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await deleteAchievement(ach.id, ach.title, adminEmail, adminUid);
                            if (editingId === ach.id) resetForm();
                            setConfirmDeleteId(null);
                            await onRefresh();
                            notify('ok', 'Prestasi dihapus.');
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Gagal menghapus prestasi.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-lg border border-rose-400/40 bg-rose-500/25 px-2.5 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/35"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-[#C8C6DA] hover:bg-white/10"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(ach.id)}
                      aria-label={`Hapus prestasi ${ach.title}`}
                      className="rounded-lg border border-white/10 p-2 text-rose-300 hover:bg-rose-500/12"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
