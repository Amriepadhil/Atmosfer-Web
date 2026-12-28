import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Achievement,
  AdminEntry,
  AdminLog,
  AppearanceSettings,
  Election,
  EventItem,
  GalleryPhoto,
  Member,
  MemberAdminEntry,
  MemberGender,
  Officer,
  RsvpRecord,
  SiteCopySettings,
  SiteSettings,
  SocialSettings,
  Suggestion,
  SuggestionRecipient,
  SuggestionStatus,
  UserProfile,
  VoteReceipt,
} from '../types';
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
} from '../data/seedData';
import { clampOverlayOpacity, normalizeHeroLayout, normalizeOfficerDivision, normalizeSocialUrl, sanitizeImageUrl, sanitizeWebUrl, slugifyId, sortMembersAlphabetically } from '../utils/yearbook';

const LEGACY_LOCAL_ASSET_FIXES: Record<string, string> = {
  '/src/assets/images/potret_wisuda_langkah_1798102348377.jpg':
    './src/assets/images/potret_wisuda_langkah_1798102348377.png',
  './src/assets/images/potret_wisuda_langkah_1798102348377.jpg':
    './src/assets/images/potret_wisuda_langkah_1798102348377.png',
};

function resolveStoredImageUrl(value: unknown): string {
  const clean = sanitizeImageUrl(String(value || ''));
  if (!clean) return '';
  if (LEGACY_LOCAL_ASSET_FIXES[clean]) return LEGACY_LOCAL_ASSET_FIXES[clean];
  if (clean.startsWith('/src/assets/')) return `.${clean}`;
  return clean;
}

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function tsToDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function memberActorField(actorMemberId?: string): { updatedByMemberId?: string } {
  return actorMemberId ? { updatedByMemberId: actorMemberId } : {};
}

const MAX_FIRESTORE_DOC_BYTES = 950_000;

function estimatePayloadBytes(payload: Record<string, unknown>): number {
  const json = JSON.stringify(payload);
  return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(json).length : json.length;
}

function assertFirestoreDocSize(payload: Record<string, unknown>, label: string): void {
  const bytes = estimatePayloadBytes(payload);
  if (bytes > MAX_FIRESTORE_DOC_BYTES) {
    const kb = Math.round(bytes / 1024);
    throw new Error(
      `Ukuran total ${label} terlalu besar (${kb} KB, batas aman 927 KB). Kurangi ukuran atau jumlah gambar yang diunggah.`
    );
  }
}

async function upsertFirestoreDoc(
  ref: ReturnType<typeof doc>,
  payload: Record<string, unknown>,
  options?: { hasUpdatedAt?: boolean }
): Promise<boolean> {
  const includeUpdatedAt = options?.hasUpdatedAt !== false;
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateDoc(ref, includeUpdatedAt ? { ...payload, updatedAt: serverTimestamp() } : payload);
    return false;
  }
  await setDoc(ref, {
    ...payload,
    createdAt: serverTimestamp(),
    ...(includeUpdatedAt ? { updatedAt: serverTimestamp() } : {}),
  });
  return true;
}

// ---- Public Yearbook Load ----
export interface PublicYearbookData {
  settings: SiteSettings;
  copy: SiteCopySettings;
  appearance: AppearanceSettings;
  social: SocialSettings;
  members: Member[];
  officers: Officer[];
  gallery: GalleryPhoto[];
  achievements: Achievement[];
  events: EventItem[];
  elections: Election[];
  isFromSeed: boolean;
}

function normalizeCopySettings(raw: Record<string, unknown> | null): SiteCopySettings {
  if (!raw) return DEFAULT_COPY_SETTINGS;
  const pick = (key: Exclude<keyof SiteCopySettings, 'updatedAt'>, maxLen: number): string => {
    const val = raw[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.slice(0, maxLen);
    }
    return DEFAULT_COPY_SETTINGS[key];
  };
  return {
    brandName: pick('brandName', 60),
    navHome: pick('navHome', 32),
    navTentang: pick('navTentang', 32),
    navStruktur: pick('navStruktur', 32),
    navAnggota: pick('navAnggota', 32),
    navGallery: pick('navGallery', 32),
    navPrestasi: pick('navPrestasi', 32),
    navAcara: pick('navAcara', 32),
    navVoting: pick('navVoting', 32),
    navSaran: pick('navSaran', 32),
    aboutKicker: pick('aboutKicker', 80),
    aboutTitlePrefix: pick('aboutTitlePrefix', 60),
    statTotalLabel: pick('statTotalLabel', 50),
    statMaleLabel: pick('statMaleLabel', 50),
    statFemaleLabel: pick('statFemaleLabel', 50),
    strukturKicker: pick('strukturKicker', 80),
    strukturTitle: pick('strukturTitle', 80),
    strukturSubtitle: pick('strukturSubtitle', 240),
    strukturBaninLabel: pick('strukturBaninLabel', 40),
    strukturBanatLabel: pick('strukturBanatLabel', 40),
    anggotaKicker: pick('anggotaKicker', 80),
    anggotaTitle: pick('anggotaTitle', 80),
    anggotaSubtitle: pick('anggotaSubtitle', 240),
    anggotaSearchPlaceholder: pick('anggotaSearchPlaceholder', 100),
    galleryKicker: pick('galleryKicker', 80),
    galleryTitle: pick('galleryTitle', 80),
    gallerySubtitle: pick('gallerySubtitle', 240),
    prestasiKicker: pick('prestasiKicker', 80),
    prestasiTitle: pick('prestasiTitle', 80),
    prestasiSubtitle: pick('prestasiSubtitle', 240),
    acaraKicker: pick('acaraKicker', 80),
    acaraTitle: pick('acaraTitle', 80),
    acaraSubtitle: pick('acaraSubtitle', 240),
    acaraUpcomingLabel: pick('acaraUpcomingLabel', 40),
    acaraCompletedLabel: pick('acaraCompletedLabel', 40),
    votingKicker: pick('votingKicker', 80),
    votingTitle: pick('votingTitle', 80),
    votingSubtitle: pick('votingSubtitle', 240),
    votingReminderText: pick('votingReminderText', 300),
    votingClosedBanner: pick('votingClosedBanner', 120),
    saranKicker: pick('saranKicker', 80),
    saranTitle: pick('saranTitle', 80),
    saranSubtitle: pick('saranSubtitle', 280),
    saranSubmitLabel: pick('saranSubmitLabel', 50),
    footerQuickLinkTitle: pick('footerQuickLinkTitle', 50),
    footerCopyrightSuffix: pick('footerCopyrightSuffix', 120),
    updatedAt: tsToDate(raw.updatedAt),
  };
}

