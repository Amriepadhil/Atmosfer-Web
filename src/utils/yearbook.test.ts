import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleCalendarUrl,
  buildOfficerTree,
  buildWhatsAppUrl,
  clampOverlayOpacity,
  collectDescendantIds,
  computeCohortStats,
  countDivisionRoots,
  countSubtreeDescendants,
  filterMembers,
  filterSuggestions,
  findRegisteredMember,
  flattenOfficerTree,
  formatCountdown,
  getElectionPhase,
  getInitials,
  getMaxTreeDepth,
  getOfficerAkarLabel,
  getOfficerAkarLevel,
  getOfficerRank,
  getVisibleSocialCards,
  isValidWhatsappNumber,
  MAX_DIVISION_CHAIRS,
  normalizeAuthPhoneNumber,
  normalizeComparableName,
  normalizeHeroLayout,
  normalizeOfficerDivision,
  normalizeWhatsappNumber,
  paginateItems,
  partitionOfficersByDivision,
  sanitizeImageUrl,
  sortFlattenedOfficersByRank,
  sortMembersAlphabetically,
  splitEventsByTime,
  tallyVotes,
  validateAuthEmail,
  validateAuthPhoneNumber,
  validateMemberName,
} from './yearbook';

test('normalizeWhatsappNumber converts Indonesian formats to 628...', () => {
  assert.equal(normalizeWhatsappNumber('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeWhatsappNumber('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeWhatsappNumber('81234567890'), '6281234567890');
  assert.equal(isValidWhatsappNumber('6281234567890'), true);
  assert.equal(isValidWhatsappNumber('08123'), false);
});

test('buildWhatsAppUrl encodes sender and defaults to Anonim', () => {
  const url = buildWhatsAppUrl('6281234567890', 'Admin', '', 'Halo & sukses reuni!');
  assert.ok(url?.startsWith('https://wa.me/6281234567890?text='));
  assert.ok(decodeURIComponent(url ?? '').includes('Dari: Anonim'));
  assert.ok(decodeURIComponent(url ?? '').includes('Halo & sukses reuni!'));
  assert.equal(buildWhatsAppUrl('', 'Admin', 'Budi', 'Tes'), null);
});

test('buildGoogleCalendarUrl constructs valid render TEMPLATE URL', () => {
  const url = buildGoogleCalendarUrl({
    title: 'Reuni Akbar',
    description: 'Temu kangen angkatan',
    location: 'Bandung',
    startAt: '2027-01-10T10:00:00.000Z',
    endAt: '2027-01-10T13:00:00.000Z',
  });
  assert.ok(url.startsWith('https://calendar.google.com/calendar/render?'));
  assert.ok(url.includes('action=TEMPLATE'));
  assert.ok(url.includes('Reuni+Akbar'));
  assert.ok(url.includes('20270110T100000Z%2F20270110T130000Z'));
});

test('getElectionPhase handles closed countdown vs announced state', () => {
  const election = {
    startAt: '2026-12-01T00:00:00Z',
    endAt: '2026-12-30T00:00:00Z',
    announceAt: '2027-01-05T00:00:00Z',
    status: 'aktif' as const,
  };
  assert.equal(getElectionPhase(election, Date.parse('2026-11-25T00:00:00Z')), 'upcoming');
  assert.equal(getElectionPhase(election, Date.parse('2026-12-20T00:00:00Z')), 'open');
  assert.equal(getElectionPhase(election, Date.parse('2027-01-01T00:00:00Z')), 'closed_waiting');
  assert.equal(getElectionPhase(election, Date.parse('2027-01-06T00:00:00Z')), 'announced');
});

test('formatCountdown returns remaining time and done flag', () => {
  const future = formatCountdown('2026-12-25T02:05:10Z', Date.parse('2026-12-24T00:00:00Z'));
  assert.equal(future.done, false);
  assert.equal(future.days, 1);
  assert.equal(future.hours, 2);
  assert.equal(future.minutes, 5);
  assert.equal(future.seconds, 10);

  const past = formatCountdown('2026-12-23T00:00:00Z', Date.parse('2026-12-24T00:00:00Z'));
  assert.equal(past.done, true);
});

test('tallyVotes computes counts and percentages accurately', () => {
  const options = [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ];
  const result = tallyVotes(options, ['a', 'a', 'b', 'a']);
  assert.equal(result[0].count, 3);
  assert.equal(result[0].percent, 75);
  assert.equal(result[1].count, 1);
  assert.equal(result[1].percent, 25);
});

test('filterMembers matches name and role case-insensitively', () => {
  const members = [
    { id: '1', fullName: 'Bima Pratama', role: 'Arsitek', photoUrl: '', order: 1 },
    { id: '2', fullName: 'Nadia Kusuma', role: 'Data Analyst', photoUrl: '', order: 2 },
  ];
  assert.equal(filterMembers(members, 'nadia').length, 1);
  assert.equal(filterMembers(members, 'arsitek')[0].fullName, 'Bima Pratama');
  assert.equal(filterMembers(members, '').length, 2);
});

test('splitEventsByTime sorts upcoming ascending and completed descending', () => {
  const now = Date.parse('2026-12-24T00:00:00Z');
  const events = [
    { id: '1', title: 'Later', description: '', location: '', imageUrl: '', startAt: '2027-03-01T00:00:00Z', endAt: '2027-03-01T02:00:00Z' },
    { id: '2', title: 'Soon', description: '', location: '', imageUrl: '', startAt: '2027-01-10T00:00:00Z', endAt: '2027-01-10T02:00:00Z' },
    { id: '3', title: 'Old', description: '', location: '', imageUrl: '', startAt: '2025-05-01T00:00:00Z', endAt: '2025-05-01T02:00:00Z' },
    { id: '4', title: 'RecentPast', description: '', location: '', imageUrl: '', startAt: '2026-10-01T00:00:00Z', endAt: '2026-10-01T02:00:00Z' },
  ];
  const split = splitEventsByTime(events, now);
  assert.deepEqual(split.upcoming.map((e) => e.id), ['2', '1']);
  assert.deepEqual(split.completed.map((e) => e.id), ['4', '3']);
});

test('sanitizeImageUrl rejects javascript: and unsafe data URIs, allows https, local assets, and raster base64', () => {
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('https://example.com/photo.jpg'), 'https://example.com/photo.jpg');
  assert.equal(sanitizeImageUrl('/src/assets/images/hero.jpg'), '/src/assets/images/hero.jpg');
  assert.equal(sanitizeImageUrl('./src/assets/images/hero.jpg'), './src/assets/images/hero.jpg');
  assert.equal(sanitizeImageUrl('./src/assets/../secret.jpg'), '');
  assert.equal(sanitizeImageUrl('../src/assets/images/hero.jpg'), '');
  const safeJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const safeWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQ';
  assert.equal(sanitizeImageUrl(safeJpeg), safeJpeg);
  assert.equal(sanitizeImageUrl(safeWebp), safeWebp);
  const hdWebp = `data:image/webp;base64,${'A'.repeat(480_000)}`;
  assert.equal(sanitizeImageUrl(hdWebp), hdWebp);
  const tooLargeWebp = `data:image/webp;base64,${'A'.repeat(700_001)}`;
  assert.equal(sanitizeImageUrl(tooLargeWebp), '');
  assert.equal(sanitizeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeImageUrl('data:text/html;base64,PHNjcmlwdD4='), '');
});

