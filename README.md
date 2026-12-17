# Iron Log

برنامج مجاني لتسجيل الأوزان في الجيم، من كابتن أحمد جلال (@ahmedgalal.fit).
بيشتغل من المتصفح، ويتثبّت على الموبايل زي أي برنامج، ويكمّل من غير نت.

## إيه اللي جاهز

- الـ 20 شاشة اللي في التصميم، بالعربي ومن اليمين للشمال.
- التخزين على الموبايل الأول، والمزامنة مع Supabase لما النت يرجع.
- 72 تمرين، منهم الـ 7 الناقصين، ولينكات الفيديو، و13 برنامج جاهز.
- لوحة الأدمن: المستخدمين، القفل، الـ Pro، وتغيير فيديو أي تمرين.
- ملف قاعدة البيانات `supabase/schema.sql`: الجداول، والصلاحيات (RLS)، ودوال الأدمن. اتجرّب على Postgres حقيقي.
- قالب إيميل الكود بالعربي: `supabase/email_template.html`.
- رفع البرنامج على GitHub Pages، وإن Supabase ميناممش: `.github/workflows/`.
- صفحة سياسة الخصوصية: `privacy.html`.

لو `config.js` فاضي، البرنامج بيشتغل في **وضع التجربة**: الكود بيظهر على الشاشة، والبيانات على الموبايل ده بس.

## المطلوب منك، خطوة خطوة

كل خطوة هنا بتتعمل من حسابك انت. **متبعتش أي باسورد أو App Password أو مفتاح في الشات**، انت اللي بتكتبهم بنفسك في الإعدادات.

### 1) Gmail مخصوص للبرنامج
1. اعمل حساب Gmail جديد للبرنامج (مثلاً ironlog.app@gmail.com).
2. فعّل التحقق بخطوتين: Google Account > Security > 2-Step Verification.
3. اعمل App Password: Google Account > Security > App passwords. اكتب اسم زي "Iron Log". احتفظ بيه عندك، هتكتبه في خطوة 2.

### 2) مشروع Supabase
1. ادخل supabase.com واعمل حساب، وبعدين New project (الخطة المجانية).
2. من **SQL Editor** > New query: الصق كل محتوى `supabase/schema.sql` ودوس Run.
3. من **Authentication > Sign In / Providers > Email**: خلّي Email شغال، و**Email OTP Expiration** = `3600`، و**Email OTP Length** = `6`.
4. من **Authentication > Emails > SMTP Settings**: شغّل Custom SMTP واكتب:
   - Host: `smtp.gmail.com` · Port: `465`
   - Username: إيميل البرنامج اللي عملته
   - Password: الـ App Password (انت بتكتبه هنا بنفسك)
   - Sender name: `Iron Log`
5. من **Authentication > Emails > Templates**: افتح **Magic Link** و**Confirm signup**، وفي الاتنين:
   - Subject: `كود الدخول لـ Iron Log`
   - Body: الصق محتوى `supabase/email_template.html`.
   (الاتنين لازم، لأن أول مرة الشخص بيسجّل بيوصله Confirm signup، وبعد كده Magic Link.)
6. من **Authentication > Rate Limits**: علّي حد الإيميلات في الساعة (الافتراضي 30) لحد مثلاً 200، **قبل بوست الإطلاق**.
7. من **Project Settings > API**: هتلاقي **Project URL** و**anon public key** (أو Publishable key). دول هتحتاجهم في خطوة 3. الـ anon key مش سر، هو أصلاً بيبقى جوه البرنامج.

### 3) GitHub Pages
1. اعمل حساب على github.com، وبعدين New repository باسم `iron-log` (Public).
2. ارفع كل الملفات اللي في الفولدر ده للـ repository (Add file > Upload files)، ومن ضمنهم فولدر `.github`.
3. من **Settings > Pages**: خلّي Source = **GitHub Actions**.
4. من **Settings > Secrets and variables > Actions > Variables**: اعمل 3 Variables:
   - `SUPABASE_URL` = الـ Project URL
   - `SUPABASE_ANON_KEY` = الـ anon key
   - `FACEBOOK_URL` = لينك صفحة "Ahmed Galal Fit"، زي `https://www.facebook.com/اسم-الصفحة` (لو فاضي، زراري "تابعني" و"ابعت على Facebook" مش بيظهروا)
5. من **Actions** > Deploy to GitHub Pages > Run workflow. بعد دقيقتين اللينك بيبقى `https://اسمك.github.io/iron-log/`.
6. من **Actions** > Keep Supabase awake > Run workflow مرة، عشان تتأكد إنه أخضر.

### 4) خلّي نفسك أدمن
1. افتح البرنامج من اللينك وادخل بإيميلك الشخصي.
2. ارجع Supabase > SQL Editor وشغّل السطر ده بعد ما تحط إيميلك:
   `update public.profiles set is_admin = true where email = 'إيميلك@gmail.com';`
3. اقفل البرنامج وافتحه تاني: هتلاقي "لوحة الأدمن" في الإعدادات.

### 5) قبل البوست
- جرّب كارت الشير على آيفون حقيقي.
- جرّب تفتح لينك البرنامج من جوه فيسبوك، وادخل بالكود.
- اتأكد إن حد الإيميلات في الساعة اتعلّى (خطوة 2.6).

## حاجات لازم تعرفها
- **GitHub** بيوقف الـ Actions المجدولة في الـ repository العام لو مفيش أي تعديل عليه 60 يوم. لو حصل، هيبعتلك إيميل، وتشغّله تاني بدوسة من صفحة Actions.
- **مؤقت الراحة** مش هيرن بشكل مضمون والشاشة مقفولة (حد برامج الويب). الشاشة بتفضل منوّرة لو "خلي الشاشة منوّرة" شغال.
- **الاهتزاز** مش بيشتغل على الآيفون، التنبيه هناك بالصوت بس.
- **Gmail** بيبعت حوالي 500 إيميل في اليوم. لو زاد أو بدأ يروح Spam، البديل Brevo (محتاج دومين).

## للمطوّر
- من غير build: ES modules عادية. `npm test` بيشغّل اختبارات الحسابات والتمارين.
- `deploy.yml` بيكتب `config.js` من الـ Variables، ويغيّر اسم الكاش في `sw.js` كل مرة عشان الموبايلات تاخد التحديث.
- الأدمن محمي من السيرفر: كل دالة أدمن بتتأكد إن اللي بيطلبها أدمن ومش مقفول.
