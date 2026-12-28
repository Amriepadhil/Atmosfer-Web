export type GallerySpan = 'wide' | 'tall' | 'normal';
export type ElectionStatus = 'aktif' | 'arsip';
export type SuggestionRecipient = 'Admin' | 'Ketua Angkatan';
export type SuggestionStatus = 'baru' | 'dibaca' | 'selesai';

export type MemberGender = 'L' | 'P' | '';
export type OfficerDivision = 'banin' | 'banat';

export interface SiteSettings {
  slogan: string;
  batchName: string;
  year: string;
  heroImageUrl: string;
  heroKicker: string;
  aboutDescription?: string;
  maleCountOverride?: number | null;
  femaleCountOverride?: number | null;
  footerDescription?: string;
  footerCredit?: string;
  updatedAt?: Date | null;
}

export interface SiteCopySettings {
  // Brand & Navigasi
  brandName: string;
  navHome: string;
  navTentang: string;
  navStruktur: string;
  navAnggota: string;
  navGallery: string;
  navPrestasi: string;
  navAcara: string;
  navVoting: string;
  navSaran: string;
  // Tentang
  aboutKicker: string;
  aboutTitlePrefix: string;
  statTotalLabel: string;
  statMaleLabel: string;
  statFemaleLabel: string;
  // Struktur Pengurus
  strukturKicker: string;
  strukturTitle: string;
  strukturSubtitle: string;
  strukturBaninLabel: string;
  strukturBanatLabel: string;
  // Anggota
  anggotaKicker: string;
  anggotaTitle: string;
  anggotaSubtitle: string;
  anggotaSearchPlaceholder: string;
  // Gallery
  galleryKicker: string;
  galleryTitle: string;
  gallerySubtitle: string;
  // Prestasi
  prestasiKicker: string;
  prestasiTitle: string;
  prestasiSubtitle: string;
  // Acara
  acaraKicker: string;
  acaraTitle: string;
  acaraSubtitle: string;
  acaraUpcomingLabel: string;
  acaraCompletedLabel: string;
  // Voting
  votingKicker: string;
  votingTitle: string;
  votingSubtitle: string;
  votingReminderText: string;
  votingClosedBanner: string;
  // Kotak Saran
  saranKicker: string;
  saranTitle: string;
  saranSubtitle: string;
  saranSubmitLabel: string;
  // Footer
  footerQuickLinkTitle: string;
  footerCopyrightSuffix: string;
  updatedAt?: Date | null;
}

export type HeroTitleSize = 'sm' | 'md' | 'lg' | 'xl';
export type HeroSubtitleSize = 'sm' | 'md' | 'lg';
export type HeroAlignX = 'left' | 'center' | 'right';
export type HeroAlignY = 'top' | 'center' | 'bottom';
export type HeroImagePosition = 'top' | 'center' | 'bottom';
export type HeroMobileImagePosition = 'left' | 'center' | 'right' | 'top' | 'bottom';
export type HeroMobileImageFit = 'cover' | 'contain';

export interface AppearanceSettings {
  brandIconUrl?: string;
  heroImageUrl: string;
  heroImagePosition?: HeroImagePosition;
  heroImageUrlMobile?: string;
  heroMobileImagePosition?: HeroMobileImagePosition;
  heroMobileImageFit?: HeroMobileImageFit;
  heroOverlayOpacity: number;
  heroTitle?: string;
  heroSubtitle?: string;
  heroTitleSize?: HeroTitleSize;
  heroSubtitleSize?: HeroSubtitleSize;
  heroAlignX?: HeroAlignX;
  heroAlignY?: HeroAlignY;
  heroPrimaryCtaLabel?: string;
  heroSecondaryCtaLabel?: string;
  aboutBannerImageUrl: string;
  updatedAt?: Date | null;
}

export interface SocialSettings {
  instagramUrl: string;
  instagramLabel: string;
  instagramImageUrl: string;
  spotifyUrl: string;
  spotifyLabel: string;
  spotifyImageUrl: string;
  tiktokUrl: string;
  tiktokLabel: string;
  tiktokImageUrl: string;
  updatedAt?: Date | null;
}

export interface AdminEntry {
  id: string;
  email: string;
  addedBy: string;
  addedAt?: Date | null;
}

export interface MemberAdminEntry {
  id: string;
  memberId: string;
  fullName: string;
  addedBy: string;
  addedAt?: Date | null;
}

export interface UserProfile {
  uid: string;
  email: string;
  phoneNumber?: string;
  googleName: string;
  displayName: string;
  photoURL: string;
  createdAt?: Date | null;
  lastLoginAt?: Date | null;
  updatedAt?: Date | null;
  isBlocked: boolean;
  blockedAt?: Date | null;
  blockedReason?: string;
  memberNameCompleted?: boolean;
}

export interface Member {
  id: string;
  fullName: string;
  role: string;
  photoUrl: string;
  gender?: MemberGender;
  handle?: string;
  order: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  year: string;
  order: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface Officer {
  id: string;
  name: string;
  role: string;
  division?: OfficerDivision;
  parentId: string | null;
  photoUrl: string;
  period: string;
  order: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface Suggestion {
  id: string;
  recipient: SuggestionRecipient;
  senderName: string;
  senderUid: string | null;
  category: string;
  message: string;
  status: SuggestionStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  caption: string;
  dateLabel: string;
  imageUrl: string;
  span: GallerySpan;
  order: number;
  createdAt?: Date | null;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  startAt: string; // ISO string for UI handling; stored as Firestore Timestamp
  endAt: string;   // ISO string for UI handling; stored as Firestore Timestamp
  location: string;
  imageUrl: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface RsvpRecord {
  id: string;
  eventId: string;
  userId: string;
  memberId?: string;
  displayName: string;
  createdAt?: Date | null;
}

export interface ElectionOption {
  id: string;
  label: string;
  description?: string;
  imageUrl?: string;
}

export interface Election {
  id: string;
  title: string;
  category: string;
  description: string;
  startAt: string;    // ISO string
  endAt: string;      // ISO string
  announceAt: string; // ISO string
  status: ElectionStatus;
  options: ElectionOption[];
  demoVotes?: Record<string, number>; // Read-only preview tally for archived seed election only
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface VoteRecord {
  id: string;
  electionId: string;
  userId: string;
  optionId: string;
  announceAt: string;
  createdAt?: Date | null;
}

export interface VoteReceipt {
  id: string;
  electionId: string;
  userId: string;
  memberId?: string;
  voterDisplayName: string;
  createdAt?: Date | null;
}

export interface AdminLog {
  id: string;
  adminEmail: string;
  adminUid?: string;
  targetUid: string | null;
  targetType?: string;
  targetId?: string;
  action: string;
  detail: string;
  summary?: string;
  createdAt?: Date | null;
}
