import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Terjadi kesalahan pada tampilan.' };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary menangkap kesalahan:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#12141C] text-[#F1F0F7] flex items-center justify-center p-6">
          <div className="panel-surface max-w-md w-full rounded-2xl p-8 text-center">
            <h1 className="font-serif-italic text-3xl text-white mb-3">Maaf, ada kendala teknis</h1>
            <p className="text-sm text-[#C8C7D6] mb-6 leading-relaxed">
              Aplikasi mengalami kesalahan tak terduga. Muat ulang halaman untuk mencoba kembali.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#D3C9F2] px-5 py-2.5 text-sm font-semibold text-[#12141C] transition-opacity hover:opacity-90"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
