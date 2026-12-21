import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  ExternalLink,
  Flame,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  deleteStoreStory,
  fetchAllStoreStoriesAdmin,
  reviewStoreStoryAdmin,
} from '../../services/growthService';
import type { StoreStory, StoreStoryStatus } from '../../types/database';
import { formatPrice, formatRelativeTime } from '../../lib/utils';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';

export const StoriesAdminTab: React.FC<{ onCountChange?: (pendingCount: number) => void }> = ({
  onCountChange,
}) => {
  const toast = useToast();
  const [stories, setStories] = useState<StoreStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | StoreStoryStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});

  const loadStories = async () => {
    setLoading(true);
    try {
      const list = await fetchAllStoreStoriesAdmin();
      setStories(list);
      onCountChange?.(list.filter((s) => s.status === 'pending').length);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStories();
  }, []);

  const handleReview = async (story: StoreStory, action: 'approve' | 'reject') => {
    setBusyId(story.id);
    try {
      await reviewStoreStoryAdmin(
        story.id,
        action,
        action === 'reject' ? rejectDrafts[story.id] : undefined
      );
      toast.success(
        action === 'approve'
          ? `تم اعتماد ونشر ستوري «${story.title}» فوراً!`
          : 'تم رفض الستوري وإشعار صاحب المتجر'
      );
      await loadStories();
    } catch (err) {
      toast.error(
        'تعذر تحديث حالة الستوري',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteStoreStory(id);
      toast.success('تم حذف الستوري نهائياً');
      await loadStories();
    } catch {
      toast.error('تعذر حذف الستوري');
    } finally {
      setBusyId(null);
    }
  };

  const filtered =
    filter === 'all' ? stories : stories.filter((s) => s.status === filter);
  const pendingCount = stories.filter((s) => s.status === 'pending').length;

  return (
    <div className="space-y-5">
      <div className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E9A83A] to-[#D48E1D] text-[#123D32]">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#123D32]">
                مراجعة وإدارة ستوريات وحالات المتاجر ({stories.length})
              </h2>
              <p className="text-xs text-[#616E6A]">
                كل ستوري يرفعه صاحب متجر يظهر هنا أولاً لاعتماده قبل نشره في أعلى الصفحة الرئيسية.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `الكل (${stories.length})`],
                ['pending', `بانتظار الموافقة (${pendingCount})`],
                ['approved', 'المنشورة'],
                ['rejected', 'المرفوضة'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                  filter === k
                    ? 'bg-[#123D32] text-white'
                    : 'bg-[#F6F7F5] text-[#616E6A] hover:text-[#123D32]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-xs text-[#616E6A]">
            جاري تحميل ستوريات المتاجر...
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-xs font-semibold text-[#616E6A]">
            لا توجد ستوريات في هذا القسم حالياً.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((st) => (
              <div
                key={st.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#DCE4DF] bg-[#F8FAF8] p-4 sm:flex-row"
              >
                <a
                  href={st.media_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative h-44 w-full shrink-0 overflow-hidden rounded-2xl border border-[#DCE4DF] bg-[#123D32] sm:w-28"
                >
                  <img
                    src={st.media_url}
                    alt={st.title}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/65 py-1 text-[10px] font-bold text-white">
                    <ExternalLink className="h-3 w-3" />
                    معاينة
                  </span>
                </a>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-[#208568]">
                        {st.store?.name || 'متجر'}
                      </span>
                      {st.store?.is_verified && (
                        <BadgeCheck className="h-3.5 w-3.5 text-[#E9A83A]" />
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        st.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : st.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {st.status === 'approved' ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          منشور
                        </>
                      ) : st.status === 'pending' ? (
                        <>
                          <Clock className="h-3 w-3" />
                          بانتظار الموافقة
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" />
                          مرفوض
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-sm font-black text-[#123D32]">{st.title}</p>
                  {st.caption && (
                    <p className="line-clamp-2 text-xs text-[#616E6A]">{st.caption}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#616E6A]">
                    {st.price && st.price > 0 && (
                      <span className="font-latin font-black text-[#123D32]">
                        {formatPrice(st.price, st.currency)}
                      </span>
                    )}
                    <span>المدة: {st.duration_hours} ساعة</span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-[#208568]" />
                      {st.views_count}
                    </span>
                    <span>{formatRelativeTime(st.created_at)}</span>
                  </div>

                  {st.status === 'pending' && (
                    <input
                      type="text"
                      value={rejectDrafts[st.id] || ''}
                      onChange={(e) =>
                        setRejectDrafts((prev) => ({
                          ...prev,
                          [st.id]: e.target.value,
                        }))
                      }
                      placeholder="سبب الرفض (اختياري عند الرفض)"
                      className="input-field bg-white py-1.5 text-xs"
                    />
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {st.status !== 'approved' && (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={busyId === st.id}
                        onClick={() => handleReview(st, 'approve')}
                        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      >
                        اعتماد ونشر
                      </Button>
                    )}
                    {st.status !== 'rejected' && (
                      <Button
                        variant="outline"
                        size="sm"
                        loading={busyId === st.id}
                        onClick={() => handleReview(st, 'reject')}
                        icon={<XCircle className="h-3.5 w-3.5 text-red-600" />}
                      >
                        رفض
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(st.id)}
                      className="mr-auto rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      title="حذف الستوري"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
