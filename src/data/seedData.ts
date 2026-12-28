import type {
  Achievement,
  AppearanceSettings,
  Election,
  EventItem,
  GalleryPhoto,
  Member,
  Officer,
  SiteCopySettings,
  SiteSettings,
  SocialSettings,
} from '../types';

export const HERO_IMAGE_URL = './src/assets/images/hero_atmosfer_2018_1798102348802.jpg';
export const REUNI_IMAGE_URL = './src/assets/images/potret_reuni_senja_1798102348772.jpg';
export const WISUDA_IMAGE_URL = './src/assets/images/potret_wisuda_langkah_1798102348377.png';
export const MALAM_IMAGE_URL = './src/assets/images/potret_malam_keakraban_1798102350081.jpg';
export const KARIER_IMAGE_URL = './src/assets/images/cerita_karier_studio_1798102349447.jpg';
export const KULIAH_IMAGE_URL = './src/assets/images/cerita_kuliah_perpus_1798102349804.jpg';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroKicker: 'OFFICIAL WEBSITE',
  slogan: 'Menjaga cerita, merawat kebersamaan bersama.',
  batchName: 'Atmosfer',
  year: String(new Date().getFullYear()),
  heroImageUrl: HERO_IMAGE_URL,
  aboutDescription:
    'Atmosfer adalah ruang arsip digital bersama yang merangkum wajah, jejak karya, perjalanan karier, serta agenda reuni kami sejak tahun pertama melangkah bersama.',
  maleCountOverride: null,
  femaleCountOverride: null,
  footerDescription: 'Menjaga cerita, merawat kebersamaan bersama.',
  footerCredit: 'Dikelola bersama oleh Pengurus Atmosfer.',
};

export const DEFAULT_COPY_SETTINGS: SiteCopySettings = {
  brandName: 'Ikdar 14',
  navHome: 'Home',
  navTentang: 'Tentang',
  navStruktur: 'Struktur',
  navAnggota: 'Anggota',
  navGallery: 'Gallery',
  navPrestasi: 'Prestasi',
  navAcara: 'Acara',
  navVoting: 'Voting',
  navSaran: 'Saran',
  aboutKicker: 'Mengenal Lebih Dekat',
  aboutTitlePrefix: 'Tentang',
  statTotalLabel: 'Total Anggota',
  statMaleLabel: 'Banin',
  statFemaleLabel: 'Banat',
  strukturKicker: 'Koordinasi Angkatan',
  strukturTitle: 'Struktur Pengurus',
  strukturSubtitle:
    'Bagan hierarki kepengurusan Banin dan Banat dengan Ketua dan Wakil terpilih sesuai hasil pemilihan.',
  strukturBaninLabel: 'Banin',
  strukturBanatLabel: 'Banat',
  anggotaKicker: 'Direktori Angkatan',
  anggotaTitle: 'Keluarga Kami',
  anggotaSubtitle: 'Wajah-wajah yang tumbuh bersama sejak hari pertama.',
  anggotaSearchPlaceholder: 'Cari nama atau Instagram...',
  galleryKicker: 'Arsip Dokumentasi',
  galleryTitle: 'Gallery',
  gallerySubtitle:
    'Kepingan momen lintas tahun yang kami bingkai ulang. Klik salah satu potret untuk melihat tampilan penuh.',
  prestasiKicker: 'Jejak Pencapaian',
  prestasiTitle: 'Prestasi',
  prestasiSubtitle:
    'Berbagai penghargaan, karya kolaboratif, dan langkah bermakna yang pernah ditorehkan bersama.',
  acaraKicker: 'Agenda Angkatan',
  acaraTitle: 'Jadwal Acara',
  acaraSubtitle:
    'Urutan agenda disusun otomatis dari tanggal terdekat. Simpan langsung ke Google Calendar atau konfirmasi kehadiran Anda.',
  acaraUpcomingLabel: 'Akan Datang',
  acaraCompletedLabel: 'Selesai',
  votingKicker: 'Partisipasi Tertutup',
  votingTitle: 'Voting & Polling',
  votingSubtitle:
    'Satu akun memiliki satu suara per sesi. Perolehan suara disembunyikan sepenuhnya hingga waktu pengumuman tiba.',
  votingReminderText:
    'Pastikan nama tampilan di menu Profil Saya sudah sesuai nama panggilan/asli Anda sebelum memberikan suara agar admin mudah memverifikasi daftar partisipasi (tanpa melihat pilihan Anda).',
  votingClosedBanner: 'Hasil ditutup hingga pengumuman',
  saranKicker: 'Ruang Aspirasi Tertutup',
  saranTitle: 'Kotak Saran',
  saranSubtitle:
    'Sampaikan ide acara, koreksi data anggota, atau masukan untuk angkatan langsung di sini. Seluruh saran tersimpan aman dan hanya dapat dibaca oleh admin.',
  saranSubmitLabel: 'Kirim Saran',
  footerQuickLinkTitle: 'Quick Link',
  footerCopyrightSuffix: 'Hak cipta kenangan bersama.',
};

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  brandIconUrl: '',
  heroImageUrl: HERO_IMAGE_URL,
  heroImagePosition: 'center',
  heroImageUrlMobile: '',
  heroMobileImagePosition: 'center',
  heroMobileImageFit: 'cover',
  heroOverlayOpacity: 0.55,
  heroTitle: '',
  heroSubtitle: '',
  heroTitleSize: 'lg',
  heroSubtitleSize: 'md',
  heroAlignX: 'center',
  heroAlignY: 'center',
  heroPrimaryCtaLabel: 'Jelajahi Anggota',
  heroSecondaryCtaLabel: 'Lihat Gallery',
  aboutBannerImageUrl: REUNI_IMAGE_URL,
};