export async function loadPublicYearbook(): Promise<PublicYearbookData> {
  try {
    const [
      siteSnap,
      copySnap,
      appearanceSnap,
      socialSnap,
      membersSnap,
      officersSnap,
      gallerySnap,
      achievementsSnap,
      eventsSnap,
      electionsSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'settings', 'site')).catch(() => null),
      getDoc(doc(db, 'settings', 'copy')).catch(() => null),
      getDoc(doc(db, 'settings', 'appearance')).catch(() => null),
      getDoc(doc(db, 'settings', 'social')).catch(() => null),
      getDocs(query(collection(db, 'members'), orderBy('order', 'asc'), limit(300))),
      getDocs(query(collection(db, 'officers'), orderBy('order', 'asc'), limit(80))).catch(() => null),
      getDocs(query(collection(db, 'gallery'), orderBy('order', 'asc'), limit(60))),
      getDocs(query(collection(db, 'achievements'), orderBy('order', 'asc'), limit(60))).catch(() => null),
      getDocs(query(collection(db, 'events'), orderBy('startAt', 'asc'), limit(60))),
      getDocs(query(collection(db, 'elections'), limit(30))),
    ]);

    const siteData = siteSnap?.exists() ? siteSnap.data() : null;
    const settings: SiteSettings = siteData
      ? {
          slogan: String(siteData.slogan || DEFAULT_SITE_SETTINGS.slogan),
          batchName: String(siteData.batchName || DEFAULT_SITE_SETTINGS.batchName),
          year: String(siteData.year || DEFAULT_SITE_SETTINGS.year),
          heroImageUrl: resolveStoredImageUrl(siteData.heroImageUrl) || DEFAULT_SITE_SETTINGS.heroImageUrl,
          heroKicker: String(siteData.heroKicker || DEFAULT_SITE_SETTINGS.heroKicker),
          aboutDescription: typeof siteData.aboutDescription === 'string'
            ? siteData.aboutDescription
            : DEFAULT_SITE_SETTINGS.aboutDescription,
          maleCountOverride:
            typeof siteData.maleCountOverride === 'number' && Number.isFinite(siteData.maleCountOverride)
              ? Math.floor(siteData.maleCountOverride)
              : null,
          femaleCountOverride:
            typeof siteData.femaleCountOverride === 'number' && Number.isFinite(siteData.femaleCountOverride)
              ? Math.floor(siteData.femaleCountOverride)
              : null,
          footerDescription: typeof siteData.footerDescription === 'string'
            ? siteData.footerDescription
            : DEFAULT_SITE_SETTINGS.footerDescription,
          footerCredit: typeof siteData.footerCredit === 'string'
            ? siteData.footerCredit
            : DEFAULT_SITE_SETTINGS.footerCredit,
          updatedAt: tsToDate(siteData.updatedAt),
        }
      : DEFAULT_SITE_SETTINGS;

    const appearanceData = appearanceSnap?.exists() ? appearanceSnap.data() : null;
    const appearance: AppearanceSettings = appearanceData
      ? {
          ...normalizeHeroLayout({
            heroImagePosition: appearanceData.heroImagePosition,
            heroMobileImagePosition: appearanceData.heroMobileImagePosition,
            heroMobileImageFit: appearanceData.heroMobileImageFit,
            heroTitleSize: appearanceData.heroTitleSize,
            heroSubtitleSize: appearanceData.heroSubtitleSize,
            heroAlignX: appearanceData.heroAlignX,
            heroAlignY: appearanceData.heroAlignY,
          }),
          brandIconUrl: resolveStoredImageUrl(appearanceData.brandIconUrl),
          heroImageUrl: resolveStoredImageUrl(appearanceData.heroImageUrl),
          heroImageUrlMobile: resolveStoredImageUrl(appearanceData.heroImageUrlMobile),
          heroOverlayOpacity: clampOverlayOpacity(appearanceData.heroOverlayOpacity, 0.55),
          heroTitle: typeof appearanceData.heroTitle === 'string' ? appearanceData.heroTitle : '',
          heroSubtitle: typeof appearanceData.heroSubtitle === 'string' ? appearanceData.heroSubtitle : '',
          heroPrimaryCtaLabel:
            typeof appearanceData.heroPrimaryCtaLabel === 'string'
              ? appearanceData.heroPrimaryCtaLabel
              : DEFAULT_APPEARANCE_SETTINGS.heroPrimaryCtaLabel,
          heroSecondaryCtaLabel:
            typeof appearanceData.heroSecondaryCtaLabel === 'string'
              ? appearanceData.heroSecondaryCtaLabel
              : DEFAULT_APPEARANCE_SETTINGS.heroSecondaryCtaLabel,
          aboutBannerImageUrl: resolveStoredImageUrl(appearanceData.aboutBannerImageUrl),
          updatedAt: tsToDate(appearanceData.updatedAt),
        }
      : {
          ...DEFAULT_APPEARANCE_SETTINGS,
          heroImageUrl: settings.heroImageUrl || DEFAULT_APPEARANCE_SETTINGS.heroImageUrl,
        };

    const social: SocialSettings = socialSnap?.exists()
      ? {
          instagramUrl: sanitizeWebUrl(String(socialSnap.data().instagramUrl || '')),
          instagramLabel: String(socialSnap.data().instagramLabel || ''),
          instagramImageUrl: resolveStoredImageUrl(socialSnap.data().instagramImageUrl),
          spotifyUrl: sanitizeWebUrl(String(socialSnap.data().spotifyUrl || '')),
          spotifyLabel: String(socialSnap.data().spotifyLabel || ''),
          spotifyImageUrl: resolveStoredImageUrl(socialSnap.data().spotifyImageUrl),
          tiktokUrl: sanitizeWebUrl(String(socialSnap.data().tiktokUrl || '')),
          tiktokLabel: String(socialSnap.data().tiktokLabel || ''),
          tiktokImageUrl: resolveStoredImageUrl(socialSnap.data().tiktokImageUrl),
          updatedAt: tsToDate(socialSnap.data().updatedAt),
        }
      : DEFAULT_SOCIAL_SETTINGS;

    const members: Member[] = sortMembersAlphabetically(
      membersSnap.docs.map((d) => ({
        id: d.id,
        fullName: String(d.data().fullName || ''),
        role: String(d.data().role || ''),
        photoUrl: resolveStoredImageUrl(d.data().photoUrl),
        gender: (d.data().gender === 'L' || d.data().gender === 'P' ? d.data().gender : '') as MemberGender,
        handle: String(d.data().handle || ''),
        order: Number(d.data().order ?? 0),
        createdAt: tsToDate(d.data().createdAt),
        updatedAt: tsToDate(d.data().updatedAt),
      }))
    );

    const officers: Officer[] = officersSnap
      ? officersSnap.docs.map((d) => ({
          id: d.id,
          name: String(d.data().name || ''),
          role: String(d.data().role || ''),
          division: normalizeOfficerDivision(d.data().division),
          parentId: d.data().parentId ? String(d.data().parentId) : null,
          photoUrl: resolveStoredImageUrl(d.data().photoUrl),
          period: String(d.data().period || ''),
          order: Number(d.data().order ?? 0),
          createdAt: tsToDate(d.data().createdAt),
          updatedAt: tsToDate(d.data().updatedAt),
        }))
      : [];

    const gallery: GalleryPhoto[] = gallerySnap.docs.map((d) => ({
      id: d.id,
      title: String(d.data().title || ''),
      caption: String(d.data().caption || ''),
      dateLabel: String(d.data().dateLabel || ''),
      imageUrl: resolveStoredImageUrl(d.data().imageUrl),
      span: (d.data().span === 'wide' || d.data().span === 'tall' ? d.data().span : 'normal') as GalleryPhoto['span'],
      order: Number(d.data().order ?? 0),
      createdAt: tsToDate(d.data().createdAt),
    }));

    const achievements: Achievement[] = achievementsSnap
      ? achievementsSnap.docs.map((d) => ({
          id: d.id,
          title: String(d.data().title || ''),
          description: String(d.data().description || ''),
          imageUrl: resolveStoredImageUrl(d.data().imageUrl),
          year: String(d.data().year || ''),
          order: Number(d.data().order ?? 0),
          createdAt: tsToDate(d.data().createdAt),
          updatedAt: tsToDate(d.data().updatedAt),
        }))
      : [];

    const events: EventItem[] = eventsSnap.docs.map((d) => ({
      id: d.id,
      title: String(d.data().title || ''),
      description: String(d.data().description || ''),
      startAt: tsToIso(d.data().startAt),
      endAt: tsToIso(d.data().endAt),
      location: String(d.data().location || ''),
      imageUrl: resolveStoredImageUrl(d.data().imageUrl),
      createdAt: tsToDate(d.data().createdAt),
      updatedAt: tsToDate(d.data().updatedAt),
    }));

    const elections: Election[] = electionsSnap.docs
      .map((d) => ({
        id: d.id,
        title: String(d.data().title || ''),
        category: String(d.data().category || ''),
        description: String(d.data().description || ''),
        startAt: tsToIso(d.data().startAt),
        endAt: tsToIso(d.data().endAt),
        announceAt: tsToIso(d.data().announceAt),
        status: (d.data().status === 'arsip' ? 'arsip' : 'aktif') as Election['status'],
        options: Array.isArray(d.data().options)
          ? d.data().options.map((opt: Record<string, unknown>) => ({
              id: String(opt.id || ''),
              label: String(opt.label || ''),
              description: opt.description ? String(opt.description) : undefined,
              imageUrl: opt.imageUrl ? resolveStoredImageUrl(opt.imageUrl) : undefined,
            }))
          : [],
        createdAt: tsToDate(d.data().createdAt),
        updatedAt: tsToDate(d.data().updatedAt),
      }))
      .sort((a, b) => new Date(b.announceAt).getTime() - new Date(a.announceAt).getTime());

    const isEmpty =
      members.length === 0 &&
      officers.length === 0 &&
      gallery.length === 0 &&
      achievements.length === 0 &&
      events.length === 0 &&
      elections.length === 0;

    const copy = normalizeCopySettings(copySnap?.exists() ? (copySnap.data() as Record<string, unknown>) : null);

    if (isEmpty) {
      return {
        settings,
        copy,
        appearance,
        social,
        members: SEED_MEMBERS,
        officers: SEED_OFFICERS,
        gallery: SEED_GALLERY,
        achievements: SEED_ACHIEVEMENTS,
        events: SEED_EVENTS,
        elections: SEED_ELECTIONS,
        isFromSeed: true,
      };
    }

    return {
      settings,
      copy,
      appearance,
      social,
      members,
      officers: officers.length > 0 ? officers : SEED_OFFICERS,
      gallery,
      achievements: achievements.length > 0 ? achievements : SEED_ACHIEVEMENTS,
      events,
      elections,
      isFromSeed: false,
    };
  } catch (error) {
    console.error('Gagal memuat data Firestore, menampilkan pratinjau awal:', error);
    return {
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
    };
  }
}

