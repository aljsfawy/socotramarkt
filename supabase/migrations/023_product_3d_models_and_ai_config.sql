-- =============================================================================
-- Socotra Market (سوق سقطرى) - Migration 023
-- Real 3D Product Models (.glb / .gltf), Scale & Rotation + Admin 3D Limits
-- + Honest AI 3D Provider Configuration in platform_settings
-- =============================================================================

-- 1. Add real 3D model fields to public.store_products
ALTER TABLE public.store_products
  ADD COLUMN IF NOT EXISTS model_3d_url TEXT,
  ADD COLUMN IF NOT EXISTS model_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS model_scale NUMERIC(5, 2) NOT NULL DEFAULT 1.0
    CHECK (model_scale >= 0.25 AND model_scale <= 3.0),
  ADD COLUMN IF NOT EXISTS model_rotation_y NUMERIC(6, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_store_products_has_3d_model
  ON public.store_products (store_id)
  WHERE model_3d_url IS NOT NULL;

-- 2. Allow .glb & .gltf binary/json uploads in store-media bucket (up to 25MB bucket ceiling)
UPDATE storage.buckets
SET
  file_size_limit = GREATEST(COALESCE(file_size_limit, 0), 26214400),
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'model/gltf-binary',
    'model/gltf+json',
    'application/octet-stream'
  ]
WHERE id = 'store-media';

-- 3. Default Platform 3D Governance & Honest AI 3D Provider Config
INSERT INTO public.platform_settings (key, value)
VALUES (
  'store_3d_settings',
  jsonb_build_object(
    'max_model_3d_size_mb', 12,
    'approved_templates', jsonb_build_array(
      'socotra_luxury',
      'clothing_boutique',
      'electronics_tech',
      'grocery_market',
      'furniture_showroom',
      'real_estate_office'
    ),
    'ai_3d_enabled', FALSE,
    'ai_3d_provider', 'none',
    'ai_3d_note', 'لتفعيل التحويل التلقائي للصور إلى مجسمات 3D (GLB)، أضف مفتاح مزود حقيقي مثل MESHY_API_KEY أو TRIPO_API_KEY في Supabase Edge Function Secrets.'
  )
)
ON CONFLICT (key) DO NOTHING;
