import { memo, useEffect, useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import type { Achievement, SiteCopySettings } from '../types';
import { paginateItems } from '../utils/yearbook';
import { SmartImage } from './SmartImage';
import { PaginationControls } from './PaginationControls';

interface PrestasiSectionProps {
  achievements: Achievement[];
  copy?: SiteCopySettings;
}

const ACHIEVEMENTS_PER_PAGE = 6;

export const PrestasiSection = memo(function PrestasiSection({ achievements, copy }: PrestasiSectionProps) {
  const [page, setPage] = useState(1);

  const sorted = useMemo(
    () =>
      [...achievements].sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return (b.year || '').localeCompare(a.year || '');
      }),
    [achievements]
  );

  const paginated = useMemo(
    () => paginateItems(sorted, page, ACHIEVEMENTS_PER_PAGE),
    [sorted, page]
  );

  useEffect(() => {
    if (page > paginated.totalPages) {
      setPage(paginated.totalPages);
    }
  }, [page, paginated.totalPages]);

  return (
    <section id="prestasi" className="relative z-10 py-14 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-12">
          <p className="text-xs font-medium tracking-[0.14em] text-[#84E7C2]">
            {copy?.prestasiKicker || 'Jejak Pencapaian'}
          </p>
          <h2 className="mt-2 font-serif-italic text-4xl font-medium tracking-tight text-white sm:text-5xl">
            {copy?.prestasiTitle || 'Prestasi'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#C4C2D6] sm:text-base">
            {copy?.prestasiSubtitle ||
              'Berbagai penghargaan, karya kolaboratif, dan langkah bermakna yang pernah ditorehkan bersama.'}
          </p>
        </div>

        {sorted.length === 0 ? (
          <div className="panel-surface rounded-2xl px-6 py-12 text-center">
            <p className="text-sm text-[#C4C2D6]">Belum ada catatan prestasi tersimpan.</p>
          </div>
        ) : (
          <>
            <div
              key={paginated.currentPage}
              data-testid="achievements-grid"
              className="animate-tab-fade grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3"
            >
              {paginated.items.map((item) => (
                <article
                  key={item.id}
                  className="panel-surface flex flex-col overflow-hidden rounded-xl transition-colors duration-150 hover:border-[#0CC47E]/40 sm:rounded-2xl"
                >
                  {item.imageUrl ? (
                    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 sm:aspect-[16/9]">
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.title}
                        fallbackLabel={item.title}
                        className="h-full w-full"
                        imgClassName="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-24 w-full items-center justify-center border-b border-white/10 bg-gradient-to-br from-[#0CC47E]/14 via-[#12141C] to-[#B5A8E5]/16 sm:h-36">
                      <Award className="h-6 w-6 text-[#84E7C2]/80 sm:h-9 sm:w-9" aria-hidden="true" />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-3 sm:p-6">
                    {item.year && (
                      <p className="text-[11px] font-medium tabular-nums text-[#84E7C2] sm:text-xs">
                        {item.year}
                      </p>
                    )}
                    <h3 className="mt-1 line-clamp-2 text-xs font-bold leading-snug text-white sm:mt-1.5 sm:line-clamp-none sm:text-lg">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[#C8C6DA] sm:mt-2.5 sm:line-clamp-none sm:text-sm">
                        {item.description}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>

            <PaginationControls
              currentPage={paginated.currentPage}
              totalPages={paginated.totalPages}
              onPageChange={setPage}
              ariaLabel="Pagination prestasi"
            />
          </>
        )}
      </div>
    </section>
  );
});
