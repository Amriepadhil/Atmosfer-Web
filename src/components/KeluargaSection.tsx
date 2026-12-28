import { memo, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { Member, Officer, OfficerDivision, SiteCopySettings } from '../types';
import {
  buildOfficerTree,
  filterMembers,
  flattenOfficerTree,
  getOfficerAkarLabel,
  MAX_DIVISION_CHAIRS,
  normalizeChairOfficers,
  paginateItems,
  partitionOfficersByDivision,
  sortMembersAlphabetically,
  type OfficerTreeNode,
} from '../utils/yearbook';
import { SmartImage } from './SmartImage';
import { PaginationControls } from './PaginationControls';

interface KeluargaSectionProps {
  members: Member[];
  officers: Officer[];
  copy?: SiteCopySettings;
}

const MEMBERS_PER_PAGE = 12;

function getTierAccent(depth: number): {
  roleClass: string;
  ribbonClass: string;
  borderClass: string;
  selectedClass: string;
  lineBg: string;
} {
  if (depth <= 0) {
    return {
      roleClass: 'text-[#D3C9F2]',
      ribbonClass: 'bg-[#B5A8E5]/24 border-[#B5A8E5]/35 text-[#F1EDFD]',
      borderClass: 'border-[#B5A8E5]/48',
      selectedClass: 'border-[#D3C9F2] ring-1 ring-[#D3C9F2]/40',
      lineBg: 'bg-[#B5A8E5]/65',
    };
  }
  if (depth === 1) {
    return {
      roleClass: 'text-[#84E7C2]',
      ribbonClass: 'bg-[#84E7C2]/20 border-[#84E7C2]/32 text-[#DCFBEF]',
      borderClass: 'border-[#84E7C2]/36',
      selectedClass: 'border-[#84E7C2] ring-1 ring-[#84E7C2]/40',
      lineBg: 'bg-[#84E7C2]/55',
    };
  }
  if (depth === 2) {
    return {
      roleClass: 'text-[#7EA7E8]',
      ribbonClass: 'bg-[#7EA7E8]/22 border-[#7EA7E8]/35 text-[#E0ECFD]',
      borderClass: 'border-[#7EA7E8]/36',
      selectedClass: 'border-[#7EA7E8] ring-1 ring-[#7EA7E8]/40',
      lineBg: 'bg-[#7EA7E8]/55',
    };
  }
  return {
    roleClass: 'text-[#C8C6DA]',
    ribbonClass: 'bg-white/10 border-white/16 text-[#E5E3F2]',
    borderClass: 'border-white/18',
    selectedClass: 'border-[#D3C9F2]',
    lineBg: 'bg-white/30',
  };
}

function RibbonOfficerCard({
  node,
  isSelected,
  isInSelectedChain,
  hasChildren,
  isCollapsed,
  onSelect,
  onToggleCollapse,
}: {
  node: OfficerTreeNode;
  isSelected: boolean;
  isInSelectedChain: boolean;
  hasChildren: boolean;
  isCollapsed: boolean;
  onSelect: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
}) {
  const accent = getTierAccent(node.depth);
  const directCount = node.children.length;
  const widthClass =
    node.depth <= 0 ? 'w-[228px]' : node.depth === 1 ? 'w-[214px]' : 'w-[200px]';

  return (
    <div className="relative flex flex-col items-center">
      <button
        type="button"
        onClick={() => onSelect(node.officer.id)}
        aria-pressed={isSelected}
        className={`group flex ${widthClass} items-stretch overflow-hidden rounded-xl border bg-[#151824]/96 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3C9F2] ${
          isSelected
            ? accent.selectedClass
            : isInSelectedChain
            ? 'border-[#D3C9F2]/65'
            : `${accent.borderClass} hover:border-white/40`
        }`}
      >
        {/* Left portrait photo frame */}
        <div className="flex w-[64px] shrink-0 items-center justify-center border-r border-white/10 bg-[#0E1018]/90 p-1.5">
          <SmartImage
            src={node.officer.photoUrl}
            alt={`Foto ${node.officer.name}`}
            fallbackLabel={node.officer.name}
            variant="portrait"
            className="h-[60px] w-[50px] shrink-0 rounded-md border border-white/18"
            imgClassName="h-full w-full object-cover object-top"
          />
        </div>

        {/* Right colored role ribbon + name body */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className={`border-b px-2.5 py-1.5 ${accent.ribbonClass}`}>
            <p className="truncate text-[10.5px] font-semibold leading-tight">
              {node.officer.role}
            </p>
          </div>
          <div className="flex flex-1 flex-col justify-center px-2.5 py-2">
            <h4 className="line-clamp-2 text-[13px] font-bold leading-tight text-white">
              {node.officer.name}
            </h4>
            <p className="mt-1 truncate text-[10px] tabular-nums text-[#9C99B5]">
              {node.officer.period}
              {hasChildren && onToggleCollapse && (
                <span className="ml-1.5 text-[#C8C6DA]">· {directCount} divisi</span>
              )}
            </p>
          </div>
        </div>
      </button>

      {hasChildren && onToggleCollapse && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.officer.id);
          }}
          aria-expanded={!isCollapsed}
          aria-label={`${isCollapsed ? 'Tampilkan' : 'Sembunyikan'} divisi ${node.officer.name}`}
          className="absolute -bottom-2.5 z-10 inline-flex h-5 items-center gap-0.5 rounded-full border border-white/22 bg-[#181B26] px-1.5 text-[9.5px] font-medium tabular-nums text-[#E5E3F2] transition-colors hover:border-[#D3C9F2]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3C9F2]"
        >
          {isCollapsed ? (
            <>
              <Plus className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{directCount}</span>
            </>
          ) : (
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function DesktopDivisionBranch({
  node,
  collapsedIds,
  selectedId,
  selectedChainIds,
  onSelect,
  onToggleCollapse,
}: {
  node: OfficerTreeNode;
  collapsedIds: Set<string>;
  selectedId: string | null;
  selectedChainIds: Set<string>;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isCollapsed = collapsedIds.has(node.officer.id);
  const showChildren = hasChildren && !isCollapsed;

  return (
    <div className="flex flex-col items-center">
      <RibbonOfficerCard
        node={node}
        isSelected={selectedId === node.officer.id}
        isInSelectedChain={selectedChainIds.has(node.officer.id)}
        hasChildren={hasChildren}
        isCollapsed={isCollapsed}
        onSelect={onSelect}
        onToggleCollapse={onToggleCollapse}
      />

      {showChildren && (
        <>
          <div aria-hidden="true" className="mt-2.5 h-5 w-px bg-[#84E7C2]/50" />

          <div className="flex items-start justify-center">
            {node.children.map((child, idx) => {
              const isOnly = node.children.length === 1;
              const isFirst = idx === 0;
              const isLast = idx === node.children.length - 1;
              return (
                <div key={child.officer.id} className="relative flex flex-col items-center px-2.5">
                  {!isOnly && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-0 h-px bg-[#84E7C2]/50 ${
                        isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                      }`}
                    />
                  )}
                  <div aria-hidden="true" className="h-5 w-px bg-[#84E7C2]/50" />
                  <DesktopDivisionBranch
                    node={child}
                    collapsedIds={collapsedIds}
                    selectedId={selectedId}
                    selectedChainIds={selectedChainIds}
                    onSelect={onSelect}
                    onToggleCollapse={onToggleCollapse}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function MobileRibbonCard({
  node,
  isSelected,
  isInSelectedChain,
  hasChildren,
  isCollapsed,
  compact,
  onSelect,
  onToggleCollapse,
}: {
  node: OfficerTreeNode;
  isSelected: boolean;
  isInSelectedChain: boolean;
  hasChildren?: boolean;
  isCollapsed?: boolean;
  compact?: boolean;
  onSelect: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
}) {
  const accent = getTierAccent(node.depth);

  return (
    <div className="relative flex w-full flex-col items-center">
      <button
        type="button"
        onClick={() => onSelect(node.officer.id)}
        aria-pressed={isSelected}
        className={`flex w-full flex-col overflow-hidden rounded-lg border bg-[#151824]/94 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3C9F2] ${
          isSelected
            ? accent.selectedClass
            : isInSelectedChain
            ? 'border-[#D3C9F2]/65'
            : accent.borderClass
        }`}
      >
        <div className={`border-b px-1 py-1 ${accent.ribbonClass}`}>
          <p className={`truncate font-semibold leading-tight ${compact ? 'text-[9.5px]' : 'text-[10.5px]'}`}>
            {node.officer.role}
          </p>
        </div>
        <div className={`flex flex-col items-center ${compact ? 'px-1 py-1.5' : 'px-1.5 py-2'}`}>
          <SmartImage
            src={node.officer.photoUrl}
            alt={`Foto ${node.officer.name}`}
            fallbackLabel={node.officer.name}
            variant="portrait"
            className={`shrink-0 rounded-md border border-white/18 ${
              compact ? 'h-9 w-8' : 'h-11 w-10'
            }`}
            imgClassName="h-full w-full object-cover object-top"
          />
          <h4
            className={`mt-1 line-clamp-2 w-full break-words font-bold leading-tight text-white ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            {node.officer.name}
          </h4>
        </div>
      </button>

      {hasChildren && onToggleCollapse && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.officer.id);
          }}
          aria-expanded={!isCollapsed}
          aria-label={`${isCollapsed ? 'Tampilkan' : 'Sembunyikan'} divisi ${node.officer.name}`}
          className="absolute -bottom-2.5 z-10 inline-flex h-5 items-center gap-0.5 rounded-full border border-white/22 bg-[#181B26] px-1.5 text-[9.5px] font-medium tabular-nums text-[#E5E3F2]"
        >
          {isCollapsed ? (
            <>
              <Plus className="h-2 w-2" aria-hidden="true" />
              <span>{node.children.length}</span>
            </>
          ) : (
            <ChevronDown className="h-2.5 w-2.5" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function MobileDivisionBranch({
  node,
  collapsedIds,
  selectedId,
  selectedChainIds,
  compact,
  onSelect,
  onToggleCollapse,
}: {
  node: OfficerTreeNode;
  collapsedIds: Set<string>;
  selectedId: string | null;
  selectedChainIds: Set<string>;
  compact?: boolean;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isCollapsed = collapsedIds.has(node.officer.id);
  const showChildren = hasChildren && !isCollapsed;

  return (
    <div className="flex w-full flex-col items-center">
      <MobileRibbonCard
        node={node}
        isSelected={selectedId === node.officer.id}
        isInSelectedChain={selectedChainIds.has(node.officer.id)}
        hasChildren={hasChildren}
        isCollapsed={isCollapsed}
        compact={compact}
        onSelect={onSelect}
        onToggleCollapse={onToggleCollapse}
      />

      {showChildren && (
        <div className="mt-2 flex w-full flex-col items-center">
          <div aria-hidden="true" className="h-3 w-px bg-[#84E7C2]/50" />
          <div className="w-full space-y-2">
            {node.children.map((child, idx) => (
              <div key={child.officer.id} className="flex w-full flex-col items-center">
                {idx > 0 && <div aria-hidden="true" className="mb-2 -mt-2 h-2.5 w-px bg-[#84E7C2]/45" />}
                <MobileDivisionBranch
                  node={child}
                  collapsedIds={collapsedIds}
                  selectedId={selectedId}
                  selectedChainIds={selectedChainIds}
                  compact={compact}
                  onSelect={onSelect}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const StrukturSection = memo(function StrukturSection({
  officers,
  copy,
}: {
  officers: Officer[];
  copy?: SiteCopySettings;
}) {
  const [activeDivision, setActiveDivision] = useState<OfficerDivision>('banin');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const normalizedOfficers = useMemo(() => normalizeChairOfficers(officers), [officers]);

  const { banin, banat } = useMemo(
    () => partitionOfficersByDivision(normalizedOfficers),
    [normalizedOfficers]
  );

  const baninRoots = useMemo(() => buildOfficerTree(banin), [banin]);
  const banatRoots = useMemo(() => buildOfficerTree(banat), [banat]);

  const baninLabel = copy?.strukturBaninLabel || 'Banin';
  const banatLabel = copy?.strukturBanatLabel || 'Banat';
  const currentRoots = activeDivision === 'banat' ? banatRoots : baninRoots;
  const currentLabel = activeDivision === 'banat' ? banatLabel : baninLabel;
  const visibleRoots = currentRoots.slice(0, MAX_DIVISION_CHAIRS);
  const overflowRoots = currentRoots.slice(MAX_DIVISION_CHAIRS);
  // Pool divisions beneath the unified collector line so Ketua & Wakil connect into one shared trunk
  const divisionRoots = useMemo(
    () => [...visibleRoots.flatMap((root) => root.children), ...overflowRoots],
    [visibleRoots, overflowRoots]
  );
  const flatItems = useMemo(() => flattenOfficerTree(currentRoots), [currentRoots]);

  const selectedEntry = useMemo(
    () => flatItems.find((item) => item.officer.id === selectedId) || null,
    [flatItems, selectedId]
  );

  const directChildrenOfSelected = useMemo(
    () => (selectedEntry ? flatItems.filter((item) => item.parent?.id === selectedEntry.officer.id) : []),
    [flatItems, selectedEntry]
  );

  const selectedChainIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedEntry) return set;
    const byId = new Map(flatItems.map((i) => [i.officer.id, i]));
    // Ancestors
    let cursor: typeof selectedEntry | undefined = selectedEntry;
    while (cursor) {
      set.add(cursor.officer.id);
      cursor = cursor.parent ? byId.get(cursor.parent.id) : undefined;
    }
    // Direct sub-divisions
    for (const child of directChildrenOfSelected) {
      set.add(child.officer.id);
    }
    return set;
  }, [flatItems, selectedEntry, directChildrenOfSelected]);

  useEffect(() => {
    setSelectedId(null);
    setCollapsedIds(new Set());
  }, [activeDivision]);

  if (normalizedOfficers.length === 0) return null;

  const hasDivisions = divisionRoots.length > 0;

  const handleToggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectOfficer = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  return (
    <section id="struktur" className="relative z-10 py-14 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" data-testid="officers-tree">
        <div className="mx-auto mb-6 max-w-2xl text-center sm:mb-8">
          <p className="text-xs font-medium tracking-[0.14em] text-[#7EA7E8]">
            {copy?.strukturKicker || 'Koordinasi Angkatan'}
          </p>
          <h2 className="mt-2 font-serif-italic text-4xl font-medium tracking-tight text-white sm:text-5xl">
            {copy?.strukturTitle || 'Struktur Pengurus'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#C4C2D6] sm:text-base">
            {copy?.strukturSubtitle ||
              'Bagan hierarki kepengurusan Banin dan Banat dengan Ketua dan Wakil terpilih sesuai hasil pemilihan.'}
          </p>

          {/* Segmented Tab: Banin | Banat */}
          <div
            role="tablist"
            aria-label="Divisi struktur pengurus"
            className="mt-5 inline-flex items-center gap-1 rounded-xl border border-white/12 bg-[#151824]/92 p-1 sm:mt-7"
          >
            {(
              [
                { key: 'banin', label: baninLabel, count: banin.length },
                { key: 'banat', label: banatLabel, count: banat.length },
              ] as const
            ).map((tab) => {
              const isActive = activeDivision === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`officers-tab-${tab.key}`}
                  onClick={() => setActiveDivision(tab.key)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                    isActive
                      ? 'bg-[#D3C9F2] text-[#12141C]'
                      : 'text-[#C8C6DA] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive ? 'text-[#12141C]/75' : 'text-[#8E8BA6]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div key={activeDivision} className="animate-tab-fade">
          {currentRoots.length === 0 ? (
            <div className="panel-surface mx-auto max-w-md rounded-2xl px-6 py-10 text-center">
              <p className="text-sm text-[#C4C2D6]">
                Belum ada data pengurus {currentLabel}.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop: Classic Top-to-Bottom Org Chart (Root -> Connected Chairs Hub -> Single Trunk -> Divisions) */}
              <div className="hidden overflow-x-auto pb-6 md:block">
                <div className="mx-auto flex w-max min-w-full flex-col items-center px-4">
                  {/* Top Root Box */}
                  <div className="flex flex-col items-center">
                    <div className="overflow-hidden rounded-xl border border-[#B5A8E5]/55 bg-[#181B29]/95 px-7 py-2.5 text-center">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#D3C9F2]">
                        Struktur Kepengurusan {currentLabel}
                      </p>
                    </div>
                    <div aria-hidden="true" className="h-6 w-px bg-[#B5A8E5]/65" />
                  </div>

                  {/* Collective Ketua & Wakil Row (connected from above AND rejoined into one collector line below) */}
                  <div className="flex items-stretch justify-center">
                    {visibleRoots.map((root, idx) => {
                      const isOnly = visibleRoots.length === 1;
                      const isFirst = idx === 0;
                      const isLast = idx === visibleRoots.length - 1;
                      const showCollector = hasDivisions;
                      return (
                        <div key={root.officer.id} className="relative flex flex-col items-center px-3.5">
                          {/* Top horizontal connector joining chairs to root */}
                          {!isOnly && (
                            <div
                              aria-hidden="true"
                              className={`pointer-events-none absolute top-0 h-px bg-[#B5A8E5]/65 ${
                                isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                              }`}
                            />
                          )}
                          <div aria-hidden="true" className="h-5 w-px bg-[#B5A8E5]/65" />

                          <div className="flex flex-1 items-center">
                            <RibbonOfficerCard
                              node={root}
                              isSelected={selectedId === root.officer.id}
                              isInSelectedChain={selectedChainIds.has(root.officer.id)}
                              hasChildren={false}
                              isCollapsed={false}
                              onSelect={handleSelectOfficer}
                            />
                          </div>

                          {/* Bottom collector stem + horizontal bar uniting all 3 chairs */}
                          {showCollector && (
                            <>
                              <div aria-hidden="true" className="h-5 w-px bg-[#B5A8E5]/65" />
                              {!isOnly && (
                                <div
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute bottom-0 h-px bg-[#B5A8E5]/65 ${
                                    isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                                  }`}
                                />
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Single Shared Trunk Dropping to Divisions Row */}
                  {hasDivisions && (
                    <>
                      <div aria-hidden="true" className="h-7 w-px bg-[#B5A8E5]/65" />
                      <div className="flex items-start justify-center">
                        {divisionRoots.map((divNode, idx) => {
                          const isOnly = divisionRoots.length === 1;
                          const isFirst = idx === 0;
                          const isLast = idx === divisionRoots.length - 1;
                          return (
                            <div key={divNode.officer.id} className="relative flex flex-col items-center px-3">
                              {!isOnly && (
                                <div
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute top-0 h-px bg-[#84E7C2]/55 ${
                                    isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                                  }`}
                                />
                              )}
                              <div aria-hidden="true" className="h-5 w-px bg-[#84E7C2]/55" />
                              <DesktopDivisionBranch
                                node={divNode}
                                collapsedIds={collapsedIds}
                                selectedId={selectedId}
                                selectedChainIds={selectedChainIds}
                                onSelect={handleSelectOfficer}
                                onToggleCollapse={handleToggleCollapse}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Mobile: Compact Top-to-Bottom Org Chart (matches desktop reference chart) */}
              <div className="mx-auto flex w-full max-w-[390px] flex-col items-center md:hidden">
                {/* Top Root Box */}
                <div className="flex flex-col items-center">
                  <div className="rounded-xl border border-[#B5A8E5]/55 bg-[#181B29]/95 px-4 py-2 text-center">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#D3C9F2]">
                      Struktur {currentLabel}
                    </p>
                  </div>
                  <div aria-hidden="true" className="h-4 w-px bg-[#B5A8E5]/65" />
                </div>

                {/* Connected Ketua & Wakil Row */}
                <div className="flex w-full items-stretch justify-center">
                  {visibleRoots.map((root, idx) => {
                    const isOnly = visibleRoots.length === 1;
                    const isFirst = idx === 0;
                    const isLast = idx === visibleRoots.length - 1;
                    const showCollector = hasDivisions;
                    return (
                      <div
                        key={root.officer.id}
                        className={`relative flex min-w-0 flex-1 flex-col items-center px-1 ${
                          isOnly ? 'max-w-[160px]' : visibleRoots.length === 2 ? 'max-w-[168px]' : ''
                        }`}
                      >
                        {!isOnly && (
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute top-0 h-px bg-[#B5A8E5]/65 ${
                              isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                            }`}
                          />
                        )}
                        <div aria-hidden="true" className="h-3.5 w-px bg-[#B5A8E5]/65" />

                        <div className="flex w-full flex-1 items-stretch">
                          <MobileRibbonCard
                            node={root}
                            isSelected={selectedId === root.officer.id}
                            isInSelectedChain={selectedChainIds.has(root.officer.id)}
                            compact={visibleRoots.length >= 3}
                            onSelect={handleSelectOfficer}
                          />
                        </div>

                        {showCollector && (
                          <>
                            <div aria-hidden="true" className="h-3.5 w-px bg-[#B5A8E5]/65" />
                            {!isOnly && (
                              <div
                                aria-hidden="true"
                                className={`pointer-events-none absolute bottom-0 h-px bg-[#B5A8E5]/65 ${
                                  isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                                }`}
                              />
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Single Shared Trunk Down to Divisions */}
                {hasDivisions && (
                  <>
                    <div aria-hidden="true" className="h-4 w-px bg-[#B5A8E5]/65" />
                    {divisionRoots.length <= 3 ? (
                      <div className="flex w-full items-start justify-center">
                        {divisionRoots.map((divNode, idx) => {
                          const isOnly = divisionRoots.length === 1;
                          const isFirst = idx === 0;
                          const isLast = idx === divisionRoots.length - 1;
                          return (
                            <div
                              key={divNode.officer.id}
                              className={`relative flex min-w-0 flex-1 flex-col items-center px-1 ${
                                isOnly ? 'max-w-[160px]' : divisionRoots.length === 2 ? 'max-w-[168px]' : ''
                              }`}
                            >
                              {!isOnly && (
                                <div
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute top-0 h-px bg-[#84E7C2]/55 ${
                                    isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                                  }`}
                                />
                              )}
                              <div aria-hidden="true" className="h-3.5 w-px bg-[#84E7C2]/55" />
                              <MobileDivisionBranch
                                node={divNode}
                                collapsedIds={collapsedIds}
                                selectedId={selectedId}
                                selectedChainIds={selectedChainIds}
                                compact={divisionRoots.length >= 3}
                                onSelect={handleSelectOfficer}
                                onToggleCollapse={handleToggleCollapse}
                              />
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="relative w-full pt-3">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute left-[25%] right-[25%] top-0 h-px bg-[#84E7C2]/55"
                        />
                        <div className="grid w-full grid-cols-2 gap-x-2.5 gap-y-3">
                          {divisionRoots.map((divNode, idx) => (
                            <div key={divNode.officer.id} className="relative flex flex-col items-center">
                              {idx < 2 && (
                                <div aria-hidden="true" className="-mt-3 h-3 w-px bg-[#84E7C2]/55" />
                              )}
                              <MobileDivisionBranch
                                node={divNode}
                                collapsedIds={collapsedIds}
                                selectedId={selectedId}
                                selectedChainIds={selectedChainIds}
                                onSelect={handleSelectOfficer}
                                onToggleCollapse={handleToggleCollapse}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Reporting-Line Detail Panel (shown when any officer card is selected) */}
        {selectedEntry && (
          <div
            role="region"
            aria-label={`Detail koordinasi ${selectedEntry.officer.name}`}
            className="animate-tab-fade panel-surface mx-auto mt-8 max-w-4xl rounded-2xl border border-[#B5A8E5]/40 p-5 sm:p-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <SmartImage
                  src={selectedEntry.officer.photoUrl}
                  alt={`Foto ${selectedEntry.officer.name}`}
                  fallbackLabel={selectedEntry.officer.name}
                  variant="portrait"
                  className="h-16 w-16 shrink-0 rounded-full border border-white/20"
                  imgClassName="h-full w-full object-cover object-top"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#9C99B5]">
                    {currentLabel}
                    <span aria-hidden="true" className="mx-1.5 text-white/25">·</span>
                    <span className="tabular-nums text-[#D3C9F2]">
                      {getOfficerAkarLabel(selectedEntry.depth)}
                    </span>
                  </p>
                  <h3 className="mt-0.5 text-lg font-bold text-white">
                    {selectedEntry.officer.name}
                  </h3>
                  <p className="text-xs font-medium text-[#D3C9F2]">
                    {selectedEntry.officer.role}
                    <span aria-hidden="true" className="mx-2 text-white/25">·</span>
                    <span className="tabular-nums text-[#A8A6BF]">
                      Periode {selectedEntry.officer.period}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Tutup detail pengurus"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg border border-white/15 text-[#C8C6DA] hover:bg-white/10 hover:text-white sm:self-start"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-medium text-[#9C99B5]">Induk Struktur</p>
                {selectedEntry.parent ? (
                  <button
                    type="button"
                    onClick={() => setSelectedId(selectedEntry.parent!.id)}
                    className="mt-1 text-left font-medium text-[#84E7C2] underline-offset-2 hover:underline"
                  >
                    {getOfficerAkarLabel(
                      flatItems.find((item) => item.officer.id === selectedEntry.parent!.id)?.depth ?? 0
                    )}
                    {' · '}
                    {selectedEntry.parent.name} — {selectedEntry.parent.role}
                  </button>
                ) : (
                  <p className="mt-1 text-[#D8D6E6]">
                    Akar 1 (Puncak Struktur {currentLabel})
                  </p>
                )}
              </div>

              <div>
                <p className="text-[11px] font-medium text-[#9C99B5]">
                  Divisi Terkait
                  {selectedEntry.totalDescendantCount > 0 && (
                    <span className="ml-1.5 tabular-nums text-[#7E7B96]">
                      ({selectedEntry.directChildCount} divisi · {selectedEntry.totalDescendantCount} total)
                    </span>
                  )}
                </p>
                {directChildrenOfSelected.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1.5">
                    {directChildrenOfSelected.map((child) => (
                      <button
                        key={child.officer.id}
                        type="button"
                        onClick={() => setSelectedId(child.officer.id)}
                        className="font-medium text-[#D3C9F2] underline-offset-2 hover:underline"
                      >
                        {child.officer.name} ({child.officer.role})
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[#9C99B5]">Belum ada divisi di bawah posisi ini.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});

export const AnggotaSection = memo(function AnggotaSection({
  members,
  copy,
}: {
  members: Member[];
  copy?: SiteCopySettings;
}) {
  const [query, setQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'semua' | 'banin' | 'banat'>('semua');
  const [page, setPage] = useState(1);

  const baninLabel = copy?.strukturBaninLabel || 'Banin';
  const banatLabel = copy?.strukturBanatLabel || 'Banat';
  const baninCount = useMemo(() => members.filter((m) => m.gender === 'L').length, [members]);
  const banatCount = useMemo(() => members.filter((m) => m.gender === 'P').length, [members]);

  const filtered = useMemo(() => {
    const byGender =
      genderFilter === 'banin'
        ? members.filter((m) => m.gender === 'L')
        : genderFilter === 'banat'
        ? members.filter((m) => m.gender === 'P')
        : members;
    return sortMembersAlphabetically(filterMembers(byGender, query));
  }, [members, genderFilter, query]);
  const paginated = useMemo(
    () => paginateItems(filtered, page, MEMBERS_PER_PAGE),
    [filtered, page]
  );

  useEffect(() => {
    setPage(1);
  }, [query, genderFilter]);

  return (
    <section id="anggota" className="relative z-10 py-14 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] text-[#B5A8E5]">
              {copy?.anggotaKicker || 'Direktori Angkatan'}
            </p>
            <h2 className="mt-2 font-serif-italic text-4xl font-medium tracking-tight text-white sm:text-5xl">
              {copy?.anggotaTitle || 'Keluarga Kami'}
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#C4C2D6] sm:mt-3 sm:text-base">
              {copy?.anggotaSubtitle || 'Wajah-wajah yang tumbuh bersama sejak hari pertama.'}
            </p>
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-80">
            <label htmlFor="cari-anggota" className="sr-only">
              Cari nama anggota
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5A2BC]"
              aria-hidden="true"
            />
            <input
              id="cari-anggota"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy?.anggotaSearchPlaceholder || 'Cari nama atau Instagram...'}
              className="w-full rounded-xl border border-white/15 bg-[#12141C]/80 py-2 pl-10 pr-9 text-xs text-white placeholder:text-[#8E8BA6] transition-colors focus:border-[#B5A8E5] focus:outline-none sm:py-2.5 sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#A5A2BC] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs: Semua | Banin | Banat */}
        <div
          role="tablist"
          aria-label="Filter anggota Banin atau Banat"
          className="mt-4 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mt-6"
        >
          <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/12 bg-[#151824]/92 p-1">
            {(
              [
                { key: 'semua', label: 'Semua', count: members.length },
                { key: 'banin', label: baninLabel, count: baninCount },
                { key: 'banat', label: banatLabel, count: banatCount },
              ] as const
            ).map((tab) => {
              const isActive = genderFilter === tab.key;
              const activeCls =
                tab.key === 'banin'
                  ? 'bg-[#7EA7E8]/20 text-[#DCE9FF] border border-[#7EA7E8]/45'
                  : tab.key === 'banat'
                  ? 'bg-[#84E7C2]/20 text-[#D6FAEC] border border-[#84E7C2]/45'
                  : 'bg-[#D3C9F2] text-[#12141C] border border-transparent';
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`members-filter-${tab.key}`}
                  onClick={() => setGenderFilter(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
                    isActive
                      ? activeCls
                      : 'border border-transparent text-[#C8C6DA] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive && tab.key === 'semua'
                        ? 'text-[#12141C]/75'
                        : isActive
                        ? 'text-current/80'
                        : 'text-[#8E8BA6]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="panel-surface mt-6 rounded-2xl px-6 py-10 text-center sm:mt-8 sm:py-12">
            <p className="text-sm text-[#C4C2D6]">
              {query.trim()
                ? `Tidak ditemukan anggota${
                    genderFilter === 'banin'
                      ? ` ${baninLabel}`
                      : genderFilter === 'banat'
                      ? ` ${banatLabel}`
                      : ''
                  } dengan kata kunci "${query}".`
                : `Belum ada data anggota ${genderFilter === 'banin' ? baninLabel : banatLabel}.`}
            </p>
          </div>
        ) : (
          <>
            <div
              key={`${genderFilter}-${paginated.currentPage}`}
              data-testid="members-grid"
              className="animate-tab-fade mt-5 grid grid-cols-2 gap-2.5 sm:mt-8 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5"
            >
              {paginated.items.map((member) => (
                <article
                  key={member.id}
                  className="panel-surface flex min-w-0 flex-col items-center overflow-hidden rounded-xl px-2.5 py-3.5 text-center transition-colors duration-150 hover:border-[#B5A8E5]/45 sm:rounded-2xl sm:p-4 lg:p-6"
                >
                  <SmartImage
                    src={member.photoUrl}
                    alt={`Foto ${member.fullName}`}
                    fallbackLabel={member.fullName}
                    variant="portrait"
                    className="h-14 w-14 shrink-0 rounded-full border border-white/18 sm:h-16 sm:w-16 lg:h-24 lg:w-24"
                    imgClassName="h-full w-full object-cover object-top"
                  />
                  <h3 className="mt-2.5 line-clamp-2 w-full break-words text-xs font-semibold leading-snug text-white sm:mt-3 sm:text-sm lg:mt-4 lg:text-base lg:font-bold">
                    {member.fullName}
                  </h3>
                  {member.handle && (
                    <p className="mt-0.5 max-w-full truncate text-[11px] leading-tight text-[#D3C9F2] sm:mt-1 lg:mt-1.5 lg:text-xs">
                      {member.handle}
                    </p>
                  )}
                </article>
              ))}
            </div>

            <PaginationControls
              currentPage={paginated.currentPage}
              totalPages={paginated.totalPages}
              onPageChange={setPage}
              ariaLabel="Pagination anggota"
            />
          </>
        )}
      </div>
    </section>
  );
});

export function KeluargaSection({ members, officers, copy }: KeluargaSectionProps) {
  return (
    <>
      <StrukturSection officers={officers} copy={copy} />
      <AnggotaSection members={members} copy={copy} />
    </>
  );
}
