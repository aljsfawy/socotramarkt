import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PlatformStore3DSettings } from '../types/database';

export const DEFAULT_PLATFORM_STORE_3D_SETTINGS: PlatformStore3DSettings = {
  max_model_3d_size_mb: 12,
  approved_templates: [
    'socotra_luxury',
    'clothing_boutique',
    'electronics_tech',
    'grocery_market',
    'furniture_showroom',
    'real_estate_office',
  ],
  ai_3d_enabled: false,
  ai_3d_provider: 'none',
  ai_3d_note:
    'يتطلب ربط مفتاح مزود تحويل 3D حقيقي (Meshy AI أو Tripo3D) في Supabase Edge Function Secrets.',
};

export async function fetchPlatformStore3DSettings(): Promise<PlatformStore3DSettings> {
  if (!isSupabaseConfigured) return DEFAULT_PLATFORM_STORE_3D_SETTINGS;
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'store_3d_settings')
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== 'object') {
      return DEFAULT_PLATFORM_STORE_3D_SETTINGS;
    }

    const raw = data.value as Partial<PlatformStore3DSettings>;
    return {
      max_model_3d_size_mb:
        typeof raw.max_model_3d_size_mb === 'number' &&
        raw.max_model_3d_size_mb >= 1 &&
        raw.max_model_3d_size_mb <= 50
          ? raw.max_model_3d_size_mb
          : DEFAULT_PLATFORM_STORE_3D_SETTINGS.max_model_3d_size_mb,
      approved_templates:
        Array.isArray(raw.approved_templates) && raw.approved_templates.length > 0
          ? raw.approved_templates
          : DEFAULT_PLATFORM_STORE_3D_SETTINGS.approved_templates,
      ai_3d_enabled: Boolean(raw.ai_3d_enabled),
      ai_3d_provider:
        raw.ai_3d_provider === 'meshy' || raw.ai_3d_provider === 'tripo'
          ? raw.ai_3d_provider
          : 'none',
      ai_3d_note:
        typeof raw.ai_3d_note === 'string' && raw.ai_3d_note.trim()
          ? raw.ai_3d_note
          : DEFAULT_PLATFORM_STORE_3D_SETTINGS.ai_3d_note,
    };
  } catch {
    return DEFAULT_PLATFORM_STORE_3D_SETTINGS;
  }
}

export interface RequestAI3DModelResult {
  ok: boolean;
  code?: string;
  taskId?: string;
  modelUrl?: string;
  message: string;
}

/**
 * Calls the real `generate-3d-model` Edge Function.
 * Never fabricates or mocks a 3D model when no external AI 3D provider is configured.
 */
export async function requestAI3DModelGeneration(params: {
  imageUrl: string;
  productId?: string;
  provider?: 'meshy' | 'tripo';
}): Promise<RequestAI3DModelResult> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      code: 'NO_SUPABASE',
      message: 'قاعدة البيانات غير متصلة حالياً.',
    };
  }

  const { data, error } = await supabase.functions.invoke('generate-3d-model', {
    body: {
      imageUrl: params.imageUrl,
      productId: params.productId,
      provider: params.provider,
    },
  });

  if (error) {
    return {
      ok: false,
      code: 'EDGE_FUNCTION_UNAVAILABLE',
      message:
        'خدمة الذكاء الاصطناعي لإنشاء مجسمات 3D غير مربوطة بمزود خارجي حالياً (يلزم نشر دالة generate-3d-model وإضافة مفتاح MESHY_API_KEY أو TRIPO_API_KEY). يمكنك رفع ملف .glb أو .gltf مباشرة الآن.',
    };
  }

  const parsed = (data ?? {}) as {
    ok?: boolean;
    code?: string;
    taskId?: string;
    modelUrl?: string;
    message?: string;
    error?: string;
  };

  if (!parsed.ok) {
    return {
      ok: false,
      code: parsed.code,
      message:
        parsed.error ||
        parsed.message ||
        'لم يتم تفعيل مزود تحويل 3D بالذكاء الاصطناعي بعد.',
    };
  }

  return {
    ok: true,
    taskId: parsed.taskId,
    modelUrl: parsed.modelUrl,
    message:
      parsed.message ||
      'تم إرسال صورة المنتج إلى مزود الذكاء الاصطناعي لإنشاء نموذج GLB.',
  };
}
