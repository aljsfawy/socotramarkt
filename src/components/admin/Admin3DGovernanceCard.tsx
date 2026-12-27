import React, { useEffect, useState } from 'react';
import { Box, Check, Cpu, HardDrive, Save } from 'lucide-react';
import type {
  PlatformStore3DSettings,
  ShowroomDecorTheme,
} from '../../types/database';
import { DECOR_THEME_SPECS } from '../../lib/showroom3d';
import {
  DEFAULT_PLATFORM_STORE_3D_SETTINGS,
  fetchPlatformStore3DSettings,
} from '../../services/ai3dGeneratorService';
import { updatePlatformSettingAdmin } from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

interface Admin3DGovernanceCardProps {
  adminId: string;
}

const ALL_TEMPLATES = Object.values(DECOR_THEME_SPECS);

export const Admin3DGovernanceCard: React.FC<Admin3DGovernanceCardProps> = ({
  adminId,
}) => {
  const toast = useToast();
  const [settings, setSettings] = useState<PlatformStore3DSettings>(
    DEFAULT_PLATFORM_STORE_3D_SETTINGS
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPlatformStore3DSettings().then(setSettings).catch(() => {});
  }, []);

  const toggleTemplate = (id: Exclude<ShowroomDecorTheme, 'auto'>) => {
    setSettings((prev) => {
      const exists = prev.approved_templates.includes(id);
      if (exists && prev.approved_templates.length === 1) {
        toast.info('يجب الإبقاء على قالب معتمد واحد على الأقل');
        return prev;
      }
      return {
        ...prev,
        approved_templates: exists
          ? prev.approved_templates.filter((t) => t !== id)
          : [...prev.approved_templates, id],
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePlatformSettingAdmin(
        'store_3d_settings',
        settings as unknown as Record<string, unknown>,
        adminId
      );
      toast.success(
        'تم حفظ إعدادات المتاجر ثلاثية الأبعاد بنجاح',
        `الحد الأقصى للمجسمات: ${settings.max_model_3d_size_mb} MB • القوالب المعتمدة: ${settings.approved_templates.length}`
      );
    } catch (err) {
      toast.error(
        'تعذر حفظ إعدادات المتاجر الـ 3D',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="surface-card mb-5 space-y-4 border border-[#0C5A2B]/20 bg-gradient-to-l from-[#F3FBF5] via-white to-[#FFFDF7] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="socotra-pill-green flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white">
            <Box className="h-5 w-5 text-[#FFE066]" />
          </span>
          <div>
            <h3 className="text-sm font-black text-[#0D5229]">
              حوكمة المتاجر ثلاثية الأبعاد، القوالب المعتمدة، وحدود ملفات GLB/AI
            </h3>
            <p className="text-[11px] font-semibold text-[#5E7068]">
              تحكّم في الحد الأقصى لحجم ملفات المجسمات، القوالب المسموحة للبائعين، وربط مزود الذكاء الاصطناعي.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          loading={saving}
          onClick={handleSave}
          icon={<Save className="h-3.5 w-3.5" />}
        >
          حفظ سياسة الـ 3D
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. Max GLB File Size Limit */}
        <div className="rounded-2xl border border-[#DCE8DF] bg-white p-3.5 space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
            <HardDrive className="h-4 w-4 text-[#208568]" />
            حد حجم ملف المجسم (GLB/glTF)
          </label>
          <div className="grid grid-cols-5 gap-1">
            {[5, 10, 12, 20, 25].map((mb) => (
              <button
                key={mb}
                type="button"
                onClick={() =>
                  setSettings((prev) => ({ ...prev, max_model_3d_size_mb: mb }))
                }
                className={cn(
                  'rounded-lg border py-1.5 font-latin text-[11px] font-black transition',
                  settings.max_model_3d_size_mb === mb
                    ? 'border-[#0C5A2B] bg-[#0C5A2B] text-white'
                    : 'border-[#DCE6DF] bg-[#FAFDFB] text-[#123D32]'
                )}
              >
                {mb}MB
              </button>
            ))}
          </div>
          <p className="text-[10px] text-[#61756B]">
            يحمي مساحة التخزين ويضمن سرعة تحميل سريعة على هواتف سقطرى.
          </p>
        </div>

        {/* 2. Approved 3D Store Templates */}
        <div className="rounded-2xl border border-[#DCE8DF] bg-white p-3.5 space-y-2">
          <label className="text-xs font-extrabold text-[#123D32]">
            القوالب المعتمدة لأصحاب المتاجر ({settings.approved_templates.length}/6)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {ALL_TEMPLATES.map((tpl) => {
              const approved = settings.approved_templates.includes(tpl.id);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => toggleTemplate(tpl.id)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition',
                    approved
                      ? 'border-[#0C5A2B] bg-[#EEFBF1] text-[#0D5229]'
                      : 'border-[#E2E8F0] bg-slate-50 text-slate-400 line-through'
                  )}
                >
                  <span>{tpl.emoji}</span>
                  <span>{tpl.labelAr.split(' ')[0]}</span>
                  {approved && <Check className="h-3 w-3 text-[#0C5A2B]" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Honest AI 3D Provider Config */}
        <div className="rounded-2xl border border-[#DCE8DF] bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#123D32]">
              <Cpu className="h-4 w-4 text-[#208568]" />
              مزود AI لإنشاء المجسمات
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#0D5229]">
              <input
                type="checkbox"
                checked={settings.ai_3d_enabled}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    ai_3d_enabled: e.target.checked,
                  }))
                }
                className="h-3.5 w-3.5 accent-[#0C5A2B]"
              />
              مفعّل
            </label>
          </div>
          <select
            value={settings.ai_3d_provider}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                ai_3d_provider: e.target.value as 'none' | 'meshy' | 'tripo',
              }))
            }
            className="input-field py-1.5 text-xs"
          >
            <option value="none">غير مربوط (رفع يدوي GLB/glTF فقط)</option>
            <option value="meshy">Meshy.ai (يتطلب MESHY_API_KEY)</option>
            <option value="tripo">Tripo3D (يتطلب TRIPO_API_KEY)</option>
          </select>
          <p className="text-[10px] leading-snug text-[#61756B]">
            لن يزعم النظام نجاح التحويل بالذكاء الاصطناعي إلا بعد إضافة مفتاح API حقيقي في Supabase Edge Function Secrets.
          </p>
        </div>
      </div>
    </div>
  );
};