test('getInitials extracts first and last initials', () => {
  assert.equal(getInitials('Amrie Lukman Hakim'), 'AH');
  assert.equal(getInitials('Rania'), 'RA');
});

test('buildOfficerTree nests children by parentId and sorts siblings by order', () => {
  const officers = [
    { id: 'c', name: 'C', role: 'Divisi 2', parentId: 'b', photoUrl: '', period: '2025', order: 2 },
    { id: 'a', name: 'A', role: 'Ketua', parentId: null, photoUrl: '', period: '2025', order: 1 },
    { id: 'b', name: 'B', role: 'Wakil', parentId: 'a', photoUrl: '', period: '2025', order: 1 },
    { id: 'd', name: 'D', role: 'Divisi 1', parentId: 'b', photoUrl: '', period: '2025', order: 1 },
  ];
  const tree = buildOfficerTree(officers);
  assert.equal(tree.length, 1);
  assert.equal(tree[0].officer.id, 'a');
  assert.equal(tree[0].children[0].officer.id, 'b');
  assert.deepEqual(tree[0].children[0].children.map((n) => n.officer.id), ['d', 'c']);
});

test('buildOfficerTree promotes orphans and safely breaks cycles', () => {
  const officers = [
    { id: 'x', name: 'X', role: 'A', parentId: 'missing', photoUrl: '', period: '2025', order: 1 },
    { id: 'p', name: 'P', role: 'P', parentId: 'q', photoUrl: '', period: '2025', order: 1 },
    { id: 'q', name: 'Q', role: 'Q', parentId: 'p', photoUrl: '', period: '2025', order: 2 },
  ];
  const tree = buildOfficerTree(officers);
  const visitedIds = new Set<string>();
  const walk = (nodes: typeof tree) => {
    for (const n of nodes) {
      visitedIds.add(n.officer.id);
      walk(n.children);
    }
  };
  walk(tree);
  assert.deepEqual(Array.from(visitedIds).sort(), ['p', 'q', 'x']);
});

