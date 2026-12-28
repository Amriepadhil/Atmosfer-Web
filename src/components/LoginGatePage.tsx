import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, LogOut, Shield, Sparkles, User } from 'lucide-react';
import { BackgroundOrnaments } from './Ornaments';
import { sanitizeImageUrl, validateMemberName } from '../utils/yearbook';

interface LoginGatePageProps {
  brandIconUrl?: string;
  brandName?: string;
  authReady: boolean;
  directoryReady: boolean;
  authBusy: boolean;
  authError: string | null;
  gateNotice?: string | null;
  nonAdminGoogleEmail?: string | null;
  initialName?: string;
  onClearError: () => void;
  onVerifyAndEnter: (fullName: string) => { ok: boolean; error?: string };
  onLoginAdmin: () => Promise<void>;
  onLogoutGoogle?: () => Promise<void>;
}

export function LoginGatePage({
  brandIconUrl,
  brandName = 'Ikdar 14',
  authReady,
  directoryReady,
  authBusy,
  authError,
  gateNotice,
  nonAdminGoogleEmail,
  initialName = '',
  onClearError,
  onVerifyAndEnter,
  onLoginAdmin,
  onLogoutGoogle,
}: LoginGatePageProps) {
  const [fullName, setFullName] = useState(initialName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [iconFailed, setIconFailed] = useState(false);

  const iconSrc = sanitizeImageUrl(brandIconUrl || '');
  const isReady = authReady && directoryReady;

  useEffect(() => {
    setIconFailed(false);
  }, [iconSrc]);

  useEffect(() => {
    if (initialName) {
      setFullName((prev) => prev || initialName);
    }
  }, [initialName]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isReady) return;
    const check = validateMemberName(fullName);
    setFullName(check.value);
    if (!check.valid) {
      setNameError(check.error || 'Nama lengkap wajib diisi.');
      return;
    }
    const result = onVerifyAndEnter(check.value);
    if (!result.ok) {
      setNameError(
        result.error ||
          'Nama tidak terdaftar. Hanya anggota yang didaftarkan oleh admin yang dapat masuk.'
      );
      return;
    }
    setNameError(null);
    onClearError();
  };

  return (
    <div className="atmosfer-canvas relative flex min-h-screen w-full items-center justify-center overflow-x-hidden px-4 py-10 text-[#F1F0F7]">
      <BackgroundOrnaments />

      <div className="animate-page-fade relative z-10 w-full max-w-md">
        <div className="panel-surface rounded-2xl border border-white/12 bg-[#141722] p-6 sm:p-8">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 inline-flex items-center gap-2.5">
              {iconSrc && !iconFailed ? (
                <img
                  src={iconSrc}
                  alt={`Ikon ${brandName}`}
                  onError={() => setIconFailed(true)}
                  className="h-10 w-10 shrink-0 rounded-full border border-white/20 bg-white/5 object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#B5A8E5]/45 bg-[#B5A8E5]/15 text-[#D3C9F2]"
                >
                  <Sparkles className="h-5 w-5" />
                </span>
              )}
              <h1 className="font-serif-italic text-3xl font-medium tracking-tight text-white">
                {brandName}
              </h1>
            </div>

            {!isReady ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <Loader2 className="h-6 w-6 animate-spin text-[#D3C9F2]" aria-hidden="true" />
                <p className="text-sm text-[#B9B6CE]">Memeriksa daftar anggota terdaftar...</p>
              </div>
            ) : (
              <p className="text-xs text-[#A8A6BF]">
                Masukkan nama lengkap terdaftar untuk masuk.
              </p>
            )}
          </div>

          {isReady && (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {gateNotice && (
                <p
                  role="status"
                  className="rounded-xl border border-[#B5A8E5]/35 bg-[#B5A8E5]/12 px-4 py-3 text-xs leading-relaxed text-[#EFEAFA]"
                >
                  {gateNotice}
                </p>
              )}

              {nonAdminGoogleEmail && (
                <div
                  role="alert"
                  className="flex flex-col gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 py-3 text-xs leading-relaxed text-amber-100"
                >
                  <p>
                    Akun Google <span className="font-medium">{nonAdminGoogleEmail}</span> bukan akun admin. Silakan masuk menggunakan nama lengkap terdaftar.
                  </p>
                  {onLogoutGoogle && (
                    <button
                      type="button"
                      onClick={() => void onLogoutGoogle()}
                      className="inline-flex w-fit items-center gap-1.5 text-[11px] font-medium text-amber-200 underline underline-offset-2 hover:text-white"
                    >
                      <LogOut className="h-3 w-3" aria-hidden="true" />
                      Keluar dari akun Google ini
                    </button>
                  )}
                </div>
              )}

              {authError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-xs leading-relaxed text-rose-200"
                >
                  {authError}
                </p>
              )}

              <div>
                <label
                  htmlFor="visitor-full-name"
                  className="mb-1.5 block text-xs font-medium text-[#E5E3F2]"
                >
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9C99B5]"
                  />
                  <input
                    id="visitor-full-name"
                    type="text"
                    autoFocus
                    autoComplete="name"
                    maxLength={80}
                    placeholder="Masukkan nama lengkap"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={nameError ? 'visitor-name-error' : undefined}
                    className={`w-full rounded-xl border bg-[#0E1018]/90 py-3 pl-10 pr-3.5 text-sm text-white placeholder:text-[#7E7B96] transition-colors focus:outline-none ${
                      nameError
                        ? 'border-rose-400/75 focus:border-rose-400'
                        : 'border-white/15 focus:border-[#B5A8E5]'
                    }`}
                  />
                </div>
                {nameError && (
                  <p
                    id="visitor-name-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-rose-300"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D3C9F2] px-5 py-3 text-sm font-semibold text-[#12141C] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-65"
              >
                Masuk
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="border-t border-white/10 pt-3.5 text-center">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void onLoginAdmin()}
                  className="inline-flex items-center gap-1.5 text-[11px] text-[#8E8BA6] transition-colors hover:text-[#D3C9F2] disabled:opacity-50"
                >
                  {authBusy ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Shield className="h-3 w-3" aria-hidden="true" />
                  )}
                  Masuk sebagai Admin
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
