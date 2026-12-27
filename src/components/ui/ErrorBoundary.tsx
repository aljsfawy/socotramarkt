import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Global crash & stale-chunk guard so users on weak mobile connections
 * never see a blank white screen after deployments or runtime errors.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unknown error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Socotra ErrorBoundary]', error, info);
    // Auto-reload once if a lazy chunk was replaced by a newer deployment or Vite re-optimized deps
    const isChunkError =
      /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Outdated Optimize Dep/i.test(
        error?.message || ''
      );
    if (isChunkError && typeof window !== 'undefined') {
      const key = 'socotra_chunk_reloaded';
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#F5F9F5] p-5 text-center"
      >
        <div className="w-full max-w-md overflow-hidden rounded-[30px] border border-[#DCECE0] bg-white shadow-[0_20px_50px_rgba(12,68,34,0.14)]">
          <div className="h-1.5 w-full bg-gradient-to-l from-[#0B5D28] via-[#2EA93F] to-[#8DD558]" />
          <div className="p-7">
            <img
              src="/app-icon-192.png"
              alt="سوق سقطرى"
              className="mx-auto mb-4 h-16 w-16 rounded-2xl object-cover shadow-md ring-2 ring-[#E5FAD2]"
            />
            <h1 className="text-xl font-black text-[#0D5229]">
              حدث تحديث أو انقطاع مؤقت
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5E7068]">
              نعتذر عن هذا التوقف البسيط؛ ربما تم نشر تحديث جديد لمنصة{' '}
              <strong>سوق سقطرى</strong> أو ضعف الاتصال مؤقتاً. اضغط أدناه لإعادة
              التحميل بأحدث نسخة.
            </p>
            {this.state.errorMessage && (
              <p
                dir="ltr"
                className="mt-3 rounded-xl bg-[#F4F8F5] px-3 py-2 font-mono text-[11px] text-[#5B7065] break-words"
              >
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    window.sessionStorage.removeItem('socotra_chunk_reloaded');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="socotra-pill-green inline-flex h-12 w-full items-center justify-center rounded-full text-sm font-black text-white transition hover:brightness-105"
              >
                تحديث الصفحة الآن
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.sessionStorage.removeItem('socotra_chunk_reloaded');
                  } catch {
                    // ignore
                  }
                  window.location.href = '/';
                }}
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#DCECE0] bg-white text-xs font-extrabold text-[#0D5229] hover:bg-[#F4FAF5]"
              >
                العودة إلى الصفحة الرئيسية
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
