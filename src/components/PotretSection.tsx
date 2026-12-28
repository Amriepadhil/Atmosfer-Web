import { memo, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import type { GalleryPhoto, SiteCopySettings } from '../types';
import { paginateItems, sanitizeImageUrl } from '../utils/yearbook';
import { SmartImage } from './SmartImage';
import { PaginationControls } from './PaginationControls';

interface PotretSectionProps {
  photos: GalleryPhoto[];
  copy?: SiteCopySettings;
}

const GALLERY_PER_PAGE = 6;

export const PotretSection = memo(function PotretSection({ photos, copy }: PotretSectionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [page, setPage] = useState(1);

  const paginated = useMemo(
    () => paginateItems(photos, page, GALLERY_PER_PAGE),
    [photos, page]
  );

  useEffect(() => {
    if (page > paginated.totalPages) {
      setPage(paginated.totalPages);
    }
  }, [page, paginated.totalPages]);

  useEffect(() => {
    if (activeIndex !== null && (photos.length === 0 || activeIndex >= photos.length)) {
      setActiveIndex(null);
    }
  }, [activeIndex, photos.length]);

  const activePhoto = activeIndex !== null ? photos[activeIndex] : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % photos.length));
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev === null ? null : (prev - 1 + photos.length) % photos.length));
      }
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIndex, photos.length]);

  const pageOffset = (paginated.currentPage - 1) * GALLERY_PER_PAGE;

  return (
    <section id="gallery" className="relative z-10 py-14 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-12">
          <p className="text-xs font-medium tracking-[0.14em] text-[#B5A8E5]">
            {copy?.galleryKicker || 'Arsip Dokumentasi'}
          </p>
          <h2 className="mt-2 font-serif-italic text-4xl font-medium tracking-tight text-white sm:text-5xl">
            {copy?.galleryTitle || 'Gallery'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#C4C2D6] sm:text-base">
            {copy?.gallerySubtitle ||
              'Kepingan momen lintas tahun yang kami bingkai ulang. Klik salah satu potret untuk melihat tampilan penuh.'}
          </p>
        </div>

        {photos.length === 0 ? (
          <div className="panel-surface rounded-2xl px-6 py-12 text-center">
            <p className="text-sm text-[#C4C2D6]">Belum ada foto di galeri.</p>
          </div>
        ) : (
          <>
            {/* Compact 2-column on mobile, 3x2 Uniform Gallery Grid on desktop */}
            <div
              key={paginated.currentPage}
              data-testid="gallery-grid"
              className="animate-tab-fade grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3"
            >
              {paginated.items.map((photo, localIdx) => {
                const globalIndex = pageOffset + localIdx;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActiveIndex(globalIndex)}
                    className="group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-xl border border-white/14 bg-[#12141C]/80 text-left transition-colors duration-150 hover:border-[#B5A8E5]/45 sm:aspect-[16/10] sm:rounded-2xl"
                    aria-label={`Buka foto ${photo.title}`}
                  >
                    <div className="absolute inset-0">
                      <SmartImage
                        src={photo.imageUrl}
                        alt={photo.title}
                        fallbackLabel={photo.title}
                        className="h-full w-full"
                        imgClassName="h-full w-full object-cover"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#12141C]/92 via-[#12141C]/28 to-transparent"
                      />
                    </div>

                    <div className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg border border-white/20 bg-[#12141C]/78 text-white/90 opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:right-3.5 sm:top-3.5 sm:h-9 sm:w-9 sm:rounded-xl">
                      <Expand className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </div>

                    <div className="relative z-10 p-2.5 sm:p-5">
                      <p className="truncate text-[11px] text-[#D3C9F2]">{photo.dateLabel}</p>
                      <h3 className="mt-0.5 line-clamp-1 font-serif-italic text-sm font-medium leading-tight text-white sm:mt-1 sm:line-clamp-none sm:text-xl">
                        {photo.title}
                      </h3>
                      {photo.caption && (
                        <p className="hidden text-xs leading-relaxed text-[#D8D6E6] sm:mt-1 sm:line-clamp-2 sm:block">
                          {photo.caption}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <PaginationControls
              currentPage={paginated.currentPage}
              totalPages={paginated.totalPages}
              onPageChange={setPage}
              ariaLabel="Pagination galeri"
            />
          </>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {activePhoto && activeIndex !== null &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Tampilan penuh ${activePhoto.title}`}
            className="fixed inset-0 z-[100] flex flex-col bg-[#0A0B10]/97"
            onClick={() => setActiveIndex(null)}
          >
            <div className="flex items-center justify-between px-4 py-4 sm:px-8" onClick={(e) => e.stopPropagation()}>
              <p className="text-xs tabular-nums text-[#B9B6CE]">
                {activeIndex + 1} / {photos.length}
                <span className="mx-2 text-white/30">·</span>
                {activePhoto.dateLabel}
              </p>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Tutup lightbox"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/8 text-white transition-colors hover:bg-white/16"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="relative flex flex-1 items-center justify-center px-4 sm:px-14"
              onClick={(e) => e.stopPropagation()}
            >
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex - 1 + photos.length) % photos.length)}
                  aria-label="Foto sebelumnya"
                  className="absolute left-3 sm:left-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-[#12141C]/80 text-white transition-colors hover:bg-white/15"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <div className="animate-modal-settle flex max-h-[68vh] max-w-5xl items-center justify-center overflow-hidden rounded-xl border border-white/12">
                <img
                  src={sanitizeImageUrl(activePhoto.imageUrl)}
                  alt={activePhoto.title}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="max-h-[68vh] w-auto object-contain"
                />
              </div>

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex + 1) % photos.length)}
                  aria-label="Foto berikutnya"
                  className="absolute right-3 sm:right-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-[#12141C]/80 text-white transition-colors hover:bg-white/15"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            <div
              className="mx-auto w-full max-w-3xl px-6 pb-8 pt-4 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-serif-italic text-2xl text-white sm:text-3xl">
                {activePhoto.title}
              </h3>
              {activePhoto.caption && (
                <p className="mt-2 text-sm leading-relaxed text-[#D0CEE0]">
                  {activePhoto.caption}
                </p>
              )}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
});