test('collectDescendantIds returns nested descendants without including root', () => {
  const officers = [
    { id: 'root', name: 'R', role: 'Ketua', parentId: null, photoUrl: '', period: '2025', order: 1 },
    { id: 'child', name: 'C', role: 'Wakil', parentId: 'root', photoUrl: '', period: '2025', order: 1 },
    { id: 'grand', name: 'G', role: 'Divisi', parentId: 'child', photoUrl: '', period: '2025', order: 1 },
    { id: 'other', name: 'O', role: 'Lain', parentId: null, photoUrl: '', period: '2025', order: 2 },
  ];
  const desc = collectDescendantIds(officers, 'root');
  assert.deepEqual(Array.from(desc).sort(), ['child', 'grand']);
});

test('filterSuggestions filters by recipient and status accurately', () => {
  const items = [
    { id: '1', recipient: 'Admin' as const, senderName: 'Anonim', senderUid: null, category: 'Web', message: 'Halo', status: 'baru' as const },
    { id: '2', recipient: 'Ketua Angkatan' as const, senderName: 'Budi', senderUid: 'u1', category: 'Acara', message: 'Ide', status: 'dibaca' as const },
    { id: '3', recipient: 'Admin' as const, senderName: 'Siti', senderUid: 'u2', category: 'Umum', message: 'Saran', status: 'selesai' as const },
  ];
  assert.equal(filterSuggestions(items, 'Semua', 'Semua').length, 3);
  assert.deepEqual(filterSuggestions(items, 'Admin', 'Semua').map((i) => i.id), ['1', '3']);
  assert.deepEqual(filterSuggestions(items, 'Semua', 'dibaca').map((i) => i.id), ['2']);
  assert.deepEqual(filterSuggestions(items, 'Admin', 'baru').map((i) => i.id), ['1']);
});

test('clampOverlayOpacity enforces 0.25 to 0.85 bounds with 0.55 fallback', () => {
  assert.equal(clampOverlayOpacity(0.1), 0.25);
  assert.equal(clampOverlayOpacity(0.95), 0.85);
  assert.equal(clampOverlayOpacity(0.62), 0.62);
  assert.equal(clampOverlayOpacity(Number.NaN), 0.55);
});

test('computeCohortStats calculates genders automatically and honors overrides', () => {
  const members = [
    { id: '1', fullName: 'A', role: '', photoUrl: '', gender: 'L' as const, order: 1 },
    { id: '2', fullName: 'B', role: '', photoUrl: '', gender: 'P' as const, order: 2 },
    { id: '3', fullName: 'C', role: '', photoUrl: '', gender: 'L' as const, order: 3 },
    { id: '4', fullName: 'D', role: '', photoUrl: '', gender: '' as const, order: 4 },
  ];
  assert.deepEqual(computeCohortStats(members), { total: 4, male: 2, female: 1 });
  assert.deepEqual(
    computeCohortStats(members, { maleCountOverride: 10, femaleCountOverride: null }),
    { total: 4, male: 10, female: 1 }
  );
});

