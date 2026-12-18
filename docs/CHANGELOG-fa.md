# تغییرات نسخه 1.6.0 — پنل مدیریت جدید

## افزوده شد
- `assets/admin-app/admin-app.js` و `assets/admin-app/admin-app.css`: پنل مدیریت جدید، self-contained، بدون CDN و بدون وابستگی runtime.
- شش منوی اصلی: خانه، ظاهر و فرم، ورود و هویت، کانال‌ها، کاربران و گزارش، امنیت و پیشرفته.
- پوشش هر ۱۷ عملیات قرارداد: `bootstrap`, `settings.save`, `sms.save`, `sms.clear`, `sms.test`, `email.test`, `dashboard`, `reports.list`, `users.list`, `content.search`, `page.create`, `settings.import.preview`, `settings.import.apply`, `settings.restore`, `migration.preview`, `migration.apply`, `migration.rollback`.
- حالت‌های loading, empty, error, success, disabled, unavailable, conflict (409) و confirmation؛ نوار ذخیره با شمارش تغییرات و `revision`.
- `confirm_risk` فقط پس از تأیید آگاهانه مدیر ارسال می‌شود؛ هیچ تأیید یا تلاش خودکاری وجود ندارد.
- پیش‌نمایش سه طرح در قالب موبایل ۳۹۰، تبلت ۷۶۸ و دسکتاپ با iframe همان سایت.
- ویرایش ۱۱۷ متن، چهار فیلد فرم، طراحی هر طرح (رنگ، لوگو، پس‌زمینه، گردی، سایه، فونت، اندازه).
- کانال پیامک با `sms.save` مستقل (کلید جدا از تنظیمات)، حذف کلید، ارسال آزمایشی با تأیید؛ ایمیل آزمایشی.
- جدول کاربران و گزارش‌ها با فیلتر و صفحه‌بندی؛ خروجی XLSX/CSV/JSON از طریق `LoginovaAdmin.download`.
- حفاظت مسیرها و مقصدها با انتخابگر واقعی برگه/محتوا/دسته، محدودیت‌ها، پشتیبان، ورود فایل تنظیمات و انتقال شماره همراه.

## تغییر نکرد
- PHP عمومی، `assets/js/loginova.js`, `public.js`, سه طرح `reference-*.css` / `theme-*.css`, قالب‌ها و فونت محلی: بدون تغییر بایتی.
- پنل کلاسیک با `admin.php?page=loginova&legacy=1` فعال و در دسترس است.
- تنظیمات ذخیره‌شده و API schema 1 بدون تغییر.

## نکته پیاده‌سازی
- گروه `sms` از patch عمومی جدا است؛ تغییر ارائه‌دهنده و کلید فقط با `sms.save` انجام می‌شود (مطابق قرارداد).
- هیچ داده‌ای در `localStorage`، سرویس ابری یا analytics ذخیره نمی‌شود؛ کلید پیامک هرگز به مرورگر برنمی‌گردد.
