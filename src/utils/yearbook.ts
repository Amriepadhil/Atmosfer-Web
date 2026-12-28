import type {
  AppearanceSettings,
  Election,
  ElectionOption,
  EventItem,
  HeroAlignX,
  HeroAlignY,
  HeroImagePosition,
  HeroMobileImageFit,
  HeroMobileImagePosition,
  HeroSubtitleSize,
  HeroTitleSize,
  Member,
  Officer,
  OfficerDivision,
  SiteSettings,
  SocialSettings,
  Suggestion,
  SuggestionRecipient,
  SuggestionStatus,
} from '../types';

const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const ID_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function getJakartaParts(date: Date): { day: number; monthIdx: number; year: number; hh: string; mm: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hh = map.hour === '24' ? '00' : (map.hour || '00').padStart(2, '0');
  return {
    day: Number(map.day || date.getDate()),
    monthIdx: Math.max(0, Math.min(11, Number(map.month || 1) - 1)),
    year: Number(map.year || date.getFullYear()),
    hh,
    mm: (map.minute || '00').padStart(2, '0'),
  };
}

export function formatIndonesianDate(isoOrDate: string | Date | null | undefined, includeTime = false): string {
  if (!isoOrDate) return '-';
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '-';
  const { day, monthIdx, year, hh, mm } = getJakartaParts(date);
  if (!includeTime) {
    return `${day} ${ID_MONTHS[monthIdx]} ${year}`;
  }
  return `${day} ${ID_MONTHS[monthIdx]} ${year}, ${hh}.${mm} WIB`;
}

export function formatShortDateParts(iso: string): { day: string; month: string; time: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { day: '--', month: '---', time: '--.--' };
  }
  const { day, monthIdx, hh, mm } = getJakartaParts(date);
  return {
    day: String(day).padStart(2, '0'),
    month: ID_MONTHS_SHORT[monthIdx],
    time: `${hh}.${mm} WIB`,
  };
}

export function formatCountdown(targetIso: string, nowMs: number = Date.now()): {
  done: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
} {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs) || nowMs >= targetMs) {
    return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0, label: 'Sudah diumumkan' };
  }
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} hari`);
  parts.push(`${String(hours).padStart(2, '0')} jam`);
  parts.push(`${String(minutes).padStart(2, '0')} mnt`);
  parts.push(`${String(seconds).padStart(2, '0')} dtk`);
  return { done: false, days, hours, minutes, seconds, label: parts.join(' : ') };
}

export function getElectionPhase(
  election: Pick<Election, 'startAt' | 'endAt' | 'announceAt' | 'status'>,
  nowMs: number = Date.now()
): 'upcoming' | 'open' | 'closed_waiting' | 'announced' | 'archived' {
  const startMs = new Date(election.startAt).getTime();
  const endMs = new Date(election.endAt).getTime();
  const announceMs = new Date(election.announceAt).getTime();

  if (nowMs >= announceMs) {
    return 'announced';
  }
  if (election.status === 'arsip') {
    return 'archived';
  }
  if (nowMs < startMs) {
    return 'upcoming';
  }
  if (nowMs <= endMs) {
    return 'open';
  }
  return 'closed_waiting';
}

export function tallyVotes(
  options: ElectionOption[],
  optionIds: string[],
  fallbackCounts?: Record<string, number>
): Array<{ option: ElectionOption; count: number; percent: number }> {
  const counts: Record<string, number> = {};
  for (const opt of options) {
    counts[opt.id] = 0;
  }
  if (optionIds.length > 0) {
    for (const id of optionIds) {
      if (id in counts) {
        counts[id] += 1;
      }
    }
  } else if (fallbackCounts) {
    for (const opt of options) {
      counts[opt.id] = fallbackCounts[opt.id] ?? 0;
    }
  }
  const total = Object.values(counts).reduce((acc, n) => acc + n, 0);
  return options.map((option) => {
    const count = counts[option.id] ?? 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    return { option, count, percent };
  });
}

function toGCalDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function buildGoogleCalendarUrl(event: Pick<EventItem, 'title' | 'description' | 'location' | 'startAt' | 'endAt'>): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toGCalDate(event.startAt)}/${toGCalDate(event.endAt)}`,
    details: event.description,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('08')) {
    return `628${digits.slice(2)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidWhatsappNumber(num: string): boolean {
  return /^628[0-9]{7,13}$/.test(num);
}

export function buildWhatsAppUrl(
  rawPhone: string,
  recipientLabel: 'Admin' | 'Ketua Angkatan',
  senderName: string,
  message: string
): string | null {
  const normalized = normalizeWhatsappNumber(rawPhone);
  if (!isValidWhatsappNumber(normalized)) {
    return null;
  }
  const cleanSender = senderName.trim() || 'Anonim';
  const body = `Halo ${recipientLabel} Atmosfer,\n\nDari: ${cleanSender}\nSaran / Masukan:\n${message.trim()}\n\n(Dikirim melalui Kotak Saran Atmosfer)`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(body)}`;
}