export const DEFAULT_SOCIAL_SETTINGS: SocialSettings = {
  instagramUrl: 'https://www.instagram.com',
  instagramLabel: '@atmosfer',
  instagramImageUrl: REUNI_IMAGE_URL,
  spotifyUrl: 'https://open.spotify.com',
  spotifyLabel: 'Playlist Atmosfer',
  spotifyImageUrl: MALAM_IMAGE_URL,
  tiktokUrl: 'https://www.youtube.com',
  tiktokLabel: '@atmosfer',
  tiktokImageUrl: WISUDA_IMAGE_URL,
};

export const SEED_MEMBERS: Member[] = [
  { id: 'mem_01', fullName: 'Raka Mahendra', role: 'Arsitektur & Urban', gender: 'L', handle: '@raka.mh', photoUrl: '', order: 1 },
  { id: 'mem_02', fullName: 'Nadia Larasati', role: 'Analisis Data', gender: 'P', handle: '@nadialaras', photoUrl: '', order: 2 },
  { id: 'mem_03', fullName: 'Bima Prakoso', role: 'Rekayasa Perangkat Lunak', gender: 'L', handle: '@bimaprakoso', photoUrl: '', order: 3 },
  { id: 'mem_04', fullName: 'Ayu Lestari', role: 'Desain Komunikasi', gender: 'P', handle: '@ayulestari', photoUrl: '', order: 4 },
  { id: 'mem_05', fullName: 'Farhan Hidayat', role: 'Energi & Lingkungan', gender: 'L', handle: '@farhanhd', photoUrl: '', order: 5 },
  { id: 'mem_06', fullName: 'Salsa Maharani', role: 'Psikologi Industri', gender: 'P', handle: '@salsamhr', photoUrl: '', order: 6 },
  { id: 'mem_07', fullName: 'Dimas Santoso', role: 'Manajemen Produk', gender: 'L', handle: '@dimas.s', photoUrl: '', order: 7 },
  { id: 'mem_08', fullName: 'Kirana Putri', role: 'Riset Kebijakan', gender: 'P', handle: '@kiranap', photoUrl: '', order: 8 },
  { id: 'mem_09', fullName: 'Arif Rahman', role: 'Keuangan & Investasi', gender: 'L', handle: '@arifrahman', photoUrl: '', order: 9 },
  { id: 'mem_10', fullName: 'Tania Wijaya', role: 'Kedokteran Umum', gender: 'P', handle: '@taniawjy', photoUrl: '', order: 10 },
  { id: 'mem_11', fullName: 'Gilang Ramadhan', role: 'Fotografi Editorial', gender: 'L', handle: '@gilang.lens', photoUrl: '', order: 11 },
  { id: 'mem_12', fullName: 'Citra Anindya', role: 'Hukum Korporasi', gender: 'P', handle: '@citra.anindya', photoUrl: '', order: 12 },
  { id: 'mem_13', fullName: 'Bagas Saputra', role: 'Teknik Sipil', gender: 'L', handle: '@bagassptr', photoUrl: '', order: 13 },
  { id: 'mem_14', fullName: 'Dina Safitri', role: 'Pendidikan & Kurikulum', gender: 'P', handle: '@dinasafitri', photoUrl: '', order: 14 },
  { id: 'mem_15', fullName: 'Yoga Permana', role: 'Kewirausahaan Sosial', gender: 'L', handle: '@yogapermana', photoUrl: '', order: 15 },
  { id: 'mem_16', fullName: 'Hana Azzahra', role: 'Jurnalisme Digital', gender: 'P', handle: '@hana.azz', photoUrl: '', order: 16 },
];