export async function submitSuggestion(payload: {
  recipient: SuggestionRecipient;
  senderName: string;
  senderUid: string | null;
  category: string;
  message: string;
}): Promise<string> {
  const id = genId('sug');
  const cleanMessage = payload.message.trim().slice(0, 1500);
  if (cleanMessage.length < 3) {
    throw new Error('Isi saran minimal 3 karakter.');
  }
  const cleanSender = payload.senderName.trim().slice(0, 80) || 'Anonim';
  const cleanCategory = payload.category.trim().slice(0, 40);
  try {
    await setDoc(doc(db, 'suggestions', id), {
      recipient: payload.recipient,
      senderName: cleanSender,
      senderUid: payload.senderUid || null,
      category: cleanCategory,
      message: cleanMessage,
      status: 'baru',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `suggestions/${id}`);
  }
}

// ---- User-level Actions ----
export async function fetchUserRsvps(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'rsvps'), where('userId', '==', uid), limit(100))
    );
    return snap.docs.map((d) => String(d.data().eventId || ''));
  } catch {
    return [];
  }
}

export async function fetchMemberRsvps(memberId: string, events: EventItem[]): Promise<string[]> {
  if (!memberId || events.length === 0) return [];
  const results = await Promise.all(
    events.slice(0, 60).map(async (ev) => {
      try {
        const snap = await getDoc(doc(db, 'rsvps', `${ev.id}_m_${memberId}`));
        return snap.exists() ? ev.id : null;
      } catch {
        return null;
      }
    })
  );
  return results.filter((id): id is string => Boolean(id));
}

export async function toggleEventRsvp(
  eventId: string,
  uid: string,
  displayName: string,
  currentlyJoined: boolean
): Promise<boolean> {
  const rsvpId = `${eventId}_${uid}`;
  const ref = doc(db, 'rsvps', rsvpId);
  try {
    if (currentlyJoined) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      eventId,
      userId: uid,
      displayName: displayName.trim().slice(0, 100) || 'Anggota',
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, currentlyJoined ? OperationType.DELETE : OperationType.CREATE, `rsvps/${rsvpId}`);
  }
}

