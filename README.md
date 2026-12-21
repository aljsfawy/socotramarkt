# Socotra Market – سوق سقطرى

منصة السوق الإلكتروني المحلية المتخصصة في **جزيرة سقطرى – اليمن** لسوق المستعمل، الأراضي، العقارات للبيع، والعقارات للإيجار.

## التقنيات المستخدمة
- **Frontend:** React 19, TypeScript, Tailwind CSS (RTL + Tajawal / Inter), Framer Motion, Recharts, Leaflet Maps.
- **Backend & Database:** Supabase (PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security).

## خطوات التشغيل وربط قاعدة بيانات Supabase

### 1. إعداد ملف البيئة
انسخ ملف `.env.example` إلى `.env` وأدخل بيانات مشروعك في Supabase:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### 2. تطبيق قاعدة البيانات والصلاحيات (SQL Migrations)
من داخل **Supabase SQL Editor** نفّذ الملفات بالترتيب التالي (آمنة وتستخدم `IF NOT EXISTS` للحفاظ على أي بيانات موجودة):
1. `supabase/migrations/001_socotra_market_schema.sql` — إنشاء الجداول الأساسية والفهارس والعلاقات والـ Triggers.
2. `supabase/migrations/002_rls_and_storage.sql` — سياسات RLS وحماية منع الاعتماد الذاتي وـ RPC للمشاهدات وحاوية الصور `listing-images`.
3. `supabase/migrations/003_multi_vendor_stores_roles.sql` — نظام تعدد البائعين، المتاجر، المكاتب العقارية، منتجات المتاجر، التقييمات، المتابعة، الموظفين، الصلاحيات المتدرجة (Personal, Store Owner, Real Estate Office, Professional Seller, Moderator, Super Admin)، وحاوية `store-media`.
4. `supabase/seed.sql` — تعبئة مناطق سقطرى (12 منطقة)، الأقسام الرئيسية الأربعة وتصنيفاتها الفرعية، وإعدادات المنصة الافتراضية.

### 3. ترقية أول حساب إلى مدير النظام (Super Admin)
بعد إنشاء حسابك من صفحة `/auth`، نفّذ الاستعلام التالي في Supabase SQL Editor:
```sql
UPDATE public.profiles
SET role = 'super_admin', is_verified = TRUE
WHERE email = 'your-admin@example.com';
```

### 4. تشغيل المشروع محلياً
```bash
npm install
npm run dev
```