export function filterMembers(members: Member[], query: string): Member[] {
  const q = query.trim().toLowerCase();
  if (!q) return members;
  return members.filter(
    (m) =>
      m.fullName.toLowerCase().includes(q) ||
      (m.role && m.role.toLowerCase().includes(q)) ||
      (m.handle && m.handle.toLowerCase().includes(q))
  );
}

/**
 * Sorts members alphabetically (A–Z) by their first name (and full name on ties),
 * ignoring leading/trailing spaces and letter casing using Indonesian locale rules.
 */
export function sortMembersAlphabetically(members: Member[]): Member[] {
  return [...members].sort((a, b) =>
    a.fullName.trim().localeCompare(b.fullName.trim(), 'id', { sensitivity: 'base', numeric: true })
  );
}

export function splitEventsByTime(events: EventItem[], nowMs: number = Date.now()): {
  upcoming: EventItem[];
  completed: EventItem[];
} {
  const upcoming: EventItem[] = [];
  const completed: EventItem[] = [];
  for (const ev of events) {
    const endMs = new Date(ev.endAt || ev.startAt).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) {
      completed.push(ev);
    } else {
      upcoming.push(ev);
    }
  }
  upcoming.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  completed.sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
  return { upcoming, completed };
}

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.length <= 1000 &&
    !trimmed.includes('..') &&
    (trimmed.startsWith('/src/assets/') || trimmed.startsWith('./src/assets/'))
  ) {
    return trimmed;
  }
  if (trimmed.length <= 1000 && /^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.length <= 700_000 && SAFE_IMAGE_DATA_URL_RE.test(trimmed)) return trimmed;
  return '';
}

export function getInitials(fullName: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'A';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

const PORTRAIT_PALETTES = [
  'linear-gradient(155deg, rgba(181,168,229,0.28) 0%, rgba(46,79,214,0.24) 55%, rgba(18,20,28,0.92) 100%)',
  'linear-gradient(155deg, rgba(12,196,126,0.22) 0%, rgba(29,143,196,0.26) 55%, rgba(18,20,28,0.92) 100%)',
  'linear-gradient(155deg, rgba(138,124,224,0.28) 0%, rgba(183,213,246,0.20) 55%, rgba(18,20,28,0.92) 100%)',
  'linear-gradient(155deg, rgba(201,138,58,0.22) 0%, rgba(46,79,214,0.24) 58%, rgba(18,20,28,0.92) 100%)',
  'linear-gradient(155deg, rgba(126,167,232,0.25) 0%, rgba(181,168,229,0.22) 55%, rgba(18,20,28,0.92) 100%)',
];

export function getMonogramGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  }
  return PORTRAIT_PALETTES[Math.abs(hash) % PORTRAIT_PALETTES.length];
}

export function slugifyId(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return base || 'item';
}

export function isValidDocumentId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export interface OfficerTreeNode {
  officer: Officer;
  children: OfficerTreeNode[];
  depth: number;
}

export const MAX_DIVISION_CHAIRS = 2;
export const MAX_OFFICER_AKAR_LEVEL = 6;

export function getOfficerAkarLevel(depth: number): number {
  return Math.min(Math.max(0, Math.floor(depth)), MAX_OFFICER_AKAR_LEVEL - 1) + 1;
}

export function getOfficerAkarLabel(depth: number): string {
  return `Akar ${getOfficerAkarLevel(depth)}`;
}

export function isLegacyChair1Role(role: string): boolean {
  return /^ketua\s*1\b/i.test(role.trim());
}

export function isLegacyChair2Role(role: string): boolean {
  return /^ketua\s*2\b/i.test(role.trim());
}

export function isLegacyChair3Role(role: string): boolean {
  return /^ketua\s*3\b/i.test(role.trim());
}

