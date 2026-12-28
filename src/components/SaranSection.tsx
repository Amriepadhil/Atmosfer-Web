import { useState } from 'react';
import { ArrowLeft, Ban, CheckCircle2, Send } from 'lucide-react';
import type { SiteCopySettings, SuggestionRecipient } from '../types';
import { submitSuggestion } from '../lib/firestoreApi';
import { formatReadableError } from '../lib/firebase';

interface SaranSectionProps {
  copy?: SiteCopySettings;
  isSignedIn: boolean;
  userUid?: string;
  isBlocked?: boolean;
  blockedReason?: string;
  onBack?: () => void;
}

const SUGGESTION_CATEGORIES = ['', 'Umum', 'Acara', 'Web', 'Keuangan', 'Koreksi Data', 'Lainnya'];

export function SaranSection({
  copy,
  isSignedIn,
  userUid,
  isBlocked,
  blockedReason,
  onBack,
}: SaranSectionProps) {
  const [recipient, setRecipient] = useState<SuggestionRecipient>('Admin');
  const [senderName, setSenderName] = useState('');
  const [category, setCategory] = useState('Umum');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (isBlocked) {
      setFeedback({
        type: 'err',
        text: 'Akun Anda sedang dibatasi oleh admin dan tidak dapat mengirim saran.',
      });
      return;
    }

    if (message.trim().length < 3) {
      setFeedback({
        type: 'err',
        text: 'Tuliskan saran atau masukan minimal 3 karakter.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await submitSuggestion({
        recipient,
        senderName: senderName.trim() || 'Anonim',
        senderUid: isSignedIn && userUid ? userUid : null,
        category,
        message,
      });
      setSenderName('');
      setCategory('Umum');
      setMessage('');
      setFeedback({
        type: 'ok',
        text: `Saran Anda untuk ${recipient} telah tersimpan secara tertutup dan hanya dapat dibaca oleh admin.`,
      });
    } catch (error) {
      setFeedback({ type: 'err', text: formatReadableError(error) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="saran"
      className="animate-page-fade relative z-10 min-h-[calc(100svh-160px)] pt-32 pb-20 sm:pt-36 sm:pb-24"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#C8C6DC] transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Beranda
          </button>
        )}
        <div className="panel-surface rounded-2xl p-6 sm:p-10">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.12em] text-[#B5A8E5]">
              {copy?.saranKicker || 'Ruang Aspirasi Tertutup'}
            </p>
            <h2 className="mt-2 font-serif-italic text-4xl font-medium tracking-tight text-white sm:text-5xl">
              {copy?.saranTitle || 'Kotak Saran'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#C4C2D6] sm:text-base">
              {copy?.saranSubtitle || 'Saran tersimpan tertutup dan hanya dibaca oleh admin.'}
            </p>
          </div>

          {isBlocked && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs leading-relaxed text-rose-200"
            >
              <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Akun Anda sedang dibatasi oleh admin sehingga pengiriman saran dinonaktifkan.
                {blockedReason ? ` Alasan: ${blockedReason}` : ''}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div>
                <label htmlFor="saran-tujuan" className="mb-1.5 block text-xs font-medium text-[#D8D6E6]">
                  Tujuan Pesan
                </label>
                <select
                  id="saran-tujuan"
                  value={recipient}
                  disabled={Boolean(isBlocked) || submitting}
                  onChange={(e) => {
                    setRecipient(e.target.value as SuggestionRecipient);
                    setFeedback(null);
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#12141C] px-3.5 py-2.5 text-sm text-white focus:border-[#B5A8E5] focus:outline-none disabled:opacity-60"
                >
                  <option value="Admin">Admin</option>
                  <option value="Ketua Angkatan">Ketua Angkatan</option>
                </select>
              </div>

              <div>
                <label htmlFor="saran-kategori" className="mb-1.5 block text-xs font-medium text-[#D8D6E6]">
                  Kategori (Opsional)
                </label>
                <select
                  id="saran-kategori"
                  value={category}
                  disabled={Boolean(isBlocked) || submitting}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#12141C] px-3.5 py-2.5 text-sm text-white focus:border-[#B5A8E5] focus:outline-none disabled:opacity-60"
                >
                  {SUGGESTION_CATEGORIES.map((cat) => (
                    <option key={cat || 'none'} value={cat}>
                      {cat || 'Tanpa kategori'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="saran-nama" className="mb-1.5 block text-xs font-medium text-[#D8D6E6]">
                  Nama Pengirim (Opsional)
                </label>
                <input
                  id="saran-nama"
                  type="text"
                  maxLength={80}
                  disabled={Boolean(isBlocked) || submitting}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Kosongkan untuk Anonim"
                  className="w-full rounded-lg border border-white/15 bg-[#12141C]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#7E7B96] focus:border-[#B5A8E5] focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label htmlFor="saran-pesan" className="mb-1.5 block text-xs font-medium text-[#D8D6E6]">
                Isi Saran / Masukan
              </label>
              <textarea
                id="saran-pesan"
                rows={4}
                required
                minLength={3}
                maxLength={1500}
                disabled={Boolean(isBlocked) || submitting}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setFeedback(null);
                }}
                placeholder="Tuliskan saran atau usulan kegiatan Anda di sini..."
                className="w-full rounded-lg border border-white/15 bg-[#12141C]/85 px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-[#7E7B96] focus:border-[#B5A8E5] focus:outline-none disabled:opacity-60"
              />
            </div>

            {feedback && (
              <p
                role="status"
                className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs leading-relaxed ${
                  feedback.type === 'ok'
                    ? 'border-[#0CC47E]/35 bg-[#0CC47E]/12 text-[#BFF6E1]'
                    : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                }`}
              >
                {feedback.type === 'ok' && (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{feedback.text}</span>
              </p>
            )}

            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting || Boolean(isBlocked)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D3C9F2] px-5 py-2.5 text-sm font-semibold text-[#12141C] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Mengirim Saran...' : copy?.saranSubmitLabel || 'Kirim Saran'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
