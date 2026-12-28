import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  isSignInWithEmailLink,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  formatReadableError,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { UserProfile } from '../types';
import { sanitizeImageUrl, validateAuthEmail, validateAuthPhoneNumber } from '../utils/yearbook';

const PENDING_EMAIL_LINK_KEY = 'ikdar14_pending_email_link';
const GUEST_MODE_KEY = 'ikdar14_guest_mode';

function readInitialGuestMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(GUEST_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isGuest: boolean;
  authReady: boolean;
  profileLoaded: boolean;
  isAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  emailLinkSentTo: string | null;
  pendingEmailLinkConfirmation: boolean;
  phoneOtpSentTo: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  sendEmailSignInLink: (rawEmail: string) => Promise<void>;
  completeEmailSignInLink: (rawEmail?: string) => Promise<void>;
  clearEmailLinkState: () => void;
  sendPhoneOtp: (rawPhone: string, recaptchaContainerId: string) => Promise<void>;
  verifyPhoneOtp: (rawCode: string) => Promise<void>;
  resetPhoneOtp: () => void;
  logout: () => Promise<void>;
  updateOwnDisplayName: (newDisplayName: string, newPhotoURL?: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function getAccountMeta(firebaseUser: User) {
  const emailLower = (firebaseUser.email || '').toLowerCase();
  const phoneNumber = firebaseUser.phoneNumber || '';
  const defaultLabel =
    firebaseUser.displayName ||
    (emailLower ? emailLower.split('@')[0] : '') ||
    phoneNumber ||
    'Anggota';
  const googleName = defaultLabel.slice(0, 120);
  const photoURL = sanitizeImageUrl(firebaseUser.photoURL || '');
  const hasVerifiedEmail = Boolean(firebaseUser.emailVerified && emailLower);
  return { emailLower, phoneNumber, googleName, photoURL, hasVerifiedEmail };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(readInitialGuestMode);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailLinkSentTo, setEmailLinkSentTo] = useState<string | null>(null);
  const [pendingEmailLinkConfirmation, setPendingEmailLinkConfirmation] = useState(false);
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const latestUidRef = useRef<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const cleanupRecaptcha = useCallback(() => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore widget clear errors if DOM container was already unmounted
      }
      recaptchaRef.current = null;
    }
  }, []);

  const enterGuestMode = useCallback(() => {
    setAuthError(null);
    setIsGuest(true);
    try {
      window.sessionStorage.setItem(GUEST_MODE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const exitGuestMode = useCallback(() => {
    setAuthError(null);
    setIsGuest(false);
    try {
      window.sessionStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const syncUserProfileAndRole = useCallback(async (firebaseUser: User) => {
    const { emailLower, phoneNumber, googleName, photoURL, hasVerifiedEmail } =
      getAccountMeta(firebaseUser);

    // 1. Resolve bootstrap admin immediately only for verified admin email
    const isBootstrap = hasVerifiedEmail && emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    if (isBootstrap) {
      setIsAdmin(true);
    }

    // 2. Check / sync profile document without overwriting user-edited displayName
    const userRef = doc(db, 'users', firebaseUser.uid);
    const syncProfilePromise = (async () => {
      try {
        const snap = await getDoc(userRef);
        let currentProfile: UserProfile;
        if (!snap.exists()) {
          const initialDisplayName = googleName.slice(0, 80) || 'Anggota';
          const payload: Record<string, unknown> = {
            uid: firebaseUser.uid,
            email: emailLower,
            googleName,
            displayName: initialDisplayName,
            photoURL,
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            isBlocked: false,
            memberNameCompleted: false,
          };
          if (phoneNumber) {
            payload.phoneNumber = phoneNumber;
          }
          await setDoc(userRef, payload);
          currentProfile = {
            uid: firebaseUser.uid,
            email: emailLower,
            ...(phoneNumber ? { phoneNumber } : {}),
            googleName,
            displayName: initialDisplayName,
            photoURL,
            createdAt: new Date(),
            lastLoginAt: new Date(),
            updatedAt: new Date(),
            isBlocked: false,
            memberNameCompleted: false,
          };
        } else {
          const data = snap.data();
          const storedPhoto = sanitizeImageUrl(String(data.photoURL || ''));
          const effectivePhoto = storedPhoto.startsWith('data:image/') ? storedPhoto : photoURL;
          await updateDoc(userRef, {
            googleName,
            photoURL: effectivePhoto,
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          currentProfile = {
            uid: String(data.uid || firebaseUser.uid),
            email: String(data.email ?? emailLower),
            ...(data.phoneNumber || phoneNumber
              ? { phoneNumber: String(data.phoneNumber || phoneNumber) }
              : {}),
            googleName,
            displayName: String(data.displayName || googleName),
            photoURL: effectivePhoto,
            createdAt: toDate(data.createdAt),
            lastLoginAt: new Date(),
            updatedAt: new Date(),
            isBlocked: Boolean(data.isBlocked),
            blockedAt: toDate(data.blockedAt),
            blockedReason: data.blockedReason ? String(data.blockedReason) : undefined,
            memberNameCompleted: Boolean(data.memberNameCompleted),
          };
        }
        if (latestUidRef.current !== firebaseUser.uid) return;
        setProfile(currentProfile);
      } catch (error) {
        if (latestUidRef.current === firebaseUser.uid) {
          console.error('Gagal menyinkronkan profil pengguna:', error);
        }
      } finally {
        if (latestUidRef.current === firebaseUser.uid) {
          setProfileLoaded(true);
        }
      }
    })();

    const checkAdminPromise = isBootstrap
      ? Promise.resolve()
      : (async () => {
          if (hasVerifiedEmail) {
            try {
              const adminSnap = await getDoc(doc(db, 'admins', emailLower));
              if (latestUidRef.current === firebaseUser.uid) {
                setIsAdmin(adminSnap.exists());
              }
            } catch (error) {
              if (latestUidRef.current === firebaseUser.uid) {
                console.error('Gagal memeriksa status admin:', error);
              }
            }
          } else if (latestUidRef.current === firebaseUser.uid) {
            setIsAdmin(false);
          }
        })();

    await Promise.all([syncProfilePromise, checkAdminPromise]);
  }, []);

  // Auto-detect incoming Email Link sign-in URL on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const href = window.location.href;
    if (!isSignInWithEmailLink(auth, href)) return;

    let savedEmail = '';
    try {
      savedEmail = window.localStorage.getItem(PENDING_EMAIL_LINK_KEY) || '';
    } catch {
      savedEmail = '';
    }

    if (!savedEmail) {
      setPendingEmailLinkConfirmation(true);
      return;
    }

    setAuthBusy(true);
    setAuthError(null);
    signInWithEmailLink(auth, savedEmail, href)
      .then(() => {
        try {
          window.localStorage.removeItem(PENDING_EMAIL_LINK_KEY);
        } catch {
          // ignore storage errors
        }
        setPendingEmailLinkConfirmation(false);
        setEmailLinkSentTo(null);
        window.history.replaceState(null, '', window.location.pathname);
      })
      .catch((error) => {
        setAuthError(formatReadableError(error));
        setPendingEmailLinkConfirmation(true);
      })
      .finally(() => {
        setAuthBusy(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      latestUidRef.current = nextUser?.uid ?? null;
      setUser(nextUser);
      if (nextUser) {
        setIsGuest(false);
        try {
          window.sessionStorage.removeItem(GUEST_MODE_KEY);
        } catch {
          // ignore storage errors
        }
        setProfileLoaded(false);
        setPhoneOtpSentTo(null);
        confirmationRef.current = null;
        cleanupRecaptcha();
        await syncUserProfileAndRole(nextUser);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setProfileLoaded(true);
      }
      if (active && latestUidRef.current === (nextUser?.uid ?? null)) {
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
      cleanupRecaptcha();
    };
  }, [cleanupRecaptcha, syncUserProfileAndRole]);

  const loginWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(formatReadableError(error));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const sendEmailSignInLink = useCallback(async (rawEmail: string) => {
    const check = validateAuthEmail(rawEmail);
    if (!check.valid) {
      throw new Error(check.error || 'Format alamat email tidak valid.');
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const actionCodeSettings = {
        url: window.location.origin + window.location.pathname,
        handleCodeInApp: true,
      };
      await sendSignInLinkToEmail(auth, check.value, actionCodeSettings);
      try {
        window.localStorage.setItem(PENDING_EMAIL_LINK_KEY, check.value);
      } catch {
        // ignore storage errors
      }
      setEmailLinkSentTo(check.value);
    } catch (error) {
      const readable = formatReadableError(error);
      setAuthError(readable);
      throw new Error(readable);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const completeEmailSignInLink = useCallback(async (rawEmail?: string) => {
    const href = window.location.href;
    if (!isSignInWithEmailLink(auth, href)) {
      setPendingEmailLinkConfirmation(false);
      return;
    }
    let emailToUse = rawEmail || '';
    if (!emailToUse) {
      try {
        emailToUse = window.localStorage.getItem(PENDING_EMAIL_LINK_KEY) || '';
      } catch {
        emailToUse = '';
      }
    }
    const check = validateAuthEmail(emailToUse);
    if (!check.valid) {
      throw new Error(check.error || 'Masukkan alamat email yang digunakan untuk tautan masuk.');
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithEmailLink(auth, check.value, href);
      try {
        window.localStorage.removeItem(PENDING_EMAIL_LINK_KEY);
      } catch {
        // ignore storage errors
      }
      setPendingEmailLinkConfirmation(false);
      setEmailLinkSentTo(null);
      window.history.replaceState(null, '', window.location.pathname);
    } catch (error) {
      const readable = formatReadableError(error);
      setAuthError(readable);
      throw new Error(readable);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearEmailLinkState = useCallback(() => {
    setEmailLinkSentTo(null);
    setPendingEmailLinkConfirmation(false);
    setAuthError(null);
    try {
      window.localStorage.removeItem(PENDING_EMAIL_LINK_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const sendPhoneOtp = useCallback(
    async (rawPhone: string, recaptchaContainerId: string) => {
      const check = validateAuthPhoneNumber(rawPhone);
      if (!check.valid) {
        throw new Error(check.error || 'Nomor handphone tidak valid.');
      }
      setAuthBusy(true);
      setAuthError(null);
      try {
        cleanupRecaptcha();
        const container = document.getElementById(recaptchaContainerId);
        if (!container) {
          throw new Error('Komponen verifikasi reCAPTCHA belum siap. Silakan muat ulang halaman.');
        }
        const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
          size: 'invisible',
        });
        recaptchaRef.current = verifier;
        const confirmation = await signInWithPhoneNumber(auth, check.value, verifier);
        confirmationRef.current = confirmation;
        setPhoneOtpSentTo(check.value);
      } catch (error) {
        cleanupRecaptcha();
        const readable = formatReadableError(error);
        setAuthError(readable);
        throw new Error(readable);
      } finally {
        setAuthBusy(false);
      }
    },
    [cleanupRecaptcha]
  );

  const verifyPhoneOtp = useCallback(async (rawCode: string) => {
    const code = rawCode.replace(/\D/g, '').trim();
    if (code.length !== 6) {
      throw new Error('Kode OTP harus terdiri dari 6 digit angka.');
    }
    if (!confirmationRef.current) {
      throw new Error('Sesi OTP tidak ditemukan. Silakan kirim ulang kode OTP.');
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      await confirmationRef.current.confirm(code);
      confirmationRef.current = null;
      setPhoneOtpSentTo(null);
    } catch (error) {
      const readable = formatReadableError(error);
      setAuthError(readable);
      throw new Error(readable);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const resetPhoneOtp = useCallback(() => {
    confirmationRef.current = null;
    setPhoneOtpSentTo(null);
    setAuthError(null);
    cleanupRecaptcha();
  }, [cleanupRecaptcha]);

  const logout = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      setIsGuest(false);
      try {
        window.sessionStorage.removeItem(GUEST_MODE_KEY);
      } catch {
        // ignore storage errors
      }
      await signOut(auth);
      setEmailLinkSentTo(null);
      setPhoneOtpSentTo(null);
      confirmationRef.current = null;
      cleanupRecaptcha();
    } catch (error) {
      setAuthError(formatReadableError(error));
    } finally {
      setAuthBusy(false);
    }
  }, [cleanupRecaptcha]);

  const updateOwnDisplayName = useCallback(
    async (newDisplayName: string, newPhotoURL?: string) => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');
      const trimmed = newDisplayName.trim().slice(0, 80);
      if (trimmed.length < 2) throw new Error('Nama anggota minimal 2 karakter.');
      const { emailLower, phoneNumber, googleName, photoURL } = getAccountMeta(user);
      const hasPhotoOverride = newPhotoURL !== undefined;
      const sanitizedOverride = hasPhotoOverride ? sanitizeImageUrl(newPhotoURL) : '';
      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const finalPhoto = hasPhotoOverride ? sanitizedOverride : photoURL;
          const payload: Record<string, unknown> = {
            uid: user.uid,
            email: emailLower,
            googleName,
            displayName: trimmed,
            photoURL: finalPhoto,
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            isBlocked: false,
            memberNameCompleted: true,
          };
          if (phoneNumber) {
            payload.phoneNumber = phoneNumber;
          }
          await setDoc(userRef, payload);
          setProfile({
            uid: user.uid,
            email: emailLower,
            ...(phoneNumber ? { phoneNumber } : {}),
            googleName,
            displayName: trimmed,
            photoURL: finalPhoto,
            createdAt: new Date(),
            lastLoginAt: new Date(),
            updatedAt: new Date(),
            isBlocked: false,
            memberNameCompleted: true,
          });
        } else {
          const existingData = snap.data();
          const finalPhoto = hasPhotoOverride
            ? sanitizedOverride
            : sanitizeImageUrl(String(existingData.photoURL || photoURL));
          const patch: Record<string, unknown> = {
            displayName: trimmed,
            memberNameCompleted: true,
            updatedAt: serverTimestamp(),
          };
          if (hasPhotoOverride) {
            patch.photoURL = sanitizedOverride;
          }
          await updateDoc(userRef, patch);
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  displayName: trimmed,
                  photoURL: finalPhoto,
                  memberNameCompleted: true,
                  updatedAt: new Date(),
                }
              : {
                  uid: String(existingData.uid || user.uid),
                  email: String(existingData.email ?? emailLower),
                  ...(existingData.phoneNumber || phoneNumber
                    ? { phoneNumber: String(existingData.phoneNumber || phoneNumber) }
                    : {}),
                  googleName: String(existingData.googleName || googleName),
                  displayName: trimmed,
                  photoURL: finalPhoto,
                  createdAt: toDate(existingData.createdAt),
                  lastLoginAt: new Date(),
                  updatedAt: new Date(),
                  isBlocked: Boolean(existingData.isBlocked),
                  blockedAt: toDate(existingData.blockedAt),
                  blockedReason: existingData.blockedReason
                    ? String(existingData.blockedReason)
                    : undefined,
                  memberNameCompleted: true,
                }
          );
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  const refreshProfile = useCallback(async () => {
    if (user) {
      await syncUserProfileAndRole(user);
    }
  }, [syncUserProfileAndRole, user]);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      isGuest,
      authReady,
      profileLoaded,
      isAdmin,
      authBusy,
      authError,
      emailLinkSentTo,
      pendingEmailLinkConfirmation,
      phoneOtpSentTo,
      clearAuthError,
      loginWithGoogle,
      enterGuestMode,
      exitGuestMode,
      sendEmailSignInLink,
      completeEmailSignInLink,
      clearEmailLinkState,
      sendPhoneOtp,
      verifyPhoneOtp,
      resetPhoneOtp,
      logout,
      updateOwnDisplayName,
      refreshProfile,
    }),
    [
      user,
      profile,
      isGuest,
      authReady,
      profileLoaded,
      isAdmin,
      authBusy,
      authError,
      emailLinkSentTo,
      pendingEmailLinkConfirmation,
      phoneOtpSentTo,
      clearAuthError,
      loginWithGoogle,
      enterGuestMode,
      exitGuestMode,
      sendEmailSignInLink,
      completeEmailSignInLink,
      clearEmailLinkState,
      sendPhoneOtp,
      verifyPhoneOtp,
      resetPhoneOtp,
      logout,
      updateOwnDisplayName,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
