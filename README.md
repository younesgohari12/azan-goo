# Loginova | لاگینوا 1.6.0

افزونه ورود، ثبت‌نام و بازیابی فارسی برای وردپرس، همراه با **پنل مدیریت جدید** (`assets/admin-app/admin-app.js` و `admin-app.css`).

## ساختار
```
loginova.php            فایل افزونه
includes/               PHP افزونه (Settings, AdminApi, Admin, Frontend, Auth, Migration, UserExport, Sms, Database)
assets/                 CSS/JS عمومی، سه طرح، فونت محلی Vazirmatn، پیش‌نمایش‌ها
assets/admin-app/       پنل مدیریت جدید (self-contained، بدون CDN)
templates/              قالب‌های طرح‌ها
docs/                   قرارداد API، پرامپت، تغییرات و گزارش آزمون
dev/                    wp-config و اسکریپت نصب محیط توسعه
dist/                   بسته قابل نصب (ZIP) که از مسیر /downloads/ سرو می‌شود
```

## نصب
1. پوشه افزونه را در `wp-content/plugins/` قرار دهید و افزونه را فعال کنید.
2. به `wp-admin → لاگینوا` بروید. اگر هر دو فایل `assets/admin-app/admin-app.js` و `admin-app.css` وجود داشته باشند، پنل جدید بارگذاری می‌شود.
3. پنل کلاسیک همیشه در دسترس است: `wp-admin/admin.php?page=loginova&legacy=1`.

## بسته‌بندی
```sh
sh dev/build-zip.sh          # dist/loginova-1.6.0.zip
```

## محیط توسعه (Base44)
```sh
docker compose -f docker-compose.base44.yml up -d
docker compose -f docker-compose.base44.yml run --rm setup   # نصب وردپرس و فعال‌سازی افزونه
```
- سایت روی پورت ۳۰۰۰.
- کاربر مدیر آزمایشی: `loginova` / `loginova-dev-pass` (فقط محیط محلی).
- فایل ZIP ساخته‌شده از مسیر `/downloads/loginova-1.6.0.zip` سرو می‌شود.
- `dev/wp-config.php` فقط وقتی `BASE44_PREVIEW_MODE=1` باشد میزبان و HTTPS پیش‌نمایش را دنبال می‌کند؛ در غیر این صورت سایت روی `http://localhost:3000` می‌ماند.

مستندات: `docs/API-CONTRACT-fa.md`، `docs/CHANGELOG-fa.md`، `docs/TEST-REPORT-fa.md`.