export const SEED_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach_01',
    title: 'Juara 1 Kompetisi Inovasi Kota Berkelanjutan',
    description: 'Tim lintas disiplin angkatan meraih peringkat pertama tingkat nasional melalui gagasan ruang terbuka hijau adaptif.',
    imageUrl: KARIER_IMAGE_URL,
    year: '2021',
    order: 1,
  },
  {
    id: 'ach_02',
    title: 'Penghargaan Angkatan Terkompak Wisuda',
    description: 'Dianugerahkan atas kontribusi kolaboratif tertinggi dalam kepanitiaan bersama, arsip dokumentasi, dan aksi sosial alumni.',
    imageUrl: WISUDA_IMAGE_URL,
    year: '2022',
    order: 2,
  },
  {
    id: 'ach_03',
    title: 'Inisiatif Beasiswa Micro-Grant Pelajar',
    description: 'Menggalang dana sukarela bersama anggota angkatan untuk membantu kebutuhan studi dua belas pelajar di daerah asal.',
    imageUrl: KULIAH_IMAGE_URL,
    year: '2024',
    order: 3,
  },
  {
    id: 'ach_04',
    title: 'Penerima Beasiswa Studi Lanjut Internasional',
    description: 'Enam perwakilan Atmosfer berhasil melanjutkan studi magister dan doktoral di berbagai universitas mitra luar negeri.',
    imageUrl: REUNI_IMAGE_URL,
    year: '2025',
    order: 4,
  },
  {
    id: 'ach_05',
    title: 'Pameran Arsip & Malam Reuni 100% Partisipasi',
    description: 'Menyelenggarakan malam temu lintas kota dengan kehadiran perwakilan dari sembilan domisili serta peluncuran buku tahunan digital.',
    imageUrl: MALAM_IMAGE_URL,
    year: '2026',
    order: 5,
  },
];

