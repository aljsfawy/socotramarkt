# دليل رفع تطبيق «سوق سقطرى» رسمياً على متجر جوجل بلاي (Google Play)

## الملفات الجاهزة داخل مجلد `play-store-assets/`
- `app-icon-512.png` — الأيقونة الرسمية بدقة `512×512` (جاهزة للرفع).
- `feature-graphic-1024x500.png` — صورة الغلاف العريضة الرسمية بدقة `1024×500` (جاهزة للرفع).

---

## الخطوة 1: استخراج ملف المتجر الرسمي الموقّع (`.aab`) من GitHub خلال 3 دقائق
1. افتح صفحة **Actions** في مستودعك على GitHub:
   `https://github.com/aljsfawy/socotramarkt/actions`
2. من القائمة اليسرى اضغط: **Build Google Play Store Release (.aab)**
3. اضغط زر **Run workflow** ← ثم الزر الأخضر **Run workflow**.
4. انتظر ~3 دقائق حتى تظهر علامة الصح الخضراء، ثم ادخل على التشغيل وانزل إلى قسم **Artifacts**:
   - نزّل **`socotra-market-release-aab`** (بداخله ملف **`socotra-market-release.aab`** الجاهز للرفع مباشرة إلى Google Play Console!).
   - **مهم جداً (للمرة الأولى فقط):** نزّل أيضاً **`KEEP-PRIVATE-socotra-upload-keystore-backup`** واحفظه في Google Drive أو فلاشة آمنة، ثم أضف الـ 4 قيم المذكورة داخل `GITHUB_SECRETS_TO_SAVE.txt` في:
     `GitHub -> Settings -> Secrets and variables -> Actions -> New repository secret`
     حتى تبقى كل إصداراتك المستقبلية موقّعة بنفس المفتاح!

---

## الخطوة 2: البيانات الجاهزة للنسخ في Google Play Console
- **اسم التطبيق (App name):** `سوق سقطرى - Socotra Market`
- **الوصف القصير (Short description):**
  `السوق الإلكتروني الأول في جزيرة سقطرى: مستعمل، أراضي، عقارات، متاجر، صرف وذهب.`
- **الوصف الكامل (Full description):**
  `منصة سوق سقطرى (Socotra Market) التطبيق الرسمي الشامل لجزيرة سقطرى – اليمن. تصفح وأضف إعلاناتك مجاناً في 20 قسماً متكاملاً: سوق المستعمل، الأراضي، العقارات للبيع والإيجار، المتاجر الموثقة، السيارات وقطع الغيار، الوظائف، السياحة، الصيد والزراعة. يشمل التطبيق خريطة سقطرى بالقمر الصناعي المباشر، متابعة أسعار الصرف في اليمن والذهب والفضة لحظياً، ستوري المتاجر، المحادثات الفورية، وفواتير PDF الرسمية.`
- **رابط سياسة الخصوصية (Privacy Policy):** `https://socotra-markting.com/privacy`
- **رابط التواصل والدعم (Support):** `https://socotra-markting.com/contact`
- **حذف الحساب داخل التطبيق (Account Deletion URL):** `https://socotra-markting.com/dashboard?tab=profile`
- **حساب تجريبي لمراجع جوجل (App Access):** أنشئ حساب مستخدم عادي في المنصة وضع بريده وكلمة مروره في خانة *App access*.
