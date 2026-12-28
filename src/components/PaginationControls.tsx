import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  ariaLabel?: string;
}

export function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
  ariaLabel = 'Navigasi halaman',
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label={ariaLabel}
      className="mt-10 flex flex-wrap items-center justify-center gap-2"
    >
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        aria-label="Halaman sebelumnya"
        className="inline-flex h-10 items-center gap-1 rounded-xl border border-white/14 bg-[#12141C]/75 px-3.5 text-xs font-medium text-[#E5E3F2] whitespace-nowrap shrink-0 transition-colors hover:border-[#B5A8E5]/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Prev
      </button>

      {pages.map((page) => {
        const active = page === currentPage;
        return (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-label={`Halaman ${page}`}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'bg-[#D3C9F2] text-[#12141C]'
                : 'border border-white/12 bg-[#12141C]/70 text-[#C8C6DA] hover:border-[#B5A8E5]/45 hover:text-white'
            }`}
          >
            {page}
          </button>
        );
      })}

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        aria-label="Halaman berikutnya"
        className="inline-flex h-10 items-center gap-1 rounded-xl border border-white/14 bg-[#12141C]/75 px-3.5 text-xs font-medium text-[#E5E3F2] whitespace-nowrap shrink-0 transition-colors hover:border-[#B5A8E5]/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </nav>
  );
}