export function normalizeChairOfficers(officers: Officer[]): Officer[] {
  const removedById = new Map<string, Officer>();
  for (const off of officers) {
    if (!off.parentId && isLegacyChair3Role(off.role)) {
      removedById.set(off.id, off);
    }
  }

  const fallbackParentByDivision = new Map<OfficerDivision, string>();
  for (const div of ['banin', 'banat'] as OfficerDivision[]) {
    const chairs = officers.filter(
      (o) => normalizeOfficerDivision(o.division) === div && !o.parentId && !removedById.has(o.id)
    );
    const wakil = chairs.find((o) => isLegacyChair2Role(o.role) || /^wakil\b/i.test(o.role.trim()));
    const fallback = wakil || chairs[0];
    if (fallback) {
      fallbackParentByDivision.set(div, fallback.id);
    }
  }

  return officers
    .filter((off) => !removedById.has(off.id))
    .map((off) => {
      let nextRole = off.role;
      if (!off.parentId) {
        if (isLegacyChair1Role(off.role)) nextRole = 'Ketua';
        else if (isLegacyChair2Role(off.role)) nextRole = 'Wakil';
      }
      const nextParentId =
        off.parentId && removedById.has(off.parentId)
          ? fallbackParentByDivision.get(normalizeOfficerDivision(off.division)) ?? null
          : off.parentId;
      if (nextRole === off.role && nextParentId === off.parentId) return off;
      return { ...off, role: nextRole, parentId: nextParentId };
    });
}

export function normalizeOfficerDivision(value: unknown): OfficerDivision {
  return value === 'banat' ? 'banat' : 'banin';
}

export function countDivisionRoots(
  officers: Officer[],
  division: OfficerDivision,
  excludeId?: string | null
): number {
  const byId = new Set(officers.map((o) => o.id));
  let count = 0;
  for (const off of officers) {
    if (excludeId && off.id === excludeId) continue;
    if (normalizeOfficerDivision(off.division) !== division) continue;
    const isRoot = !off.parentId || off.parentId === off.id || !byId.has(off.parentId);
    if (isRoot) count += 1;
  }
  return count;
}

export function partitionOfficersByDivision(officers: Officer[]): {
  banin: Officer[];
  banat: Officer[];
} {
  const banin: Officer[] = [];
  const banat: Officer[] = [];
  for (const officer of officers) {
    if (normalizeOfficerDivision(officer.division) === 'banat') {
      banat.push(officer);
    } else {
      banin.push(officer);
    }
  }
  return { banin, banat };
}

/**
 * Builds a deterministic, cycle-safe hierarchy tree from flat officer documents.
 * Orphans (whose parentId points to a missing node or would form a cycle) are promoted to roots.
 */
export function buildOfficerTree(officers: Officer[]): OfficerTreeNode[] {
  const byId = new Map<string, Officer>();
  for (const officer of officers) {
    byId.set(officer.id, officer);
  }

  const childrenMap = new Map<string | null, Officer[]>();
  const sortByOrder = (a: Officer, b: Officer) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.name.localeCompare(b.name, 'id');
  };

  const addChild = (parentKey: string | null, officer: Officer) => {
    const list = childrenMap.get(parentKey);
    if (list) {
      list.push(officer);
    } else {
      childrenMap.set(parentKey, [officer]);
    }
  };

  for (const officer of officers) {
    const pId = officer.parentId && officer.parentId !== officer.id && byId.has(officer.parentId)
      ? officer.parentId
      : null;
    addChild(pId, officer);
  }

  for (const list of childrenMap.values()) {
    list.sort(sortByOrder);
  }

  const visited = new Set<string>();
  const buildNode = (officer: Officer, depth: number, path: Set<string>): OfficerTreeNode => {
    visited.add(officer.id);
    const nextPath = new Set(path);
    nextPath.add(officer.id);
    const rawChildren = childrenMap.get(officer.id) || [];
    const children: OfficerTreeNode[] = [];
    for (const child of rawChildren) {
      if (!nextPath.has(child.id) && !visited.has(child.id)) {
        children.push(buildNode(child, depth + 1, nextPath));
      }
    }
    return { officer, children, depth };
  };

  const roots = (childrenMap.get(null) || []).map((root) => buildNode(root, 0, new Set()));

  // Promote any remaining unvisited nodes (e.g., pure cycles with no null root)
  const remaining = officers.filter((o) => !visited.has(o.id)).sort(sortByOrder);
  for (const orphan of remaining) {
    if (!visited.has(orphan.id)) {
      roots.push(buildNode(orphan, 0, new Set()));
    }
  }

  return roots;
}

