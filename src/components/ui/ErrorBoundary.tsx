import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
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
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    // Auto-reload once if a lazy chunk was replaced by a newer deployment
    const isChunkError =
      /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(
        error.message || ''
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
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="socotra-pill-green mt-5 inline-flex h-12 w-full items-center justify-center rounded-full text-sm font-black text-white transition hover:brightness-105"
            >
              تحديث الصفحة الآن
            </button>
          </div>
        </div>
      </div>
    );
  }
}
