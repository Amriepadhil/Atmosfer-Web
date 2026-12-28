import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAP_ADMIN_EMAIL = 'amrielukman72@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function formatReadableError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('Quota exceeded')) {
    return 'Kuota harian Firestore sementara penuh. Silakan coba kembali besok setelah reset.';
  }
  if (message.includes('permission-denied') || message.includes('Missing or insufficient permissions')) {
    return 'Akses ditolak. Pastikan Anda sudah login dengan akun yang sesuai atau belum diblokir.';
  }
  if (message.includes('popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum proses selesai.';
  }
  if (message.includes('popup-blocked')) {
    return 'Jendela popup diblokir browser. Izinkan popup untuk melanjutkan login Google.';
  }
  if (message.includes('operation-not-allowed')) {
    return 'Metode login ini belum diaktifkan di Firebase Console. Aktifkan provider terkait pada menu Authentication > Sign-in method.';
  }
  if (message.includes('unauthorized-domain')) {
    return 'Domain aplikasi belum diizinkan di Firebase Console (Authentication > Settings > Authorized domains).';
  }
  if (message.includes('invalid-phone-number')) {
    return 'Format nomor handphone tidak valid. Gunakan format seperti 081234567890 atau +6281234567890.';
  }
  if (message.includes('invalid-verification-code')) {
    return 'Kode OTP salah. Periksa kembali kode 6 digit yang dikirim ke nomor Anda.';
  }
  if (message.includes('code-expired') || message.includes('session-expired')) {
    return 'Kode OTP sudah kedaluwarsa. Silakan kirim ulang kode baru.';
  }
  if (message.includes('too-many-requests')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (message.includes('quota-exceeded')) {
    return 'Kuota pengiriman SMS sementara penuh. Silakan coba beberapa saat lagi atau masuk dengan Google/Email.';
  }
  if (message.includes('captcha-check-failed')) {
    return 'Verifikasi keamanan (reCAPTCHA) gagal. Muat ulang halaman lalu coba kembali.';
  }
  if (message.includes('invalid-email')) {
    return 'Format alamat email tidak valid.';
  }
  if (message.includes('invalid-action-code') || message.includes('expired-action-code')) {
    return 'Tautan masuk email sudah kedaluwarsa atau pernah digunakan. Silakan kirim tautan baru.';
  }
  if (message.startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as FirestoreErrorInfo;
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Akses ditolak oleh aturan keamanan Firestore. Periksa status login atau hak akses admin.';
      }
      return parsed.error;
    } catch {
      return message;
    }
  }
  return message;
}