/**
 * Returns the IDs of all descendants under rootId (cycle-safe) so parent dropdowns exclude invalid choices.
 */
export function collectDescendantIds(officers: Officer[], rootId: string): Set<string> {
  const result = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const off of officers) {
      if (off.parentId === current && off.id !== rootId && !result.has(off.id)) {
        result.add(off.id);
        queue.push(off.id);
      }
    }
  }
  return result;
}

export function getOfficerRank(role: string, isRoot = false): number {
  const clean = role.trim().toLowerCase();
  if (!clean) return isRoot ? 0 : 5;
  // Check Wakil before Ketua so "Wakil Ketua" ranks as Wakil (1)
  if (/\b(wakil|waket|waka)\b/.test(clean)) return 1;
  if (/\b(sekretaris|sekertaris|sekre|sekum|sek\.?)\b/.test(clean)) return 2;
  if (/\b(bendahara|benda|bendum|keuangan|bend\.?)\b/.test(clean)) return 3;
  // Root Ketua or standalone Ketua / Ketua Banin / Ketua Banat / Ketua Angkatan / Ketua Umum
  if (
    /\bketua\b/.test(clean) &&
    !/\b(divisi|bidang|seksi|sie|koordinator|koord|koor|komisi|tim|unit)\b/.test(clean) &&
    (isRoot || /^ketua(\s+(banin|banat|angkatan|umum|ikdar|atmosfer|\d+))?$/.test(clean))
  ) {
    return 0;
  }
  if (/\b(koordinator|koord\.?|koor\.?|kepala|kabid|kadiv|ketua|pj|penanggung\s*jawab|divisi|bidang|seksi|sie)\b/.test(clean)) {
    return 4;
  }
  return isRoot ? 0 : 5;
}

export function compareOfficersByRank(a: Officer, b: Officer): number {
  const rankDiff = getOfficerRank(a.role, !a.parentId) - getOfficerRank(b.role, !b.parentId);
  if (rankDiff !== 0) return rankDiff;
  const orderDiff = (a.order ?? 0) - (b.order ?? 0);
  if (orderDiff !== 0) return orderDiff;
  return a.name.localeCompare(b.name, 'id');
}

export function sortFlattenedOfficersByRank(items: FlattenedOfficerItem[]): FlattenedOfficerItem[] {
  return [...items].sort((a, b) => compareOfficersByRank(a.officer, b.officer));
}

export function countSubtreeDescendants(node: OfficerTreeNode): number {
  let total = 0;
  for (const child of node.children) {
    total += 1 + countSubtreeDescendants(child);
  }
  return total;
}

export function getMaxTreeDepth(roots: OfficerTreeNode[]): number {
  if (roots.length === 0) return 0;
  let maxDepth = 0;
  const walk = (node: OfficerTreeNode) => {
    if (node.depth + 1 > maxDepth) maxDepth = node.depth + 1;
    for (const child of node.children) walk(child);
  };
  for (const root of roots) walk(root);
  return maxDepth;
}

export interface FlattenedOfficerItem {
  officer: Officer;
  depth: number;
  parent: Officer | null;
  directChildCount: number;
  totalDescendantCount: number;
}

export function flattenOfficerTree(roots: OfficerTreeNode[]): FlattenedOfficerItem[] {
  const result: FlattenedOfficerItem[] = [];
  const walk = (node: OfficerTreeNode, parent: Officer | null) => {
    result.push({
      officer: node.officer,
      depth: node.depth,
      parent,
      directChildCount: node.children.length,
      totalDescendantCount: countSubtreeDescendants(node),
    });
    for (const child of node.children) {
      walk(child, node.officer);
    }
  };
  for (const root of roots) {
    walk(root, null);
  }
  return result;
}

export function filterSuggestions(
  suggestions: Suggestion[],
  recipientFilter: 'Semua' | SuggestionRecipient,
  statusFilter: 'Semua' | SuggestionStatus
): Suggestion[] {
  return suggestions.filter((s) => {
    const matchRecipient = recipientFilter === 'Semua' || s.recipient === recipientFilter;
    const matchStatus = statusFilter === 'Semua' || s.status === statusFilter;
    return matchRecipient && matchStatus;
  });
}

export function clampOverlayOpacity(value: unknown, fallback = 0.55): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(0.85, Math.max(0.25, n)) * 100) / 100;
}

export function sanitizeWebUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  return '';
}