export const SEED_OFFICERS: Officer[] = [
  // Struktur Banin (Ketua & Wakil)
  { id: 'off_banin_ketua_1', name: 'Raka Mahendra', role: 'Ketua', division: 'banin', parentId: null, photoUrl: '', period: '2025–2027', order: 1 },
  { id: 'off_banin_ketua_2', name: 'Bima Prakoso', role: 'Wakil', division: 'banin', parentId: null, photoUrl: '', period: '2025–2027', order: 2 },
  { id: 'off_banin_sekre', name: 'Gilang Ramadhan', role: 'Sekretaris Banin', division: 'banin', parentId: 'off_banin_ketua_1', photoUrl: '', period: '2025–2027', order: 1 },
  { id: 'off_banin_benda', name: 'Arif Rahman', role: 'Bendahara Banin', division: 'banin', parentId: 'off_banin_ketua_2', photoUrl: '', period: '2025–2027', order: 1 },
  { id: 'off_banin_acara', name: 'Dimas Santoso', role: 'Koord. Acara Banin', division: 'banin', parentId: 'off_banin_ketua_2', photoUrl: '', period: '2025–2027', order: 2 },
  // Struktur Banat (Ketua & Wakil)
  { id: 'off_banat_ketua_1', name: 'Nadia Larasati', role: 'Ketua', division: 'banat', parentId: null, photoUrl: '', period: '2025–2027', order: 1 },
  { id: 'off_banat_ketua_2', name: 'Ayu Lestari', role: 'Wakil', division: 'banat', parentId: null, photoUrl: '', period: '2025–2027', order: 2 },
  { id: 'off_banat_sekre', name: 'Salsa Maharani', role: 'Sekretaris Banat', division: 'banat', parentId: 'off_banat_ketua_1', photoUrl: '', period: '2025–2027', order: 1 },
  { id: 'off_banat_benda', name: 'Hana Azzahra', role: 'Bendahara Banat', division: 'banat', parentId: 'off_banat_ketua_2', photoUrl: '', period: '2025–2027', order: 1 },
];

export const SEED_GALLERY: GalleryPhoto[] = [
  {
    id: 'gal_01',
    title: 'Makan Malam Reuni Senja',
    caption: 'Meja panjang pertama setelah lima tahun berpisah kota; tawa dan cerita mengalir hingga lewat tengah malam di bawah lampu taman.',
    dateLabel: 'Agustus 2024',
    imageUrl: REUNI_IMAGE_URL,
    span: 'wide',
    order: 1,
  },
  {
    id: 'gal_02',
    title: 'Langkah Usai Wisuda',
    caption: 'Sore keemasan di pelataran gedung utama tepat setelah toga berpindah sisi dan babak baru resmi dimulai.',
    dateLabel: 'September 2022',
    imageUrl: WISUDA_IMAGE_URL,
    span: 'normal',
    order: 2,
  },
  {
    id: 'gal_03',
    title: 'Malam Akustik Angkatan',
    caption: 'Satu gitar pinjaman, deretan lentera hangat, dan lagu lama yang selalu berhasil menyatukan suara semua orang.',
    dateLabel: 'Desember 2021',
    imageUrl: MALAM_IMAGE_URL,
    span: 'normal',
    order: 3,
  },
  {
    id: 'gal_04',
    title: 'Potret Tangga Utama',
    caption: 'Kembali berkumpul di titik awal tempat seluruh perjalanan angkatan Atmosfer bermula.',
    dateLabel: 'November 2025',
    imageUrl: HERO_IMAGE_URL,
    span: 'wide',
    order: 4,
  },
  {
    id: 'gal_05',
    title: 'Ruang Baca & Tugas Akhir',
    caption: 'Malam-malam sunyi di perpustakaan yang diam-diam menjadi saksi lahirnya persahabatan sejati.',
    dateLabel: 'Mei 2022',
    imageUrl: KULIAH_IMAGE_URL,
    span: 'normal',
    order: 5,
  },
  {
    id: 'gal_06',
    title: 'Meja Studio & Karya Pertama',
    caption: 'Malam-malam awal menapaki dunia kerja dari sudut meja kerja yang menghadap lampu kota Jakarta.',
    dateLabel: 'Maret 2024',
    imageUrl: KARIER_IMAGE_URL,
    span: 'wide',
    order: 6,
  },
];