test('paginateItems slices items and clamps out-of-range page numbers', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  const p1 = paginateItems(items, 1, 2);
  assert.deepEqual(p1.items, ['a', 'b']);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.hasPrev, false);
  assert.equal(p1.hasNext, true);

  const p9 = paginateItems(items, 9, 2);
  assert.equal(p9.currentPage, 3);
  assert.deepEqual(p9.items, ['e']);
  assert.equal(p9.hasPrev, true);
  assert.equal(p9.hasNext, false);
});

test('getVisibleSocialCards orders YouTube, Instagram, Spotify and hides invalid URLs', () => {
  const ordered = getVisibleSocialCards({
    instagramUrl: 'https://instagram.com/atmosfer',
    instagramLabel: '@atmosfer',
    instagramImageUrl: '',
    spotifyUrl: 'https://open.spotify.com/playlist/123',
    spotifyLabel: 'Spotify',
    spotifyImageUrl: '',
    tiktokUrl: 'https://youtube.com/@atmosfer',
    tiktokLabel: 'Channel Atmosfer',
    tiktokImageUrl: '',
  });
  assert.deepEqual(
    ordered.map((c) => c.key),
    ['youtube', 'instagram', 'spotify']
  );

  const filtered = getVisibleSocialCards({
    instagramUrl: 'https://instagram.com/atmosfer',
    instagramLabel: '@atmosfer',
    instagramImageUrl: '',
    spotifyUrl: 'javascript:alert(1)',
    spotifyLabel: 'Spotify',
    spotifyImageUrl: '',
    tiktokUrl: 'https://youtube.com/@atmosfer',
    tiktokLabel: 'Channel Atmosfer',
    tiktokImageUrl: '',
  });
  assert.deepEqual(
    filtered.map((c) => c.key),
    ['youtube', 'instagram']
  );
  assert.equal(filtered[0].platform, 'YouTube');
});

test('filterMembers also matches optional handle', () => {
  const members = [
    { id: '1', fullName: 'Raka Mahendra', role: 'Arsitek', handle: '@raka.mh', photoUrl: '', order: 1 },
    { id: '2', fullName: 'Nadia Larasati', role: 'Data', handle: '@nadialaras', photoUrl: '', order: 2 },
  ];
  assert.deepEqual(filterMembers(members, '@raka').map((m) => m.id), ['1']);
});

test('normalizeHeroLayout validates enums and supplies safe defaults', () => {
  assert.deepEqual(normalizeHeroLayout({}), {
    heroImagePosition: 'center',
    heroMobileImagePosition: 'center',
    heroMobileImageFit: 'cover',
    heroTitleSize: 'lg',
    heroSubtitleSize: 'md',
    heroAlignX: 'center',
    heroAlignY: 'center',
  });
  assert.deepEqual(
    normalizeHeroLayout({
      heroImagePosition: 'top',
      heroMobileImagePosition: 'left',
      heroMobileImageFit: 'contain',
      heroTitleSize: 'xl',
      heroSubtitleSize: 'sm',
      heroAlignX: 'left',
      heroAlignY: 'bottom',
    }),
    {
      heroImagePosition: 'top',
      heroMobileImagePosition: 'left',
      heroMobileImageFit: 'contain',
      heroTitleSize: 'xl',
      heroSubtitleSize: 'sm',
      heroAlignX: 'left',
      heroAlignY: 'bottom',
    }
  );
  assert.deepEqual(
    normalizeHeroLayout({
      heroImagePosition: 'invalid' as 'top',
      heroMobileImagePosition: 'invalid' as 'left',
      heroMobileImageFit: 'stretch' as 'cover',
      heroTitleSize: 'giant' as 'lg',
      heroAlignX: 'middle' as 'center',
    }),
    {
      heroImagePosition: 'center',
      heroMobileImagePosition: 'center',
      heroMobileImageFit: 'cover',
      heroTitleSize: 'lg',
      heroSubtitleSize: 'md',
      heroAlignX: 'center',
      heroAlignY: 'center',
    }
  );
});