export function normalizeSocialUrl(raw: string): {
  valid: boolean;
  url: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, url: '' };
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, url: '', error: 'Protokol tautan tidak diizinkan.' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (candidate.length > 500) {
    return { valid: false, url: '', error: 'Tautan terlalu panjang (maksimal 500 karakter).' };
  }
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || !parsed.hostname.includes('.')) {
      return { valid: false, url: '', error: 'Masukkan tautan valid (contoh: https://instagram.com/namaakun).' };
    }
    return { valid: true, url: candidate };
  } catch {
    return { valid: false, url: '', error: 'Masukkan tautan valid (contoh: https://instagram.com/namaakun).' };
  }
}

export function computeCohortStats(
  members: Member[],
  settings?: Pick<SiteSettings, 'maleCountOverride' | 'femaleCountOverride'>
): { total: number; male: number; female: number } {
  const total = members.length;
  const computedMale = members.filter((m) => m.gender === 'L').length;
  const computedFemale = members.filter((m) => m.gender === 'P').length;
  const male =
    typeof settings?.maleCountOverride === 'number' && Number.isFinite(settings.maleCountOverride) && settings.maleCountOverride >= 0
      ? Math.floor(settings.maleCountOverride)
      : computedMale;
  const female =
    typeof settings?.femaleCountOverride === 'number' && Number.isFinite(settings.femaleCountOverride) && settings.femaleCountOverride >= 0
      ? Math.floor(settings.femaleCountOverride)
      : computedFemale;
  return { total, male, female };
}

export function paginateItems<T>(
  items: T[],
  requestedPage: number,
  pageSize: number
): {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  hasPrev: boolean;
  hasNext: boolean;
} {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.max(1, Math.min(totalPages, Math.floor(requestedPage) || 1));
  const start = (currentPage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    currentPage,
    totalPages,
    totalItems,
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}

export interface SocialCardItem {
  key: 'instagram' | 'spotify' | 'youtube';
  platform: string;
  label: string;
  url: string;
  imageUrl: string;
}

export function getVisibleSocialCards(social: SocialSettings): SocialCardItem[] {
  const candidates: SocialCardItem[] = [
    {
      key: 'youtube',
      platform: 'YouTube',
      label: social.tiktokLabel || 'Video & dokumentasi angkatan',
      url: sanitizeWebUrl(social.tiktokUrl),
      imageUrl: sanitizeImageUrl(social.tiktokImageUrl),
    },
    {
      key: 'instagram',
      platform: 'Instagram',
      label: social.instagramLabel || 'Ikuti dokumentasi harian',
      url: sanitizeWebUrl(social.instagramUrl),
      imageUrl: sanitizeImageUrl(social.instagramImageUrl),
    },
    {
      key: 'spotify',
      platform: 'Spotify',
      label: social.spotifyLabel || 'Playlist kenangan angkatan',
      url: sanitizeWebUrl(social.spotifyUrl),
      imageUrl: sanitizeImageUrl(social.spotifyImageUrl),
    },
  ];
  return candidates.filter((c) => Boolean(c.url));
}

export const HERO_TITLE_SIZE_CLASSES: Record<HeroTitleSize, string> = {
  sm: 'text-3xl sm:text-4xl lg:text-5xl',
  md: 'text-3xl sm:text-5xl lg:text-[3.75rem]',
  lg: 'text-4xl sm:text-6xl lg:text-[4.6rem]',
  xl: 'text-5xl sm:text-7xl lg:text-[5.5rem]',
};

export const HERO_SUBTITLE_SIZE_CLASSES: Record<HeroSubtitleSize, string> = {
  sm: 'text-base sm:text-lg',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-3xl',
};

export const HERO_ALIGN_X_CLASSES: Record<HeroAlignX, { items: string; text: string; justify: string }> = {
  left: { items: 'items-start', text: 'text-left', justify: 'justify-start' },
  center: { items: 'items-center', text: 'text-center', justify: 'justify-center' },
  right: { items: 'items-end', text: 'text-right', justify: 'justify-end' },
};

export const HERO_ALIGN_Y_CLASSES: Record<HeroAlignY, string> = {
  top: 'items-start pt-32 pb-24',
  center: 'items-center pt-24 pb-20',
  bottom: 'items-end pt-28 pb-16 sm:pb-24',
};

export const HERO_IMAGE_POS_CLASSES: Record<HeroImagePosition, string> = {
  top: 'object-top',
  center: 'object-center',
  bottom: 'object-bottom',
};

export const HERO_IMAGE_DESKTOP_POS_CLASSES: Record<HeroImagePosition, string> = {
  top: 'md:object-top',
  center: 'md:object-center',
  bottom: 'md:object-bottom',
};

export const HERO_MOBILE_IMAGE_POS_CLASSES: Record<HeroMobileImagePosition, string> = {
  left: 'object-left',
  center: 'object-center',
  right: 'object-right',
  top: 'object-top',
  bottom: 'object-bottom',
};

export function normalizeHeroLayout(
  appearance: Partial<AppearanceSettings>
): {
  heroImagePosition: HeroImagePosition;
  heroMobileImagePosition: HeroMobileImagePosition;
  heroMobileImageFit: HeroMobileImageFit;
  heroTitleSize: HeroTitleSize;
  heroSubtitleSize: HeroSubtitleSize;
  heroAlignX: HeroAlignX;
  heroAlignY: HeroAlignY;
} {
  const heroImagePosition: HeroImagePosition =
    appearance.heroImagePosition === 'top' || appearance.heroImagePosition === 'bottom'
      ? appearance.heroImagePosition
      : 'center';
  const heroMobileImagePosition: HeroMobileImagePosition =
    appearance.heroMobileImagePosition === 'left' ||
    appearance.heroMobileImagePosition === 'right' ||
    appearance.heroMobileImagePosition === 'top' ||
    appearance.heroMobileImagePosition === 'bottom'
      ? appearance.heroMobileImagePosition
      : 'center';
  const heroMobileImageFit: HeroMobileImageFit =
    appearance.heroMobileImageFit === 'contain' ? 'contain' : 'cover';
  const heroTitleSize: HeroTitleSize =
    appearance.heroTitleSize === 'sm' ||
    appearance.heroTitleSize === 'md' ||
    appearance.heroTitleSize === 'xl'
      ? appearance.heroTitleSize
      : 'lg';
  const heroSubtitleSize: HeroSubtitleSize =
    appearance.heroSubtitleSize === 'sm' || appearance.heroSubtitleSize === 'lg'
      ? appearance.heroSubtitleSize
      : 'md';
  const heroAlignX: HeroAlignX =
    appearance.heroAlignX === 'left' || appearance.heroAlignX === 'right'
      ? appearance.heroAlignX
      : 'center';
  const heroAlignY: HeroAlignY =
    appearance.heroAlignY === 'top' || appearance.heroAlignY === 'bottom'
      ? appearance.heroAlignY
      : 'center';

  return {
    heroImagePosition,
    heroMobileImagePosition,
    heroMobileImageFit,
    heroTitleSize,
    heroSubtitleSize,
    heroAlignX,
    heroAlignY,
  };
}

export function validateMemberName(raw: string): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const value = raw.trim().slice(0, 80);
  if (!value) {
    return { valid: false, value, error: 'Nama anggota wajib diisi.' };
  }
  if (value.length < 2) {
    return { valid: false, value, error: 'Nama anggota minimal 2 karakter.' };
  }
  return { valid: true, value };
}

