import React, { useState } from 'react';
import { Database, X } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';

export const SetupBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);

  if (isSupabaseConfigured || dismissed) return null;

  return (
    <div className="border-b border-[#F3D89F] bg-[#FDF5E6] text-[#5C3D04]">
      <div className="container-market flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5">
          <Database className="h-4 w-4 shrink-0 text-[#B87A0B]" />
          <p className="leading-relaxed">
            <strong className="font-bold">تنبيه إعداد قاعدة البيانات:</strong>{' '}
            لتشغيل البيانات والمصادقة ورفع الصور فعلياً، أضف{' '}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-latin text-xs font-semibold">
              VITE_SUPABASE_URL
            </code>{' '}
            و{' '}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-latin text-xs font-semibold">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            في ملف{' '}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-latin text-xs font-semibold">
              .env
            </code>{' '}
            ونفّذ ملفات{' '}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-latin text-xs font-semibold">
              supabase/migrations
            </code>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="إخفاء التنبيه"
          className="rounded-lg p-1 text-[#9A6708] hover:bg-black/5"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