test('validateMemberName trims whitespace and enforces minimum 2 characters', () => {
  assert.deepEqual(validateMemberName('   '), {
    valid: false,
    value: '',
    error: 'Nama anggota wajib diisi.',
  });
  assert.deepEqual(validateMemberName(' A '), {
    valid: false,
    value: 'A',
    error: 'Nama anggota minimal 2 karakter.',
  });
  assert.deepEqual(validateMemberName('  Raka Mahendra  '), {
    valid: true,
    value: 'Raka Mahendra',
  });
});

test('normalizeAuthPhoneNumber and validateAuthPhoneNumber convert Indonesian and international numbers to E.164', () => {
  assert.equal(normalizeAuthPhoneNumber('0812-3456-7890'), '+6281234567890');
  assert.equal(normalizeAuthPhoneNumber('812 3456 7890'), '+6281234567890');
  assert.equal(normalizeAuthPhoneNumber('6281234567890'), '+6281234567890');
  assert.equal(normalizeAuthPhoneNumber('+6591234567'), '+6591234567');
  assert.equal(validateAuthPhoneNumber('081234567890').valid, true);
  assert.equal(validateAuthPhoneNumber('12345').valid, false);
  assert.equal(validateAuthPhoneNumber('').valid, false);
});

test('validateAuthEmail trims, lowercases, and rejects malformed emails', () => {
  assert.deepEqual(validateAuthEmail('  Nadia@Example.COM '), {
    valid: true,
    value: 'nadia@example.com',
  });
  assert.equal(validateAuthEmail('').valid, false);
  assert.equal(validateAuthEmail('bukan-email').valid, false);
  assert.equal(validateAuthEmail('a@b').valid, false);
});

test('normalizeOfficerDivision and partitionOfficersByDivision split officers into banin and banat with banin default', () => {
  assert.equal(normalizeOfficerDivision('banat'), 'banat');
  assert.equal(normalizeOfficerDivision('banin'), 'banin');
  assert.equal(normalizeOfficerDivision(undefined), 'banin');
  assert.equal(normalizeOfficerDivision('lainnya'), 'banin');

  const officers = [
    { id: '1', name: 'Raka', role: 'Ketua Banin', division: 'banin' as const, parentId: null, photoUrl: '', period: '2025', order: 1 },
    { id: '2', name: 'Nadia', role: 'Ketua Banat', division: 'banat' as const, parentId: null, photoUrl: '', period: '2025', order: 1 },
    { id: '3', name: 'Dimas', role: 'Legacy', parentId: null, photoUrl: '', period: '2025', order: 2 },
  ];
  const partitioned = partitionOfficersByDivision(officers);
  assert.deepEqual(partitioned.banin.map((o) => o.id), ['1', '3']);
  assert.deepEqual(partitioned.banat.map((o) => o.id), ['2']);
});

test('countDivisionRoots counts root chairs per division and supports excludeId', () => {
  assert.equal(MAX_DIVISION_CHAIRS, 2);
  const officers = [
    { id: 'b1', name: 'A', role: 'Ketua 1', division: 'banin' as const, parentId: null, photoUrl: '', period: '2025', order: 1 },
    { id: 'b2', name: 'B', role: 'Ketua 2', division: 'banin' as const, parentId: null, photoUrl: '', period: '2025', order: 2 },
    { id: 'b3', name: 'C', role: 'Ketua 3', division: 'banin' as const, parentId: null, photoUrl: '', period: '2025', order: 3 },
    { id: 'bsub', name: 'D', role: 'Sekretaris', division: 'banin' as const, parentId: 'b1', photoUrl: '', period: '2025', order: 1 },
    { id: 't1', name: 'E', role: 'Ketua Banat', division: 'banat' as const, parentId: null, photoUrl: '', period: '2025', order: 1 },
    { id: 'leg', name: 'F', role: 'Legacy Root', parentId: null, photoUrl: '', period: '2025', order: 4 },
  ];
  assert.equal(countDivisionRoots(officers, 'banin'), 4);
  assert.equal(countDivisionRoots(officers, 'banin', 'b2'), 3);
  assert.equal(countDivisionRoots(officers, 'banat'), 1);
  assert.equal(countDivisionRoots(officers, 'banat', 't1'), 0);
});