export function normalizeComparableName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function findRegisteredMember<T extends Pick<Member, 'id' | 'fullName'>>(
  rawName: string,
  members: T[]
): T | null {
  const target = normalizeComparableName(rawName);
  if (target.length < 2) return null;
  for (const member of members) {
    if (normalizeComparableName(member.fullName) === target) {
      return member;
    }
  }
  return null;
}

export function normalizeAuthPhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlus) {
    return `+${digits}`;
  }
  if (digits.startsWith('0')) {
    return `+62${digits.slice(1)}`;
  }
  if (digits.startsWith('62')) {
    return `+${digits}`;
  }
  if (digits.startsWith('8')) {
    return `+62${digits}`;
  }
  return `+${digits}`;
}

export function validateAuthPhoneNumber(raw: string): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const value = normalizeAuthPhoneNumber(raw);
  if (!value) {
    return { valid: false, value: '', error: 'Nomor handphone wajib diisi.' };
  }
  if (!/^\+[1-9][0-9]{8,14}$/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Masukkan nomor handphone yang valid (contoh: 081234567890 atau +6281234567890).',
    };
  }
  return { valid: true, value };
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateAuthEmail(raw: string): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const value = raw.trim().toLowerCase();
  if (!value) {
    return { valid: false, value: '', error: 'Alamat email wajib diisi.' };
  }
  if (value.length > 160 || !SIMPLE_EMAIL_RE.test(value)) {
    return { valid: false, value, error: 'Format alamat email tidak valid.' };
  }
  return { valid: true, value };
}

