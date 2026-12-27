// =============================================================================
// Socotra Market (سوق سقطرى) – AI Product Image-to-3D (GLB) Edge Function
// Supports real external 3D generation providers (Meshy.ai / Tripo3D).
// NEVER fakes or simulates 3D output when a real provider key is not configured.
// =============================================================================

// @ts-ignore Deno runtime import
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Generate3DRequest {
  imageUrl?: string;
  imageUrls?: string[];
  productId?: string;
  provider?: 'meshy' | 'tripo';
}

// @ts-ignore Deno global
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    // @ts-ignore Deno env
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    // @ts-ignore Deno env
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    // @ts-ignore Deno env
    const meshyKey = Deno.env.get('MESHY_API_KEY') ?? '';
    // @ts-ignore Deno env
    const tripoKey = Deno.env.get('TRIPO_API_KEY') ?? '';

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'UNAUTHORIZED',
          error: 'يجب تسجيل الدخول لاستخدام خدمة إنشاء المجسمات ثلاثية الأبعاد.',
        }),
        { status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const body = (await req.json()) as Generate3DRequest;
    const primaryImage = body.imageUrl || body.imageUrls?.[0];
    if (!primaryImage) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'MISSING_IMAGE',
          error: 'يرجى رفع صورة واضحة للمنتج أولاً قبل طلب إنشاء مجسم 3D.',
        }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    // Verify caller session
    if (supabaseUrl && serviceKey) {
      const sb = createClient(supabaseUrl, serviceKey);
      const token = authHeader.replace(/^Bearer\s+/i, '');
      const { data: userRes, error: userErr } = await sb.auth.getUser(token);
      if (userErr || !userRes?.user) {
        return new Response(
          JSON.stringify({ ok: false, code: 'UNAUTHORIZED', error: 'جلسة غير صالحة' }),
          { status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Honest provider check: if neither Meshy nor Tripo key is set, return 503 honestly!
    if (!meshyKey && !tripoKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'AI_PROVIDER_NOT_CONFIGURED',
          error:
            'خدمة تحويل الصور إلى مجسمات 3D بالذكاء الاصطناعي غير مفعّلة بعد؛ يجب على مدير المنصة إضافة مفتاح MESHY_API_KEY أو TRIPO_API_KEY في Supabase Edge Function Secrets.',
        }),
        { status: 503, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    // Real Meshy.ai Image-to-3D API v1 task submission
    if (meshyKey && body.provider !== 'tripo') {
      const meshyRes = await fetch('https://api.meshy.ai/v1/image-to-3d', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${meshyKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image_url: primaryImage,
          enable_pbr: true,
        }),
      });
      const meshyJson = await meshyRes.json();
      if (!meshyRes.ok) {
        throw new Error(meshyJson?.message || 'فشل إرسال الطلب إلى Meshy AI');
      }
      return new Response(
        JSON.stringify({
          ok: true,
          provider: 'meshy',
          taskId: meshyJson.result,
          status: 'processing',
          message:
            'تم إرسال صورة المنتج بنجاح إلى Meshy AI لإنشاء نموذج GLB ثلاثي الأبعاد.',
        }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    // Real Tripo3D Image-to-Model task submission
    const tripoRes = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tripoKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'image_to_model',
        file: { type: 'url', url: primaryImage },
      }),
    });
    const tripoJson = await tripoRes.json();
    if (!tripoRes.ok) {
      throw new Error(tripoJson?.message || 'فشل إرسال الطلب إلى Tripo3D');
    }

    return new Response(
      JSON.stringify({
        ok: true,
        provider: 'tripo',
        taskId: tripoJson?.data?.task_id,
        status: 'processing',
        message:
          'تم إرسال صورة المنتج بنجاح إلى Tripo3D لإنشاء نموذج GLB ثلاثي الأبعاد.',
      }),
      { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'خطأ غير متوقع في خدمة الذكاء الاصطناعي',
      }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  }
});
