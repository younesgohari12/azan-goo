# راهنمای توسعه (Base44)

## اجرا

```bash
docker compose -f docker-compose.base44.yml up -d --build
curl -I http://localhost:3000/index.html
```

سرور استاتیک پایتون است (`tools/dev_server.py`) و فایل‌های `public/` را با `Cache-Control: no-store` سرو می‌کند. هیچ build step، npm، دیتابیس یا secret لازم نیست.

## معماری

- اپ کامل استاتیک است: `public/index.html` + ماژول‌های ES. هیچ فریم‌ورکی در کار نیست.
- مسیریابی هش‌محور در `public/js/router.js`؛ مسیرها: `#/overview`، `#/onboarding`، `#/templates`، `#/staff`، `#/settings`، `#/health`، `#/customer`.
- تنها محل شبکه: `public/js/api.js`. در پیش‌نمایش به `public/js/preview/backend.js` می‌رود، در وردپرس به `window.WOM_UI_CONFIG.restUrl` با `credentials: 'include'` و `X-WP-Nonce`.
- endpoint تازه = یک متد در `api.js` + یک مسیر در `preview/backend.js`. هیچ fetch پراکنده در viewها ننویسید.
- CSS به `.wom-app` محدود است؛ توکن‌های رنگ در `assets/css/app.css`. کلاس‌های عمومی وردپرس را تغییر ندهید.

## نکات غیر واضح

- برای فرزندان اختیاری از `setChildren` / `addChildren` (در `ui/dom.js`) استفاده کنید؛ `replaceChildren(null)` متن `null` در صفحه چاپ می‌کند.
- توکن، کد تأیید و کلید سفارش هرگز در `localStorage`/`sessionStorage`/لاگ نوشته نمی‌شوند؛ فقط state در حافظه.
- QR با `public/vendor/qrcode.js` روی canvas محلی ساخته می‌شود؛ هیچ سرویس QR بیرونی صدا زده نمی‌شود.
- `preview/` بخشی از بسته وردپرس نیست و می‌تواند هنگام بسته‌بندی حذف شود؛ viewها فقط برای راهنمای نمونه به `SAMPLE_HINTS` وابسته‌اند (داخل `isPreview`).
- وضعیت `sent` همیشه «پذیرفته‌شده توسط سرویس» است، نه تحویل/خوانده‌شده.
- `POST /health/live` و `POST /setup/test` فقط POST هستند؛ متد را در `api.js` فراموش نکنید.

## تأیید رفتار

در پیش‌نمایش (پیشخوان ادمین) این جریان‌ها با داده نمونه کار می‌کنند:

- راه‌اندازی: توکن (≥۲۰ نویسه) → روش دریافت → کد مدیر `A1B2C3D4E5F6` → پیام آزمایشی → پایان راه‌اندازی.
- قالب‌ها: تغییر متن، درج متغیر، ذخیره، پیش‌نمایش بله/پیامک، ارسال آزمایشی.
- مشتری: ایمیل `sara@example.com`، کد `2B9D32AC57FE`، اتصال و قطع اتصال.
- حالت‌های نمونه در نوار بالا: بدون دسترسی، قطع اینترنت، داده خالی، بدون درایور پیامک.

## دامنه‌ها و میزبان‌ها

اپ فقط استاتیک است و HMR یا WebSocket ندارد؛ برای میزبان/Origin خاصی تنظیم لازم نیست. اگر روزی dev server فریم‌ورکی اضافه شد، قواعد `BASE44_PREVIEW_MODE` و allowlist میزبان را رعایت کنید.
