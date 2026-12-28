import { memo, useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { AppearanceSettings, Member, SiteCopySettings, SiteSettings, SocialSettings } from '../types';
import { computeCohortStats, getVisibleSocialCards, sanitizeImageUrl } from '../utils/yearbook';

interface AboutAndSocialSectionProps {
  settings: SiteSettings;
  copy: SiteCopySettings;
  appearance: AppearanceSettings;
  social: SocialSettings;
  members: Member[];
}

function SocialGlyph({ platform }: { platform: 'instagram' | 'spotify' | 'youtube' }) {
  if (platform === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-white md:h-7 md:w-7" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (platform === 'spotify') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#84E7C2] md:h-7 md:w-7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M7.5 9.8c3.1-1 6.7-.8 9.4.8" />
        <path d="M8.3 13c2.5-.7 5.4-.5 7.6.7" />
        <path d="M9.3 16c1.8-.4 3.8-.3 5.4.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F59BA8] md:h-7 md:w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
      <path d="M10.2 9.4l4.8 2.6-4.8 2.6V9.4z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function SocialCardPreview({ imageUrl, alt }: { imageUrl: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageUrl(imageUrl);

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  if (!safeSrc || failed) return null;

  return (
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

export const AboutAndSocialSection = memo(function AboutAndSocialSection({
  settings,
  copy,
  appearance,
  social,
  members,
}: AboutAndSocialSectionProps) {
  const [bannerFailed, setBannerFailed] = useState(false);
  const bannerSrc = sanitizeImageUrl(appearance.aboutBannerImageUrl || '');
  const showBannerImg = Boolean(bannerSrc) && !bannerFailed;

  useEffect(() => {
    setBannerFailed(false);
  }, [bannerSrc]);

  const stats = computeCohortStats(members, settings);
  const socialCards = getVisibleSocialCards(social);

  return (
    <section id="tentang" className="relative z-10 py-12 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered Heading & Description */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#B5A8E5] sm:text-xs">
            {copy.aboutKicker || 'Mengenal Lebih Dekat'}
          </p>
          <h2 className="mt-1.5 font-serif-italic text-3xl font-medium tracking-tight text-white sm:mt-2 sm:text-5xl">
            {copy.aboutTitlePrefix || 'Tentang'} {settings.batchName || 'Atmosfer'}
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-[#D0CEE0] [text-wrap:balance] sm:mt-4 sm:text-base">
            {settings.aboutDescription ||
              'Atmosfer adalah ruang arsip digital bersama yang merangkum wajah, jejak karya, perjalanan karier, serta agenda reuni kami sejak tahun pertama melangkah bersama.'}
          </p>
        </div>

        {/* Full-Width Photo Banner with Dark Overlay & 3 Statistics */}
        <div
          data-testid="about-stats-banner"
          className="relative mt-6 overflow-hidden rounded-2xl border border-white/12 sm:mt-12 sm:rounded-3xl"
        >
          <div className="absolute inset-0">
            {showBannerImg ? (
              <img
                src={bannerSrc}
                alt={`Banner foto angkatan ${settings.batchName}`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div
                aria-hidden="true"
                className="h-full w-full"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(181,168,229,0.22) 0%, rgba(18,20,28,0.92) 48%, rgba(46,79,214,0.28) 100%)',
                }}
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#12141C]/78"
            />
          </div>

          <dl className="relative z-10 grid grid-cols-3 divide-x divide-white/12 px-2 py-5 text-center sm:px-10 sm:py-14">
            <div className="px-2 sm:px-6">
              <dd className="text-2xl font-bold tabular-nums tracking-tight text-white sm:text-5xl lg:text-6xl">
                {stats.male}
              </dd>
              <dt className="mt-1 truncate text-[11px] font-medium tracking-[0.06em] text-[#B7D5F6] sm:mt-2 sm:text-xs sm:tracking-[0.12em]">
                {copy.statMaleLabel || 'Banin'}
              </dt>
            </div>
            <div className="px-2 sm:px-6">
              <dd className="text-2xl font-bold tabular-nums tracking-tight text-white sm:text-5xl lg:text-6xl">
                {stats.total}
              </dd>
              <dt className="mt-1 truncate text-[11px] font-medium tracking-[0.06em] text-[#D3C9F2] sm:mt-2 sm:text-xs sm:tracking-[0.12em]">
                {copy.statTotalLabel || 'Total Anggota'}
              </dt>
            </div>
            <div className="px-2 sm:px-6">
              <dd className="text-2xl font-bold tabular-nums tracking-tight text-white sm:text-5xl lg:text-6xl">
                {stats.female}
              </dd>
              <dt className="mt-1 truncate text-[11px] font-medium tracking-[0.06em] text-[#84E7C2] sm:mt-2 sm:text-xs sm:tracking-[0.12em]">
                {copy.statFemaleLabel || 'Banat'}
              </dt>
            </div>
          </dl>
        </div>

        {/* Optional Glassmorphism Social Media Cards */}
        {socialCards.length > 0 && (
          <div
            className={`mt-6 grid sm:mt-10 md:mt-12 ${
              socialCards.length === 1
                ? 'mx-auto max-w-sm grid-cols-1'
                : socialCards.length === 2
                ? 'grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 md:gap-5'
                : 'grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4 md:gap-5'
            }`}
            data-testid="social-cards"
          >
            {socialCards.map((card) => (
              <a
                key={card.key}
                href={card.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex min-h-[68px] min-w-0 flex-row items-center overflow-hidden rounded-xl border border-white/14 bg-[#151824]/90 px-3.5 py-3 text-left transition-colors duration-150 hover:border-[#B5A8E5]/50 sm:min-h-[190px] sm:flex-col sm:justify-center sm:rounded-2xl sm:p-6 sm:text-center md:min-h-[210px]"
              >
                {card.imageUrl && (
                  <div className="absolute inset-0 opacity-28 transition-opacity duration-200 group-hover:opacity-40">
                    <SocialCardPreview
                      imageUrl={card.imageUrl}
                      alt={`Pratinjau ${card.platform} ${settings.batchName}`}
                    />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#12141C]/86 via-[#12141C]/74 to-[#12141C]/88 sm:bg-gradient-to-b sm:from-[#12141C]/55 sm:via-[#12141C]/72 sm:to-[#12141C]/90"
                />

                <div className="relative z-10 flex w-full min-w-0 flex-row items-center gap-3 sm:flex-col sm:gap-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#12141C]/80 md:h-14 md:w-14 md:rounded-2xl">
                    <SocialGlyph platform={card.key} />
                  </div>
                  <div className="min-w-0 flex-1 sm:mt-4 sm:flex-none">
                    <h3 className="truncate text-sm font-semibold leading-tight text-white md:text-lg">
                      {card.platform}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-[#C8C6DA] md:mt-1 md:text-xs">
                      {card.label}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[#D3C9F2] group-hover:text-white sm:mt-4 sm:gap-1 sm:text-xs">
                    Kunjungi
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
});