export const SEED_EVENTS: EventItem[] = [
  {
    id: 'evt_01',
    title: 'Reuni Hangat Atmosfer — Edisi Tahunan',
    description: 'Pertemuan tahunan santai dengan sesi bincang lintas profesi, pemutaran arsip video angkatan, dan makan malam bersama.',
    startAt: '2027-02-20T16:00:00+07:00',
    endAt: '2027-02-20T21:00:00+07:00',
    location: 'Taman Langit Courtyard, Bandung',
    imageUrl: REUNI_IMAGE_URL,
  },
  {
    id: 'evt_02',
    title: 'Bincang Karier & Beasiswa Daring',
    description: 'Berbagi pengalaman langsung bersama teman seangkatan seputar transisi karier, riset industri, dan persiapan studi lanjut.',
    startAt: '2027-04-11T19:30:00+07:00',
    endAt: '2027-04-11T21:15:00+07:00',
    location: 'Zoom Meeting (tautan dibagikan di grup)',
    imageUrl: KULIAH_IMAGE_URL,
  },
  {
    id: 'evt_03',
    title: 'Malam Akustik & Buka Bersama',
    description: 'Silaturahmi Ramadan di area terbuka yang dihadiri lebih dari 45 anggota lintas domisili Jabodetabek.',
    startAt: '2026-03-22T17:00:00+07:00',
    endAt: '2026-03-22T20:30:00+07:00',
    location: 'Pelataran Selatan, Jakarta Selatan',
    imageUrl: MALAM_IMAGE_URL,
  },
  {
    id: 'evt_04',
    title: 'Foto Bersama Peringatan Wisuda',
    description: 'Dokumentasi ulang angkatan di tangga utama kampus sekaligus serah terima pengurus periode 2025–2027.',
    startAt: '2025-11-15T08:00:00+07:00',
    endAt: '2025-11-15T12:00:00+07:00',
    location: 'Plaza Gedung Utama',
    imageUrl: HERO_IMAGE_URL,
  },
];

export const SEED_ELECTIONS: Election[] = [
  {
    id: 'elec_lokasi_reuni',
    title: 'Penentuan Kota Tuan Rumah Reuni 2027',
    category: 'Agenda Angkatan',
    description: 'Hasil perolehan suara ditutup sepenuhnya hingga waktu pengumuman tiba agar proses pemilihan tetap objektif dan adil.',
    startAt: '2026-12-01T00:00:00+07:00',
    endAt: '2027-01-15T23:59:00+07:00',
    announceAt: '2027-01-20T19:00:00+07:00',
    status: 'aktif',
    options: [
      { id: 'bandung', label: 'Bandung', description: 'Suasana sejuk dan banyak ruang temu terbuka.' },
      { id: 'yogyakarta', label: 'Yogyakarta', description: 'Titik tengah yang ramah bagi anggota lintas pulau.' },
      { id: 'jakarta', label: 'Jakarta', description: 'Akses transportasi paling mudah untuk akhir pekan.' },
    ],
  },
  {
    id: 'elec_tema_merch',
    title: 'Jajak Pendapat Warna Edisi Merchandise 2026',
    category: 'Polling Kreatif',
    description: 'Polling resmi telah berakhir dan hasil akhir dibuka otomatis setelah waktu pengumuman.',
    startAt: '2026-08-01T00:00:00+07:00',
    endAt: '2026-08-20T23:59:00+07:00',
    announceAt: '2026-08-25T19:00:00+07:00',
    status: 'arsip',
    options: [
      { id: 'obsidian', label: 'Hitam Arang & Teks Perak', description: 'Klasik dan mudah dipadukan.' },
      { id: 'lavender', label: 'Lavender Senja & Navy', description: 'Selaras dengan identitas visual Atmosfer.' },
      { id: 'cobalt', label: 'Biru Kobalt Gelap', description: 'Tegas dan bernuansa malam.' },
    ],
    demoVotes: {
      obsidian: 14,
      lavender: 27,
      cobalt: 9,
    },
  },
];
