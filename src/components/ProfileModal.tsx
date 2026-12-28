import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, Save, X } from 'lucide-react';
import type { Member, UserProfile } from '../types';
import { formatReadableError } from '../lib/firebase';
import { SmartImage } from './SmartImage';
import { ImageFileInput } from './ImageFileInput';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile | null;
  member?: Member | null;
  isFromSeed?: boolean;
  onClose: () => void;
  onSaveDisplayName: (name: string, photoURL?: string) => Promise<void>;
  onSaveMemberProfile?: (memberId: string, fullName: string, photoUrl: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

export function ProfileModal({
  open,
  profile,
  member = null,
  isFromSeed = false,
  onClose,
  onSaveDisplayName,
  onSaveMemberProfile,
  onLogout,
}: ProfileModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [photoInput, setPhotoInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const backdropMouseDownRef = useRef(false);

  const isAccountMode = Boolean(profile);
  const isMemberMode = !isAccountMode && Boolean(member);

  useEffect(() => {
    if (!open) return;
    if (profile) {
      setNameInput(profile.displayName || profile.googleName || '');
      setPhotoInput(profile.photoURL || '');
    } else if (member) {
      setNameInput(member.fullName || '');
      setPhotoInput(member.photoUrl || '');
    }
    setFeedback(null);
  }, [open, profile, member]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || (!isAccountMode && !isMemberMode) || typeof document === 'undefined') return null;

  const displayName = isAccountMode ? profile!.displayName : member!.fullName;
  const subLabel = isAccountMode
    ? profile!.email || profile!.phoneNumber || '-'
    : member!.role || 'Anggota Terdaftar';
  const maxNameLength = isAccountMode ? 80 : 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setFeedback({ type: 'err', text: 'Nama minimal 2 karakter.' });
      return;
    }
    if (isMemberMode && isFromSeed) {
      setFeedback({
        type: 'err',
        text: 'Data anggota masih berupa data awal. Admin perlu memuat data ke Firestore terlebih dahulu.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      if (isAccountMode) {
        await onSaveDisplayName(trimmed, photoInput);
        setFeedback({ type: 'ok', text: 'Nama dan foto profil berhasil disimpan.' });
      } else if (member && onSaveMemberProfile) {
        await onSaveMemberProfile(member.id, trimmed, photoInput);
        setFeedback({ type: 'ok', text: 'Nama dan foto profil berhasil diperbarui.' });
      }
    } catch (error) {
      setFeedback({ type: 'err', text: formatReadableError(error) });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profil Saya"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#090A0F]/94 p-3 sm:p-4"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropMouseDownRef.current && e.target === e.currentTarget) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        className="animate-modal-settle panel-surface flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
          <h3 className="font-serif-italic text-xl text-white sm:text-2xl">Profil Saya</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-white hover:bg-white/10 sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5">
          <div className="flex items-center gap-3 sm:gap-4">
            <SmartImage
              src={photoInput}
              alt={nameInput || displayName}
              fallbackLabel={nameInput || displayName}
              variant="portrait"
              className="h-14 w-14 shrink-0 rounded-full border border-white/15 sm:h-16 sm:w-16"
              imgClassName="h-full w-full object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white sm:text-base">
                {nameInput.trim() || displayName}
              </p>
              <p className="truncate text-[11px] text-[#B9B6CE] sm:text-xs">{subLabel}</p>
            </div>
          </div>

          {profile?.isBlocked && (
            <p className="rounded-lg border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
              Akun Anda sedang dibatasi oleh admin.{' '}
              {profile.blockedReason ? `Alasan: ${profile.blockedReason}` : ''}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 border-t border-white/10 pt-4">
            <ImageFileInput
              label="Foto Profil"
              value={photoInput}
              onChange={setPhotoInput}
              previewShape="circle"
              defaultAspect="1:1"
              maxDimension={800}
              maxChars={520_000}
              disabled={saving}
              compact
            />

            <div>
              <label
                htmlFor="profile-display-name"
                className="mb-1 block text-xs font-medium text-[#D8D6E6]"
              >
                {isAccountMode ? 'Nama Tampilan' : 'Nama Lengkap'}
              </label>
              <input
                id="profile-display-name"
                type="text"
                maxLength={maxNameLength}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                disabled={saving}
                className="w-full rounded-lg border border-white/15 bg-[#12141C]/85 px-3 py-2 text-sm text-white focus:border-[#B5A8E5] focus:outline-none disabled:opacity-60"
              />
            </div>

            {feedback && (
              <p
                role="status"
                className={`rounded-lg border px-3 py-2 text-xs ${
                  feedback.type === 'ok'
                    ? 'border-[#0CC47E]/35 bg-[#0CC47E]/12 text-[#BFF6E1]'
                    : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                }`}
              >
                {feedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] transition-opacity hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </form>

          <div className="flex justify-end border-t border-white/10 pt-3.5">
            <button
              type="button"
              onClick={async () => {
                await onLogout();
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-[#E4E2F0] hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {isAccountMode ? 'Keluar Akun' : 'Ganti Nama'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