test('normalizeComparableName and findRegisteredMember enforce exact case-insensitive full name match', () => {
  assert.equal(normalizeComparableName('  Raka   Mahendra  '), 'raka mahendra');
  const members = [
    { id: 'm1', fullName: 'Raka Mahendra' },
    { id: 'm2', fullName: 'Nadia Larasati' },
  ];
  assert.equal(findRegisteredMember('  raka   mahendra ', members)?.id, 'm1');
  assert.equal(findRegisteredMember('NADIA LARASATI', members)?.id, 'm2');
  assert.equal(findRegisteredMember('Raka', members), null);
  assert.equal(findRegisteredMember('Orang Asing', members), null);
  assert.equal(findRegisteredMember(' ', members), null);
});

test('officer tree and rank sorting order Ketua, Wakil, Sekretaris, Bendahara, Koordinator, then staff', () => {
  const officers = [
    { id: 'st1', name: 'Dina', role: 'Anggota Publikasi', division: 'banin' as const, parentId: 'k1', photoUrl: '', period: '2025', order: 1 },
    { id: 'bd1', name: 'Arif', role: 'Bendahara Banin', division: 'banin' as const, parentId: 'w1', photoUrl: '', period: '2025', order: 1 },
    { id: 'k1', name: 'Dimas', role: 'Koord. Acara Banin', division: 'banin' as const, parentId: 'w1', photoUrl: '', period: '2025', order: 2 },
    { id: 'sk1', name: 'Gilang', role: 'Sekertaris Banin', division: 'banin' as const, parentId: 'r1', photoUrl: '', period: '2025', order: 1 },
    { id: 'w1', name: 'Bima', role: 'Wakil', division: 'banin' as const, parentId: null, photoUrl: '', period: '2025', order: 2 },
    { id: 'r1', name: 'Raka', role: 'Ketua', division: 'banin' as const, parentId: null, photoUrl: '', period: '2025', order: 1 },
  ];
  const roots = buildOfficerTree(officers);
  assert.equal(getMaxTreeDepth(roots), 3);
  assert.equal(countSubtreeDescendants(roots.find((n) => n.officer.id === 'w1')!), 3);
  assert.equal(getOfficerRank('Ketua', true), 0);
  assert.equal(getOfficerRank('Wakil Ketua', false), 1);
  assert.equal(getOfficerRank('Sekertaris', false), 2);
  assert.equal(getOfficerRank('Bendahara', false), 3);
  assert.equal(getOfficerRank('Koord. Acara', false), 4);
  assert.equal(getOfficerRank('Anggota Publikasi', false), 5);

  const sorted = sortFlattenedOfficersByRank(flattenOfficerTree(roots));
  assert.deepEqual(sorted.map((x) => x.officer.id), ['r1', 'w1', 'sk1', 'bd1', 'k1', 'st1']);
  assert.equal(sorted[0].parent, null);
  assert.equal(sorted[2].parent?.id, 'r1');
});

test('sortMembersAlphabetically sorts A-Z by first name ignoring case and outer whitespace', () => {
  const members = [
    { id: '1', fullName: '  Zara Aulia', role: '', photoUrl: '', order: 1 },
    { id: '2', fullName: 'budi Santoso', role: '', photoUrl: '', order: 2 },
    { id: '3', fullName: 'Ahmad Fauzi', role: '', photoUrl: '', order: 3 },
    { id: '4', fullName: 'Ahmad Alfarizi', role: '', photoUrl: '', order: 4 },
  ];
  assert.deepEqual(
    sortMembersAlphabetically(members).map((m) => m.id),
    ['4', '3', '2', '1']
  );
});

test('getOfficerAkarLevel and getOfficerAkarLabel map tree depth to Akar 1..Akar 6', () => {
  assert.equal(getOfficerAkarLevel(-1), 1);
  assert.equal(getOfficerAkarLabel(0), 'Akar 1');
  assert.equal(getOfficerAkarLabel(1), 'Akar 2');
  assert.equal(getOfficerAkarLabel(2), 'Akar 3');
  assert.equal(getOfficerAkarLabel(3), 'Akar 4');
  assert.equal(getOfficerAkarLabel(4), 'Akar 5');
  assert.equal(getOfficerAkarLabel(5), 'Akar 6');
  assert.equal(getOfficerAkarLabel(9), 'Akar 6');
});