export async function confirmMemberEventRsvp(
  eventId: string,
  memberId: string,
  fullName: string
): Promise<void> {
  const rsvpId = `${eventId}_m_${memberId}`;
  const ref = doc(db, 'rsvps', rsvpId);
  try {
    await setDoc(ref, {
      eventId,
      userId: `m_${memberId}`,
      memberId,
      displayName: fullName.slice(0, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rsvps/${rsvpId}`);
  }
}

export async function fetchUserVotes(uid: string): Promise<Record<string, string>> {
  try {
    const snap = await getDocs(
      query(collection(db, 'votes'), where('userId', '==', uid), limit(100))
    );
    const map: Record<string, string> = {};
    for (const d of snap.docs) {
      map[String(d.data().electionId)] = String(d.data().optionId);
    }
    return map;
  } catch {
    return {};
  }
}

export async function fetchMemberVoteReceipts(
  memberId: string,
  elections: Election[]
): Promise<Record<string, string>> {
  if (!memberId || elections.length === 0) return {};
  const entries = await Promise.all(
    elections.slice(0, 30).map(async (el) => {
      try {
        const snap = await getDoc(doc(db, 'voteReceipts', `${el.id}_m_${memberId}`));
        return snap.exists() ? ([el.id, 'voted'] as const) : null;
      } catch {
        return null;
      }
    })
  );
  const map: Record<string, string> = {};
  for (const item of entries) {
    if (item) map[item[0]] = item[1];
  }
  return map;
}

export async function fetchAnnouncedVoteTallies(elections: Election[]): Promise<Record<string, string[]>> {
  const nowMs = Date.now();
  const announced = elections.filter((e) => new Date(e.announceAt).getTime() <= nowMs);
  const result: Record<string, string[]> = {};
  await Promise.all(
    announced.map(async (el) => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'votes'),
            where('electionId', '==', el.id),
            where('announceAt', '<=', new Date()),
            limit(500)
          )
        );
        result[el.id] = snap.docs.map((d) => String(d.data().optionId || ''));
      } catch {
        result[el.id] = [];
      }
    })
  );
  return result;
}

export async function castSealedVote(params: {
  election: Election;
  uid: string;
  memberId?: string;
  voterDisplayName: string;
  optionId: string;
}): Promise<void> {
  const isMemberActor = Boolean(params.memberId);
  const actorUserId = isMemberActor ? `m_${params.memberId}` : params.uid;
  const voteId = isMemberActor
    ? `${params.election.id}_m_${params.memberId}`
    : `${params.election.id}_${params.uid}`;
  const batch = writeBatch(db);
  const announceTs = Timestamp.fromDate(new Date(params.election.announceAt));
  const votePayload: Record<string, unknown> = {
    electionId: params.election.id,
    userId: actorUserId,
    optionId: params.optionId,
    announceAt: announceTs,
    createdAt: serverTimestamp(),
  };
  const receiptPayload: Record<string, unknown> = {
    electionId: params.election.id,
    userId: actorUserId,
    voterDisplayName: isMemberActor
      ? params.voterDisplayName.slice(0, 100)
      : params.voterDisplayName.trim().slice(0, 100) || 'Anggota',
    createdAt: serverTimestamp(),
  };
  if (params.memberId) {
    votePayload.memberId = params.memberId;
    receiptPayload.memberId = params.memberId;
  }
  batch.set(doc(db, 'votes', voteId), votePayload);
  batch.set(doc(db, 'voteReceipts', voteId), receiptPayload);
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `votes/${voteId}`);
  }
}

// ---- Admin Helpers ----
export async function logAdminAction(params: {
  action: string;
  targetType: string;
  targetId: string;
  targetUid?: string | null;
  summary: string;
  adminEmail: string;
  adminUid: string;
  adminMemberId?: string;
}): Promise<void> {
  const id = genId('log');
  const detailText = params.summary.slice(0, 400);
  const trimmedEmail = params.adminEmail.trim().toLowerCase();
  const safeAdminEmail =
    trimmedEmail.length >= 3
      ? trimmedEmail.slice(0, 160)
      : params.adminMemberId
        ? `moderator:${params.adminMemberId}`.slice(0, 160)
        : 'admin';
  try {
    await setDoc(doc(db, 'adminLogs', id), {
      adminEmail: safeAdminEmail,
      adminUid: params.adminMemberId ? `m_${params.adminMemberId}` : params.adminUid,
      ...(params.adminMemberId ? { adminMemberId: params.adminMemberId } : {}),
      targetUid: params.targetUid ? params.targetUid.slice(0, 128) : null,
      targetType: params.targetType.slice(0, 60),
      targetId: params.targetId.slice(0, 160),
      action: params.action.slice(0, 80),
      detail: detailText,
      summary: detailText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Gagal mencatat log admin:', error);
  }
}

export async function fetchAdminAttendance(): Promise<{
  receipts: VoteReceipt[];
  rsvps: RsvpRecord[];
}> {
  const [receiptsRes, rsvpsRes] = await Promise.allSettled([
    getDocs(query(collection(db, 'voteReceipts'), limit(500))),
    getDocs(query(collection(db, 'rsvps'), limit(500))),
  ]);
  const receiptsDocs = receiptsRes.status === 'fulfilled' ? receiptsRes.value.docs : [];
  const rsvpsDocs = rsvpsRes.status === 'fulfilled' ? rsvpsRes.value.docs : [];

  return {
    receipts: receiptsDocs
      .map((d) => ({
        id: d.id,
        electionId: String(d.data().electionId || ''),
        userId: String(d.data().userId || ''),
        memberId: d.data().memberId ? String(d.data().memberId) : undefined,
        voterDisplayName: String(d.data().voterDisplayName || ''),
        createdAt: tsToDate(d.data().createdAt),
      }))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)),
    rsvps: rsvpsDocs
      .map((d) => ({
        id: d.id,
        eventId: String(d.data().eventId || ''),
        userId: String(d.data().userId || ''),
        memberId: d.data().memberId ? String(d.data().memberId) : undefined,
        displayName: String(d.data().displayName || ''),
        createdAt: tsToDate(d.data().createdAt),
      }))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)),
  };
}

export async function loadAdminBundle(): Promise<{
  users: UserProfile[];
  receipts: VoteReceipt[];
  rsvps: RsvpRecord[];
  suggestions: Suggestion[];
  admins: AdminEntry[];
  memberAdmins: MemberAdminEntry[];
  logs: AdminLog[];
  failedSections: string[];
}> {
  const results = await Promise.allSettled([
    getDocs(query(collection(db, 'users'), limit(300))),
    getDocs(query(collection(db, 'voteReceipts'), limit(500))),
    getDocs(query(collection(db, 'rsvps'), limit(500))),
    getDocs(query(collection(db, 'suggestions'), limit(250))),
    getDocs(query(collection(db, 'admins'), limit(50))),
    getDocs(query(collection(db, 'memberAdmins'), limit(100))),
    getDocs(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(100))),
  ]);

  const [usersRes, receiptsRes, rsvpsRes, suggestionsRes, adminsRes, memberAdminsRes, logsRes] = results;
  const failedSections: string[] = [];

  if (usersRes.status === 'rejected') failedSections.push('Pengguna');
  if (receiptsRes.status === 'rejected') failedSections.push('Partisipasi Voting');
  if (rsvpsRes.status === 'rejected') failedSections.push('RSVP');
  if (suggestionsRes.status === 'rejected') failedSections.push('Kotak Saran');
  if (adminsRes.status === 'rejected') failedSections.push('Admin');
  if (memberAdminsRes.status === 'rejected') failedSections.push('Moderator');
  if (logsRes.status === 'rejected') failedSections.push('Log');

  const usersDocs = usersRes.status === 'fulfilled' ? usersRes.value.docs : [];
  const receiptsDocs = receiptsRes.status === 'fulfilled' ? receiptsRes.value.docs : [];
  const rsvpsDocs = rsvpsRes.status === 'fulfilled' ? rsvpsRes.value.docs : [];
  const suggestionsDocs = suggestionsRes.status === 'fulfilled' ? suggestionsRes.value.docs : [];
  const adminsDocs = adminsRes.status === 'fulfilled' ? adminsRes.value.docs : [];
  const memberAdminsDocs = memberAdminsRes.status === 'fulfilled' ? memberAdminsRes.value.docs : [];
  const logsDocs = logsRes.status === 'fulfilled' ? logsRes.value.docs : [];

  return {
    users: usersDocs
      .map((d) => ({
        uid: String(d.data().uid || d.id),
        email: String(d.data().email || ''),
        phoneNumber: d.data().phoneNumber ? String(d.data().phoneNumber) : undefined,
        googleName: String(d.data().googleName || ''),
        displayName: String(d.data().displayName || ''),
        photoURL: sanitizeImageUrl(String(d.data().photoURL || '')),
        createdAt: tsToDate(d.data().createdAt),
        lastLoginAt: tsToDate(d.data().lastLoginAt),
        updatedAt: tsToDate(d.data().updatedAt),
        isBlocked: Boolean(d.data().isBlocked),
        blockedAt: tsToDate(d.data().blockedAt),
        blockedReason: d.data().blockedReason ? String(d.data().blockedReason) : undefined,
      }))
      .sort((a, b) => (b.lastLoginAt?.getTime() ?? 0) - (a.lastLoginAt?.getTime() ?? 0)),
    receipts: receiptsDocs.map((d) => ({
      id: d.id,
      electionId: String(d.data().electionId || ''),
      userId: String(d.data().userId || ''),
      memberId: d.data().memberId ? String(d.data().memberId) : undefined,
      voterDisplayName: String(d.data().voterDisplayName || ''),
      createdAt: tsToDate(d.data().createdAt),
    })),
    rsvps: rsvpsDocs.map((d) => ({
      id: d.id,
      eventId: String(d.data().eventId || ''),
      userId: String(d.data().userId || ''),
      memberId: d.data().memberId ? String(d.data().memberId) : undefined,
      displayName: String(d.data().displayName || ''),
      createdAt: tsToDate(d.data().createdAt),
    })),
    suggestions: suggestionsDocs
      .map((d) => ({
        id: d.id,
        recipient: (d.data().recipient === 'Ketua Angkatan' ? 'Ketua Angkatan' : 'Admin') as SuggestionRecipient,
        senderName: String(d.data().senderName || 'Anonim'),
        senderUid: d.data().senderUid ? String(d.data().senderUid) : null,
        category: String(d.data().category || ''),
        message: String(d.data().message || ''),
        status: (['baru', 'dibaca', 'selesai'].includes(String(d.data().status))
          ? d.data().status
          : 'baru') as SuggestionStatus,
        createdAt: tsToDate(d.data().createdAt),
        updatedAt: tsToDate(d.data().updatedAt),
      }))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)),
    admins: adminsDocs.map((d) => ({
      id: d.id,
      email: String(d.data().email || d.id),
      addedBy: String(d.data().addedBy || ''),
      addedAt: tsToDate(d.data().addedAt),
    })),
    memberAdmins: memberAdminsDocs
      .map((d) => ({
        id: d.id,
        memberId: String(d.data().memberId || d.id),
        fullName: String(d.data().fullName || ''),
        addedBy: String(d.data().addedBy || ''),
        addedAt: tsToDate(d.data().addedAt),
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id')),
    logs: logsDocs.map((d) => ({
      id: d.id,
      adminEmail: String(d.data().adminEmail || ''),
      adminUid: d.data().adminUid ? String(d.data().adminUid) : undefined,
      targetUid: d.data().targetUid ? String(d.data().targetUid) : null,
      targetType: d.data().targetType ? String(d.data().targetType) : undefined,
      targetId: d.data().targetId ? String(d.data().targetId) : undefined,
      action: String(d.data().action || ''),
      detail: String(d.data().detail || d.data().summary || ''),
      summary: d.data().summary ? String(d.data().summary) : undefined,
      createdAt: tsToDate(d.data().createdAt),
    })),
    failedSections,
  };
}

export async function seedInitialDataToFirestore(adminEmail: string, adminUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'site'), {
    slogan: DEFAULT_SITE_SETTINGS.slogan,
    batchName: DEFAULT_SITE_SETTINGS.batchName,
    year: DEFAULT_SITE_SETTINGS.year,
    heroImageUrl: DEFAULT_SITE_SETTINGS.heroImageUrl,
    heroKicker: DEFAULT_SITE_SETTINGS.heroKicker,
    aboutDescription: DEFAULT_SITE_SETTINGS.aboutDescription || '',
    maleCountOverride: null,
    femaleCountOverride: null,
    footerDescription: DEFAULT_SITE_SETTINGS.footerDescription || '',
    footerCredit: DEFAULT_SITE_SETTINGS.footerCredit || '',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'settings', 'appearance'), {
    heroImageUrl: DEFAULT_APPEARANCE_SETTINGS.heroImageUrl,
    heroImagePosition: DEFAULT_APPEARANCE_SETTINGS.heroImagePosition || 'center',
    heroImageUrlMobile: DEFAULT_APPEARANCE_SETTINGS.heroImageUrlMobile || '',
    heroMobileImagePosition: DEFAULT_APPEARANCE_SETTINGS.heroMobileImagePosition || 'center',
    heroMobileImageFit: DEFAULT_APPEARANCE_SETTINGS.heroMobileImageFit || 'cover',
    heroOverlayOpacity: DEFAULT_APPEARANCE_SETTINGS.heroOverlayOpacity,
    heroTitle: DEFAULT_APPEARANCE_SETTINGS.heroTitle || '',
    heroSubtitle: DEFAULT_APPEARANCE_SETTINGS.heroSubtitle || '',
    heroTitleSize: DEFAULT_APPEARANCE_SETTINGS.heroTitleSize || 'lg',
    heroSubtitleSize: DEFAULT_APPEARANCE_SETTINGS.heroSubtitleSize || 'md',
    heroAlignX: DEFAULT_APPEARANCE_SETTINGS.heroAlignX || 'center',
    heroAlignY: DEFAULT_APPEARANCE_SETTINGS.heroAlignY || 'center',
    heroPrimaryCtaLabel: DEFAULT_APPEARANCE_SETTINGS.heroPrimaryCtaLabel ?? 'Jelajahi Anggota',
    heroSecondaryCtaLabel: DEFAULT_APPEARANCE_SETTINGS.heroSecondaryCtaLabel ?? 'Lihat Gallery',
    aboutBannerImageUrl: DEFAULT_APPEARANCE_SETTINGS.aboutBannerImageUrl,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'settings', 'social'), {
    instagramUrl: DEFAULT_SOCIAL_SETTINGS.instagramUrl,
    instagramLabel: DEFAULT_SOCIAL_SETTINGS.instagramLabel,
    instagramImageUrl: DEFAULT_SOCIAL_SETTINGS.instagramImageUrl,
    spotifyUrl: DEFAULT_SOCIAL_SETTINGS.spotifyUrl,
    spotifyLabel: DEFAULT_SOCIAL_SETTINGS.spotifyLabel,
    spotifyImageUrl: DEFAULT_SOCIAL_SETTINGS.spotifyImageUrl,
    tiktokUrl: DEFAULT_SOCIAL_SETTINGS.tiktokUrl,
    tiktokLabel: DEFAULT_SOCIAL_SETTINGS.tiktokLabel,
    tiktokImageUrl: DEFAULT_SOCIAL_SETTINGS.tiktokImageUrl,
    updatedAt: serverTimestamp(),
  });
  for (const m of SEED_MEMBERS) {
    batch.set(doc(db, 'members', m.id), {
      fullName: m.fullName,
      role: m.role,
      photoUrl: m.photoUrl,
      gender: m.gender || '',
      handle: m.handle || '',
      order: m.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const off of SEED_OFFICERS) {
    batch.set(doc(db, 'officers', off.id), {
      name: off.name,
      role: off.role,
      division: normalizeOfficerDivision(off.division),
      parentId: off.parentId,
      photoUrl: off.photoUrl,
      period: off.period,
      order: off.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const g of SEED_GALLERY) {
    batch.set(doc(db, 'gallery', g.id), {
      title: g.title,
      caption: g.caption,
      dateLabel: g.dateLabel,
      imageUrl: g.imageUrl,
      span: g.span,
      order: g.order,
      createdAt: serverTimestamp(),
    });
  }
  for (const ach of SEED_ACHIEVEMENTS) {
    batch.set(doc(db, 'achievements', ach.id), {
      title: ach.title,
      description: ach.description,
      imageUrl: ach.imageUrl,
      year: ach.year,
      order: ach.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const ev of SEED_EVENTS) {
    batch.set(doc(db, 'events', ev.id), {
      title: ev.title,
      description: ev.description,
      startAt: Timestamp.fromDate(new Date(ev.startAt)),
      endAt: Timestamp.fromDate(new Date(ev.endAt)),
      location: ev.location,
      imageUrl: ev.imageUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const el of SEED_ELECTIONS) {
    batch.set(doc(db, 'elections', el.id), {
      title: el.title,
      category: el.category,
      description: el.description,
      startAt: Timestamp.fromDate(new Date(el.startAt)),
      endAt: Timestamp.fromDate(new Date(el.endAt)),
      announceAt: Timestamp.fromDate(new Date(el.announceAt)),
      status: el.status,
      options: el.options.map((o) => ({
        id: o.id,
        label: o.label,
        description: o.description || '',
        imageUrl: o.imageUrl || '',
      })),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    await logAdminAction({
      action: 'SEED_DATA',
      targetType: 'system',
      targetId: 'initial_seed',
      targetUid: null,
      summary: 'Memuat data awal Atmosfer (termasuk struktur pengurus pohon) ke Firestore.',
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

export async function saveSiteSettings(
  settings: SiteSettings,
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const maleOverride =
    typeof settings.maleCountOverride === 'number' && Number.isFinite(settings.maleCountOverride) && settings.maleCountOverride >= 0
      ? Math.min(10000, Math.floor(settings.maleCountOverride))
      : null;
  const femaleOverride =
    typeof settings.femaleCountOverride === 'number' && Number.isFinite(settings.femaleCountOverride) && settings.femaleCountOverride >= 0
      ? Math.min(10000, Math.floor(settings.femaleCountOverride))
      : null;
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      slogan: settings.slogan.trim().slice(0, 240),
      batchName: settings.batchName.trim().slice(0, 80),
      year: settings.year.trim().slice(0, 4),
      heroImageUrl: sanitizeImageUrl(settings.heroImageUrl),
      heroKicker: settings.heroKicker.trim().slice(0, 100),
      aboutDescription: (settings.aboutDescription || '').trim().slice(0, 800),
      maleCountOverride: maleOverride,
      femaleCountOverride: femaleOverride,
      footerDescription: (settings.footerDescription || '').trim().slice(0, 300),
      footerCredit: (settings.footerCredit || '').trim().slice(0, 160),
      ...memberActorField(actorMemberId),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_SITE',
      targetType: 'settings',
      targetId: 'site',
      targetUid: null,
      summary: `Memperbarui pengaturan beranda (${settings.batchName}).`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }
}

export async function saveAppearanceSettings(
  appearance: AppearanceSettings,
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const safeOpacity = clampOverlayOpacity(appearance.heroOverlayOpacity, 0.55);
  const layout = normalizeHeroLayout(appearance);
  const appearancePayload = {
    brandIconUrl: sanitizeImageUrl(appearance.brandIconUrl || ''),
    heroImageUrl: sanitizeImageUrl(appearance.heroImageUrl),
    heroImagePosition: layout.heroImagePosition,
    heroImageUrlMobile: sanitizeImageUrl(appearance.heroImageUrlMobile || ''),
    heroMobileImagePosition: layout.heroMobileImagePosition,
    heroMobileImageFit: layout.heroMobileImageFit,
    heroOverlayOpacity: safeOpacity,
    heroTitle: (appearance.heroTitle || '').trim().slice(0, 120),
    heroSubtitle: (appearance.heroSubtitle || '').trim().slice(0, 240),
    heroTitleSize: layout.heroTitleSize,
    heroSubtitleSize: layout.heroSubtitleSize,
    heroAlignX: layout.heroAlignX,
    heroAlignY: layout.heroAlignY,
    heroPrimaryCtaLabel: (appearance.heroPrimaryCtaLabel ?? '').trim().slice(0, 40),
    heroSecondaryCtaLabel: (appearance.heroSecondaryCtaLabel ?? '').trim().slice(0, 40),
    aboutBannerImageUrl: sanitizeImageUrl(appearance.aboutBannerImageUrl),
    ...memberActorField(actorMemberId),
  };
  assertFirestoreDocSize(appearancePayload, 'pengaturan tampilan');
  try {
    await setDoc(doc(db, 'settings', 'appearance'), {
      ...appearancePayload,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_APPEARANCE',
      targetType: 'settings',
      targetId: 'appearance',
      targetUid: null,
      summary: `Memperbarui kustomisasi hero & banner Tentang (overlay ${safeOpacity}, posisi ${layout.heroAlignX}/${layout.heroAlignY}, font ${layout.heroTitleSize}/${layout.heroSubtitleSize}, HP ${layout.heroMobileImageFit}/${layout.heroMobileImagePosition}).`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/appearance');
  }
}

export async function resetAppearanceSettings(
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'appearance'), {
      brandIconUrl: DEFAULT_APPEARANCE_SETTINGS.brandIconUrl || '',
      heroImageUrl: DEFAULT_APPEARANCE_SETTINGS.heroImageUrl,
      heroImagePosition: DEFAULT_APPEARANCE_SETTINGS.heroImagePosition || 'center',
      heroImageUrlMobile: DEFAULT_APPEARANCE_SETTINGS.heroImageUrlMobile || '',
      heroMobileImagePosition: DEFAULT_APPEARANCE_SETTINGS.heroMobileImagePosition || 'center',
      heroMobileImageFit: DEFAULT_APPEARANCE_SETTINGS.heroMobileImageFit || 'cover',
      heroOverlayOpacity: DEFAULT_APPEARANCE_SETTINGS.heroOverlayOpacity,
      heroTitle: DEFAULT_APPEARANCE_SETTINGS.heroTitle || '',
      heroSubtitle: DEFAULT_APPEARANCE_SETTINGS.heroSubtitle || '',
      heroTitleSize: DEFAULT_APPEARANCE_SETTINGS.heroTitleSize || 'lg',
      heroSubtitleSize: DEFAULT_APPEARANCE_SETTINGS.heroSubtitleSize || 'md',
      heroAlignX: DEFAULT_APPEARANCE_SETTINGS.heroAlignX || 'center',
      heroAlignY: DEFAULT_APPEARANCE_SETTINGS.heroAlignY || 'center',
      heroPrimaryCtaLabel: DEFAULT_APPEARANCE_SETTINGS.heroPrimaryCtaLabel ?? 'Jelajahi Anggota',
      heroSecondaryCtaLabel: DEFAULT_APPEARANCE_SETTINGS.heroSecondaryCtaLabel ?? 'Lihat Gallery',
      aboutBannerImageUrl: DEFAULT_APPEARANCE_SETTINGS.aboutBannerImageUrl,
      ...memberActorField(actorMemberId),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'RESET_APPEARANCE',
      targetType: 'settings',
      targetId: 'appearance',
      targetUid: null,
      summary: 'Mengembalikan tampilan latar, teks, ukuran font, dan posisi hero ke default.',
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/appearance');
  }
}

export async function saveCopySettings(
  copy: SiteCopySettings,
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const s = (v: string | undefined, maxLen: number) => (v ?? '').trim().slice(0, maxLen);
  try {
    await setDoc(doc(db, 'settings', 'copy'), {
      brandName: s(copy.brandName, 60),
      navHome: s(copy.navHome, 32),
      navTentang: s(copy.navTentang, 32),
      navStruktur: s(copy.navStruktur, 32),
      navAnggota: s(copy.navAnggota, 32),
      navGallery: s(copy.navGallery, 32),
      navPrestasi: s(copy.navPrestasi, 32),
      navAcara: s(copy.navAcara, 32),
      navVoting: s(copy.navVoting, 32),
      navSaran: s(copy.navSaran, 32),
      aboutKicker: s(copy.aboutKicker, 80),
      aboutTitlePrefix: s(copy.aboutTitlePrefix, 60),
      statTotalLabel: s(copy.statTotalLabel, 50),
      statMaleLabel: s(copy.statMaleLabel, 50),
      statFemaleLabel: s(copy.statFemaleLabel, 50),
      strukturKicker: s(copy.strukturKicker, 80),
      strukturTitle: s(copy.strukturTitle, 80),
      strukturSubtitle: s(copy.strukturSubtitle, 240),
      strukturBaninLabel: s(copy.strukturBaninLabel, 40),
      strukturBanatLabel: s(copy.strukturBanatLabel, 40),
      anggotaKicker: s(copy.anggotaKicker, 80),
      anggotaTitle: s(copy.anggotaTitle, 80),
      anggotaSubtitle: s(copy.anggotaSubtitle, 240),
      anggotaSearchPlaceholder: s(copy.anggotaSearchPlaceholder, 100),
      galleryKicker: s(copy.galleryKicker, 80),
      galleryTitle: s(copy.galleryTitle, 80),
      gallerySubtitle: s(copy.gallerySubtitle, 240),
      prestasiKicker: s(copy.prestasiKicker, 80),
      prestasiTitle: s(copy.prestasiTitle, 80),
      prestasiSubtitle: s(copy.prestasiSubtitle, 240),
      acaraKicker: s(copy.acaraKicker, 80),
      acaraTitle: s(copy.acaraTitle, 80),
      acaraSubtitle: s(copy.acaraSubtitle, 240),
      acaraUpcomingLabel: s(copy.acaraUpcomingLabel, 40),
      acaraCompletedLabel: s(copy.acaraCompletedLabel, 40),
      votingKicker: s(copy.votingKicker, 80),
      votingTitle: s(copy.votingTitle, 80),
      votingSubtitle: s(copy.votingSubtitle, 240),
      votingReminderText: s(copy.votingReminderText, 300),
      votingClosedBanner: s(copy.votingClosedBanner, 120),
      saranKicker: s(copy.saranKicker, 80),
      saranTitle: s(copy.saranTitle, 80),
      saranSubtitle: s(copy.saranSubtitle, 280),
      saranSubmitLabel: s(copy.saranSubmitLabel, 50),
      footerQuickLinkTitle: s(copy.footerQuickLinkTitle, 50),
      footerCopyrightSuffix: s(copy.footerCopyrightSuffix, 120),
      ...memberActorField(actorMemberId),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_COPY',
      targetType: 'settings',
      targetId: 'copy',
      targetUid: null,
      summary: 'Memperbarui teks dan label halaman web.',
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/copy');
  }
}

export async function resetCopySettings(
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  try {
    await saveCopySettings(DEFAULT_COPY_SETTINGS, adminEmail, adminUid, actorMemberId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/copy');
  }
}

export async function saveSocialSettings(
  social: SocialSettings,
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const ig = normalizeSocialUrl(social.instagramUrl);
  const sp = normalizeSocialUrl(social.spotifyUrl);
  const yt = normalizeSocialUrl(social.tiktokUrl);
  if (!ig.valid) throw new Error(`Instagram: ${ig.error}`);
  if (!sp.valid) throw new Error(`Spotify: ${sp.error}`);
  if (!yt.valid) throw new Error(`YouTube: ${yt.error}`);
  const socialPayload = {
    instagramUrl: ig.url.slice(0, 500),
    instagramLabel: social.instagramLabel.trim().slice(0, 80),
    instagramImageUrl: sanitizeImageUrl(social.instagramImageUrl),
    spotifyUrl: sp.url.slice(0, 500),
    spotifyLabel: social.spotifyLabel.trim().slice(0, 80),
    spotifyImageUrl: sanitizeImageUrl(social.spotifyImageUrl),
    tiktokUrl: yt.url.slice(0, 500),
    tiktokLabel: social.tiktokLabel.trim().slice(0, 80),
    tiktokImageUrl: sanitizeImageUrl(social.tiktokImageUrl),
    ...memberActorField(actorMemberId),
  };
  assertFirestoreDocSize(socialPayload, 'media sosial');
  try {
    await setDoc(doc(db, 'settings', 'social'), {
      ...socialPayload,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_SOCIAL',
      targetType: 'settings',
      targetId: 'social',
      targetUid: null,
      summary: 'Memperbarui tautan & pratinjau kartu media sosial angkatan.',
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/social');
  }
}

export async function saveAchievement(
  input: Omit<Achievement, 'id'> & { id?: string },
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const isNew = !input.id;
  const id = input.id || genId('ach');
  const cleanYear = input.year.trim().replace(/\D/g, '').slice(0, 4);
  const payload = {
    title: input.title.trim().slice(0, 140),
    description: input.description.trim().slice(0, 600),
    imageUrl: sanitizeImageUrl(input.imageUrl),
    year: cleanYear.length === 4 ? cleanYear : '',
    order: Math.min(10000, Math.max(0, Math.floor(Number(input.order) || 0))),
    ...memberActorField(actorMemberId),
  };
  let created = isNew;
  try {
    if (isNew) {
      await setDoc(doc(db, 'achievements', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      created = await upsertFirestoreDoc(doc(db, 'achievements', id), payload);
    }
    await logAdminAction({
      action: created ? 'ADD_ACHIEVEMENT' : 'UPDATE_ACHIEVEMENT',
      targetType: 'achievements',
      targetId: id,
      targetUid: null,
      summary: `${created ? 'Menambahkan' : 'Memperbarui'} prestasi: ${input.title}`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `achievements/${id}`);
  }
}

export async function deleteAchievement(
  id: string,
  title: string,
  adminEmail: string,
  adminUid: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'achievements', id));
    await logAdminAction({
      action: 'DELETE_ACHIEVEMENT',
      targetType: 'achievements',
      targetId: id,
      targetUid: null,
      summary: `Menghapus prestasi: ${title}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `achievements/${id}`);
  }
}

export async function saveOfficer(
  input: Omit<Officer, 'id'> & { id?: string },
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const isNew = !input.id;
  const id = input.id || genId('off');
  const cleanParent = input.parentId && input.parentId !== id ? input.parentId : null;
  const division = normalizeOfficerDivision(input.division);
  const divisionLabel = division === 'banat' ? 'Banat' : 'Banin';
  const payload = {
    name: input.name.trim().slice(0, 100),
    role: input.role.trim().slice(0, 80),
    division,
    parentId: cleanParent,
    photoUrl: sanitizeImageUrl(input.photoUrl),
    period: input.period.trim().slice(0, 40) || '2025–2027',
    order: Math.min(1000, Math.max(0, Math.floor(Number(input.order) || 0))),
    ...memberActorField(actorMemberId),
  };
  let created = isNew;
  try {
    if (isNew) {
      await setDoc(doc(db, 'officers', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const targetRef = doc(db, 'officers', id);
      const targetSnap = await getDoc(targetRef);
      if (targetSnap.exists()) {
        await updateDoc(targetRef, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        created = false;
      } else {
        // If editing a seed officer while the officers collection is still empty,
        // persist the rest of the seed tree so sibling nodes do not disappear on reload.
        const isSeedOfficer = SEED_OFFICERS.some((o) => o.id === id);
        if (isSeedOfficer) {
          const existingSnap = await getDocs(query(collection(db, 'officers'), limit(1)));
          if (existingSnap.empty) {
            const batch = writeBatch(db);
            for (const off of SEED_OFFICERS) {
              if (off.id === id) {
                batch.set(targetRef, {
                  ...payload,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.set(doc(db, 'officers', off.id), {
                  name: off.name,
                  role: off.role,
                  division: normalizeOfficerDivision(off.division),
                  parentId: off.parentId,
                  photoUrl: off.photoUrl,
                  period: off.period,
                  order: Math.min(1000, Math.max(0, Math.floor(Number(off.order) || 0))),
                  ...memberActorField(actorMemberId),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }
            await batch.commit();
            created = false;
          } else {
            await setDoc(targetRef, {
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            created = true;
          }
        } else {
          await setDoc(targetRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          created = true;
        }
      }
    }
    await logAdminAction({
      action: created ? 'ADD_OFFICER' : 'UPDATE_OFFICER',
      targetType: 'officers',
      targetId: id,
      targetUid: null,
      summary: `${created ? 'Menambahkan' : 'Memperbarui'} pengurus ${divisionLabel}: ${input.role} - ${input.name}`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `officers/${id}`);
  }
}

export async function deleteOfficer(
  id: string,
  name: string,
  childrenToReparent: Officer[],
  newParentId: string | null,
  adminEmail: string,
  adminUid: string
): Promise<void> {
  try {
    const childSnaps = await Promise.all(
      childrenToReparent.map((child) => getDoc(doc(db, 'officers', child.id)))
    );
    const batch = writeBatch(db);
    childrenToReparent.forEach((child, idx) => {
      if (childSnaps[idx]?.exists()) {
        batch.update(doc(db, 'officers', child.id), {
          parentId: newParentId && newParentId !== child.id ? newParentId : null,
          updatedAt: serverTimestamp(),
        });
      }
    });
    batch.delete(doc(db, 'officers', id));
    await batch.commit();
    await logAdminAction({
      action: 'DELETE_OFFICER',
      targetType: 'officers',
      targetId: id,
      targetUid: null,
      summary: `Menghapus pengurus: ${name}${childrenToReparent.length > 0 ? ` (${childrenToReparent.length} divisi dipindahkan)` : ''}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `officers/${id}`);
  }
}

export async function updateSuggestionStatus(
  id: string,
  status: SuggestionStatus,
  adminEmail: string,
  adminUid: string,
  senderUid?: string | null
): Promise<void> {
  try {
    await updateDoc(doc(db, 'suggestions', id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_SUGGESTION_STATUS',
      targetType: 'suggestions',
      targetId: id,
      targetUid: senderUid || null,
      summary: `Mengubah status saran (${id}) menjadi "${status}".`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suggestions/${id}`);
  }
}

export async function deleteSuggestion(
  id: string,
  adminEmail: string,
  adminUid: string,
  senderUid?: string | null
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'suggestions', id));
    await logAdminAction({
      action: 'DELETE_SUGGESTION',
      targetType: 'suggestions',
      targetId: id,
      targetUid: senderUid || null,
      summary: `Menghapus saran (${id}).`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suggestions/${id}`);
  }
}

export async function saveMember(
  input: Omit<Member, 'id'> & { id?: string },
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const isNew = !input.id;
  const id = input.id || genId('mem');
  const cleanGender: MemberGender = input.gender === 'L' || input.gender === 'P' ? input.gender : '';
  const cleanHandle = (input.handle || '').trim().slice(0, 60);
  const payload = {
    fullName: input.fullName.trim().slice(0, 100),
    role: input.role.trim().slice(0, 80),
    photoUrl: sanitizeImageUrl(input.photoUrl),
    gender: cleanGender,
    handle: cleanHandle,
    order: Math.min(10000, Math.max(0, Math.floor(Number(input.order) || 0))),
    ...memberActorField(actorMemberId),
  };
  let created = isNew;
  try {
    if (isNew) {
      await setDoc(doc(db, 'members', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      created = await upsertFirestoreDoc(doc(db, 'members', id), payload);
    }
    await logAdminAction({
      action: created ? 'ADD_MEMBER' : 'UPDATE_MEMBER',
      targetType: 'members',
      targetId: id,
      summary: `${created ? 'Menambahkan' : 'Memperbarui'} anggota: ${input.fullName}`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `members/${id}`);
  }
}

export async function updateOwnMemberProfile(
  memberId: string,
  fullName: string,
  photoUrl: string
): Promise<{ fullName: string; photoUrl: string }> {
  const cleanName = fullName.trim().slice(0, 100);
  if (cleanName.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }
  const cleanPhotoUrl = sanitizeImageUrl(photoUrl);
  try {
    await updateDoc(doc(db, 'members', memberId), {
      fullName: cleanName,
      photoUrl: cleanPhotoUrl,
      updatedAt: serverTimestamp(),
    });
    return { fullName: cleanName, photoUrl: cleanPhotoUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members/${memberId}`);
  }
}

export async function deleteMember(id: string, name: string, adminEmail: string, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'members', id));
    await logAdminAction({
      action: 'DELETE_MEMBER',
      targetType: 'members',
      targetId: id,
      summary: `Menghapus anggota: ${name}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members/${id}`);
  }
}

export async function saveGalleryPhoto(
  input: Omit<GalleryPhoto, 'id'> & { id?: string },
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const isNew = !input.id;
  const id = input.id || genId('gal');
  const url = sanitizeImageUrl(input.imageUrl);
  if (!url) throw new Error('Pilih file gambar yang valid terlebih dahulu.');
  const payload = {
    title: input.title.trim().slice(0, 120),
    caption: input.caption.trim().slice(0, 360),
    dateLabel: input.dateLabel.trim().slice(0, 60),
    imageUrl: url,
    span: input.span,
    order: Math.min(1000, Math.max(0, Math.floor(Number(input.order) || 0))),
    ...memberActorField(actorMemberId),
  };
  let created = isNew;
  try {
    if (isNew) {
      await setDoc(doc(db, 'gallery', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      created = await upsertFirestoreDoc(doc(db, 'gallery', id), payload, { hasUpdatedAt: false });
    }
    await logAdminAction({
      action: created ? 'ADD_GALLERY' : 'UPDATE_GALLERY',
      targetType: 'gallery',
      targetId: id,
      summary: `${created ? 'Menambahkan' : 'Memperbarui'} foto: ${input.title}`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `gallery/${id}`);
  }
}

export async function deleteGalleryPhoto(id: string, title: string, adminEmail: string, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gallery', id));
    await logAdminAction({
      action: 'DELETE_GALLERY',
      targetType: 'gallery',
      targetId: id,
      summary: `Menghapus foto galeri: ${title}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
  }
}

export async function saveEvent(
  input: Omit<EventItem, 'id'> & { id?: string },
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const isNew = !input.id;
  const id = input.id || genId('evt');
  const startDate = new Date(input.startAt);
  const endDate = new Date(input.endAt || input.startAt);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    throw new Error('Tanggal mulai atau selesai acara tidak valid.');
  }
  if (endDate.getTime() < startDate.getTime()) {
    throw new Error('Waktu selesai acara tidak boleh lebih awal dari waktu mulai.');
  }
  const payload = {
    title: input.title.trim().slice(0, 140),
    description: input.description.trim().slice(0, 1200),
    startAt: Timestamp.fromDate(startDate),
    endAt: Timestamp.fromDate(endDate),
    location: input.location.trim().slice(0, 200),
    imageUrl: sanitizeImageUrl(input.imageUrl),
    ...memberActorField(actorMemberId),
  };
  let created = isNew;
  try {
    if (isNew) {
      await setDoc(doc(db, 'events', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      created = await upsertFirestoreDoc(doc(db, 'events', id), payload);
    }
    await logAdminAction({
      action: created ? 'ADD_EVENT' : 'UPDATE_EVENT',
      targetType: 'events',
      targetId: id,
      summary: `${created ? 'Menambahkan' : 'Memperbarui'} acara: ${input.title}`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `events/${id}`);
  }
}

export async function deleteEvent(id: string, title: string, adminEmail: string, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'events', id));
    await logAdminAction({
      action: 'DELETE_EVENT',
      targetType: 'events',
      targetId: id,
      summary: `Menghapus acara: ${title}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `events/${id}`);
  }
}

export async function saveElection(
  input: Omit<Election, 'id' | 'demoVotes'> & { id?: string },
  adminEmail: string,
  adminUid: string,
  actorMemberId?: string
): Promise<void> {
  const isNew = !input.id;
  const id = input.id || `elec_${slugifyId(input.title)}_${Date.now().toString(36).slice(-4)}`;
  const startDate = new Date(input.startAt);
  const endDate = new Date(input.endAt);
  const announceDate = new Date(input.announceAt);
  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    Number.isNaN(announceDate.getTime())
  ) {
    throw new Error('Tanggal mulai, penutupan, atau pengumuman voting tidak valid.');
  }
  if (endDate.getTime() < startDate.getTime()) {
    throw new Error('Waktu tutup voting tidak boleh lebih awal dari waktu mulai.');
  }
  if (announceDate.getTime() < endDate.getTime()) {
    throw new Error('Waktu pengumuman hasil tidak boleh lebih awal dari waktu tutup voting.');
  }
  const usedOptionIds = new Set<string>();
  const cleanOptions = input.options
    .filter((o) => o.label.trim().length > 0)
    .slice(0, 20)
    .map((o, idx) => {
      const baseId = o.id && /^[a-zA-Z0-9_-]+$/.test(o.id) ? o.id.slice(0, 56) : `opt_${idx + 1}`;
      let uniqueId = baseId;
      let suffix = 2;
      while (usedOptionIds.has(uniqueId)) {
        uniqueId = `${baseId.slice(0, 52)}_${suffix++}`;
      }
      usedOptionIds.add(uniqueId);
      return {
        id: uniqueId,
        label: o.label.trim().slice(0, 100),
        description: (o.description || '').trim().slice(0, 240),
        imageUrl: sanitizeImageUrl(o.imageUrl || ''),
      };
    });
  if (cleanOptions.length < 2) {
    throw new Error('Minimal diperlukan 2 opsi pilihan voting.');
  }
  const payload = {
    title: input.title.trim().slice(0, 140),
    category: input.category.trim().slice(0, 60),
    description: input.description.trim().slice(0, 1000),
    startAt: Timestamp.fromDate(startDate),
    endAt: Timestamp.fromDate(endDate),
    announceAt: Timestamp.fromDate(announceDate),
    status: input.status,
    options: cleanOptions,
    ...memberActorField(actorMemberId),
  };
  assertFirestoreDocSize(
    { ...payload, startAt: input.startAt, endAt: input.endAt, announceAt: input.announceAt },
    'sesi voting'
  );
  try {
    let created = isNew;
    if (isNew) {
      await setDoc(doc(db, 'elections', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      created = await upsertFirestoreDoc(doc(db, 'elections', id), payload);
    }
    await logAdminAction({
      action: created ? 'ADD_ELECTION' : 'UPDATE_ELECTION',
      targetType: 'elections',
      targetId: id,
      summary: `${created ? 'Membuat' : 'Memperbarui'} sesi voting: ${input.title}`,
      adminEmail,
      adminUid,
      adminMemberId: actorMemberId,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `elections/${id}`);
  }
}

export async function deleteElection(id: string, title: string, adminEmail: string, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'elections', id));
    await logAdminAction({
      action: 'DELETE_ELECTION',
      targetType: 'elections',
      targetId: id,
      summary: `Menghapus sesi voting: ${title}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `elections/${id}`);
  }
}

export async function addAdminEmail(email: string, addedBy: string, adminUid: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!/^[^/\s]+@[^/\s]+\.[^/\s]+$/.test(clean)) {
    throw new Error('Format email admin tidak valid.');
  }
  try {
    await setDoc(doc(db, 'admins', clean), {
      email: clean,
      addedBy,
      addedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'ADD_ADMIN',
      targetType: 'admins',
      targetId: clean,
      summary: `Menambahkan email admin: ${clean}`,
      adminEmail: addedBy,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${clean}`);
  }
}

export async function removeAdminEmail(email: string, adminEmail: string, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', email.toLowerCase()));
    await logAdminAction({
      action: 'REMOVE_ADMIN',
      targetType: 'admins',
      targetId: email.toLowerCase(),
      summary: `Menghapus email admin: ${email.toLowerCase()}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${email}`);
  }
}

export async function checkMemberAdmin(memberId: string): Promise<boolean> {
  if (!memberId) return false;
  try {
    const snap = await getDoc(doc(db, 'memberAdmins', memberId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function addMemberAdmin(
  member: Pick<Member, 'id' | 'fullName'>,
  addedBy: string,
  adminUid: string
): Promise<void> {
  const cleanId = member.id.trim();
  const cleanName = member.fullName.trim().slice(0, 100);
  if (!cleanId || !cleanName) {
    throw new Error('Pilih anggota terdaftar yang valid terlebih dahulu.');
  }
  try {
    await setDoc(doc(db, 'memberAdmins', cleanId), {
      memberId: cleanId,
      fullName: cleanName,
      addedBy: addedBy.toLowerCase().slice(0, 160),
      addedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'ADD_MEMBER_ADMIN',
      targetType: 'memberAdmins',
      targetId: cleanId,
      summary: `Menambahkan moderator: ${cleanName}`,
      adminEmail: addedBy,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `memberAdmins/${cleanId}`);
  }
}

export async function removeMemberAdmin(
  memberId: string,
  fullName: string,
  adminEmail: string,
  adminUid: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memberAdmins', memberId));
    await logAdminAction({
      action: 'REMOVE_MEMBER_ADMIN',
      targetType: 'memberAdmins',
      targetId: memberId,
      summary: `Menghapus akses moderator: ${fullName}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `memberAdmins/${memberId}`);
  }
}

export async function setUserBlockedStatus(
  targetUser: UserProfile,
  blocked: boolean,
  reason: string,
  adminEmail: string,
  adminUid: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      isBlocked: blocked,
      blockedAt: blocked ? serverTimestamp() : null,
      blockedReason: blocked ? reason.trim().slice(0, 300) || 'Tindakan anti-spam oleh admin' : '',
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: blocked ? 'BLOCK_USER' : 'UNBLOCK_USER',
      targetType: 'users',
      targetId: targetUser.uid,
      targetUid: targetUser.uid,
      summary: `${blocked ? 'Memblokir' : 'Membuka blokir'} akun ${targetUser.displayName} (${targetUser.email})${blocked && reason.trim() ? `: ${reason.trim().slice(0, 120)}` : '.'}`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function cancelVoteByAdmin(
  receipt: VoteReceipt,
  adminEmail: string,
  adminUid: string
): Promise<void> {
  const voteId = receipt.id || `${receipt.electionId}_${receipt.userId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'votes', voteId));
  batch.delete(doc(db, 'voteReceipts', voteId));
  try {
    await batch.commit();
    await logAdminAction({
      action: 'CANCEL_VOTE',
      targetType: 'votes',
      targetId: voteId,
      targetUid: receipt.userId,
      summary: `Membatalkan suara ${receipt.voterDisplayName} pada sesi ${receipt.electionId}.`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `votes/${voteId}`);
  }
}

export async function cancelRsvpByAdmin(
  rsvp: RsvpRecord,
  adminEmail: string,
  adminUid: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rsvps', rsvp.id));
    await logAdminAction({
      action: 'CANCEL_RSVP',
      targetType: 'rsvps',
      targetId: rsvp.id,
      targetUid: rsvp.userId,
      summary: `Membatalkan RSVP ${rsvp.displayName} pada acara ${rsvp.eventId}.`,
      adminEmail,
      adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rsvps/${rsvp.id}`);
  }
}

export async function batchCancelAllUserActivityAndBlock(params: {
  targetUser: UserProfile;
  receipts: VoteReceipt[];
  rsvps: RsvpRecord[];
  suggestions: Suggestion[];
  reason: string;
  adminEmail: string;
  adminUid: string;
}): Promise<{ deletedVotes: number; deletedRsvps: number; deletedSuggestions: number }> {
  const { targetUser, receipts, rsvps, suggestions, reason, adminEmail, adminUid } = params;
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const rec of receipts) {
    const voteId = rec.id || `${rec.electionId}_${rec.userId}`;
    ops.push((b) => b.delete(doc(db, 'votes', voteId)));
    ops.push((b) => b.delete(doc(db, 'voteReceipts', voteId)));
  }
  for (const rsvp of rsvps) {
    ops.push((b) => b.delete(doc(db, 'rsvps', rsvp.id)));
  }
  for (const sg of suggestions) {
    ops.push((b) => b.delete(doc(db, 'suggestions', sg.id)));
  }

  const cleanReason = reason.trim().slice(0, 300) || 'Diblokir & seluruh aktivitas dibatalkan oleh admin (anti-spam)';
  ops.push((b) =>
    b.update(doc(db, 'users', targetUser.uid), {
      isBlocked: true,
      blockedAt: serverTimestamp(),
      blockedReason: cleanReason,
      updatedAt: serverTimestamp(),
    })
  );

  // Chunk into batches <= 400 operations (Firestore limit is 500)
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const applyOp of ops.slice(i, i + CHUNK_SIZE)) {
        applyOp(batch);
      }
      await batch.commit();
    }

    await logAdminAction({
      action: 'PURGE_AND_BLOCK_USER',
      targetType: 'users',
      targetId: targetUser.uid,
      targetUid: targetUser.uid,
      summary: `Membatalkan semua aktivitas & memblokir ${targetUser.displayName}: ${receipts.length} vote, ${rsvps.length} RSVP, ${suggestions.length} saran.`,
      adminEmail,
      adminUid,
    });

    return {
      deletedVotes: receipts.length,
      deletedRsvps: rsvps.length,
      deletedSuggestions: suggestions.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${targetUser.uid}`);
  }
}
