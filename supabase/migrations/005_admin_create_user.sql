-- =============================================================================
-- Socotra Market (سوق سقطرى) - Super Admin Direct User Creation RPC
-- Allows Super Admins to create confirmed users directly from /admin dashboard
-- without hitting email rate limits or exposing service_role keys.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.admin_create_user(
  p_email TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_whatsapp TEXT DEFAULT NULL,
  p_role TEXT DEFAULT 'user',
  p_account_type TEXT DEFAULT 'personal',
  p_is_verified BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id UUID := gen_random_uuid();
  v_email TEXT := lower(trim(coalesce(p_email, '')));
  v_full_name TEXT := trim(coalesce(p_full_name, ''));
  v_phone TEXT := NULLIF(trim(coalesce(p_phone, '')), '');
  v_whatsapp TEXT := NULLIF(trim(coalesce(p_whatsapp, p_phone, '')), '');
  v_role TEXT := coalesce(p_role, 'user');
  v_account_type TEXT := coalesce(p_account_type, 'personal');
BEGIN
  -- 1. Strictly enforce Super Admin permission in database
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'غير مصرح لك: إضافة المستخدمين متاحة لمدير النظام فقط'
      USING ERRCODE = '42501';
  END IF;

  -- 2. Validate inputs
  IF v_email = '' OR position('@' IN v_email) < 2 THEN
    RAISE EXCEPTION 'يرجى إدخال بريد إلكتروني صحيح';
  END IF;

  IF p_password IS NULL OR char_length(p_password) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
  END IF;

  IF char_length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'يرجى إدخال الاسم الكامل للمستخدم';
  END IF;

  IF v_role NOT IN ('user', 'moderator', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'دور المستخدم غير صالح';
  END IF;

  IF v_account_type NOT IN ('personal', 'business_store', 'real_estate_office', 'professional_seller') THEN
    RAISE EXCEPTION 'نوع الحساب غير صالح';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v_email) THEN
    RAISE EXCEPTION 'هذا البريد الإلكتروني مسجّل مسبقاً في المنصة';
  END IF;

  -- 3. Insert auto-confirmed user into auth.users (GoTrue compatible)
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object(
      'full_name', v_full_name,
      'phone', v_phone,
      'whatsapp', v_whatsapp
    ),
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  );

  -- 4. Create email identity row so email+password login works seamlessly
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES (
    gen_random_uuid(),
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', TRUE,
      'phone_verified', FALSE
    ),
    'email',
    v_user_id::text,
    NOW(),
    NOW(),
    NOW()
  );

  -- 5. Upsert profile with selected role, account_type, and verification
  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    whatsapp,
    role,
    account_type,
    is_verified
  )
  VALUES (
    v_user_id,
    v_full_name,
    v_email,
    v_phone,
    v_whatsapp,
    v_role,
    v_account_type,
    coalesce(p_is_verified, FALSE)
  )
  ON CONFLICT (id) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      email = EXCLUDED.email,
      phone = EXCLUDED.phone,
      whatsapp = EXCLUDED.whatsapp,
      role = EXCLUDED.role,
      account_type = EXCLUDED.account_type,
      is_verified = EXCLUDED.is_verified;

  -- 6. Audit log
  INSERT INTO public.admin_logs (admin_id, action, target_type, target_id, details)
  VALUES (
    auth.uid(),
    'create_user',
    'profile',
    v_user_id,
    jsonb_build_object(
      'email', v_email,
      'role', v_role,
      'account_type', v_account_type
    )
  );

  RETURN v_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_create_user(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
