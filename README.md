# پیگیری سفارش‌ها — رابط Woo Order Messenger نسخه ۱

رابط کاربری فارسی و راست‌چین برای افزونه ووکامرس **Woo Order Messenger**: پنل مدیریت (نمای کلی، قالب پیام‌ها، مدیران ربات، تنظیمات، سلامت اتصال) و کارت مشتری «پیگیری این سفارش در بله» برای صفحه سفارش دریافت شد و جزئیات سفارش.

- فقط HTML، CSS و JavaScript خالص؛ بدون فریم‌ورک، بدون مرحله build، بدون وابستگی npm.
- مستند REST نسخه ۱ مرجع قابلیت‌ها و ساختار داده‌ها است.
- پیش‌نمایش Base44 با داده نمونه و برچسب «پیش‌نمایش» کار می‌کند. هیچ حساب، دیتابیس یا Backend جایگزینی ساخته نشده است.

## اجرا در پیش‌نمایش

```bash
docker compose -f docker-compose.base44.yml up -d
# http://localhost:3000
```

سرور فقط فایل‌های `public/` را بدون کش سرو می‌کند (`tools/dev_server.py`). هیچ متغیر محیطی یا کلید بیرونی لازم نیست.

## ساختار

```
public/
  index.html                 پوسته پیش‌نمایش (mount: #wom-root)
  assets/css/                app.css (توکن‌ها) · layout.css · components.css · views.css
  assets/fonts/              وزیرمتن (woff2، محلی)
  vendor/qrcode.js           تولید QR محلی (بدون درخواست بیرونی)
  js/
    main.js                  ساخت پوسته و شروع مسیریابی
    router.js                مسیرهای هش‌محور
    config.js                حالت پیش‌نمایش/وردپرس و زمینه سفارش
    api.js                   لایه API مرکزی (تنها محل fetch)
    errors.js                ApiError و تشخیص آفلاین/دسترسی
    events.js                واژه‌نامه رویدادها، وضعیت‌ها، مجوزها، خطاها
    ui/                      dom.js · components.js · qr.js · job.js
    views/                   overview · onboarding · templates · staff · settings · health · customer
    components/order-card.js کارت مشتری، مستقل و قابل جاسازی
    preview/                 seed.js (داده نمونه) · backend.js (شبیه‌ساز همان REST)
tools/dev_server.py          سرور استاتیک توسعه
```

## حالت پیش‌نمایش و حالت وردپرس

`config.js` فقط دو حالت دارد و هیچ نشانی‌ای ثابت نوشته نشده است:

- **پیش‌نمایش:** `window.WOM_UI_CONFIG` وجود ندارد؛ `api.js` درخواست‌ها را به `preview/backend.js` می‌دهد (همان مسیرها و همان خطاها، با تأخیر کوتاه).
- **وردپرس:** افزونه پیش از بارگذاری اسکریپت این شیء را تزریق می‌کند:

```php
<div id="wom-root"></div>
<script>
window.WOM_UI_CONFIG = {
  mode: 'wordpress',
  restUrl: <?php echo wp_json_encode( rest_url( 'wom/v1/' ) ); ?>,
  nonce: <?php echo wp_json_encode( wp_create_nonce( 'wp_rest' ) ); ?>,
  mount: '#wom-root'
};
</script>
<script type="module" src="<?php echo esc_url( plugins_url( 'ui/js/main.js', __FILE__ ) ); ?>"></script>
```

در این حالت `api.js` برای همه درخواست‌ها `credentials: 'include'` و هدر `X-WP-Nonce` می‌فرستد. اگر `restUrl` تنظیم نشده باشد، رابط به‌جای حدس زدن مسیر، خطای پیکربندی نشان می‌دهد.

### کارت مشتری در قالب ووکامرس

زمینه سفارش باید از سرور بیاید، نه از حدس فرانت‌اند:

```php
<div id="wom-order-card"></div>
<script>
window.WOM_UI_CONFIG = {
  mode: 'wordpress',
  restUrl: <?php echo wp_json_encode( rest_url( 'wom/v1/' ) ); ?>,
  nonce: <?php echo wp_json_encode( wp_create_nonce( 'wp_rest' ) ); ?>,
  order: {
    id: <?php echo (int) $order->get_id(); ?>,
    key: <?php echo wp_json_encode( $order->get_order_key() ); ?>,
    guest: <?php echo $order->get_customer_id() ? 'false' : 'true'; ?>,
    eligible: true,
    billing_email_known: <?php echo $order->get_billing_email() ? 'true' : 'false'; ?>,
    billing_email: <?php echo wp_json_encode( $order->get_billing_email() ); ?>,
    connected: false
  }
};
</script>
<script type="module">
  import { createOrderCard } from '<?php echo esc_url( plugins_url( 'ui/js/components/order-card.js', __FILE__ ) ); ?>';
  const card = createOrderCard({ order: window.WOM_UI_CONFIG.order });
  document.getElementById( 'wom-order-card' ).append( card.node );
</script>
```

`eligible` باید از سمت افزونه تعیین شود؛ رابط وضعیت سفارش یا پرداخت را حدس نمی‌زند و فقط نتیجه `/link` و `/confirm` را نشان می‌دهد. برای سفارش مهمان، `order_key` از زمینه سفارش و ایمیل صورتحساب از زمینه یا از خود مشتری گرفته می‌شود.

## نگاشت Endpointها

| صفحه | Endpointها |
|---|---|
| نمای کلی | `GET /setup`، `GET /reports/stats`، `GET /reports/errors` (با `offset`/`limit` برای «نمایش بیشتر») |
| راه‌اندازی | `PUT /setup/token`، `PUT /setup/receiver`، `POST /staff/self/link`، `POST /staff/self/confirm`، `POST /setup/test`، `GET /jobs/{id}`، `POST /setup/complete` |
| قالب پیام‌ها | `GET /templates`، `PUT /templates/{event}`، `POST /template-preview`، `POST /setup/test`، `GET /jobs/{id}`، `GET /sms` |
| مدیران ربات | `GET /staff`، `PUT /staff/{user_id}`، `POST /staff/{user_id}/disconnect`، `GET /setup` |
| تنظیمات | `GET/PATCH /settings`، `GET/PUT /sms`، `PUT /setup/receiver`، `GET /setup` |
| سلامت اتصال | `GET /health`، `POST /health/live`، `GET /reports/stats` (برای صف) |
| کارت مشتری | `POST /customer/orders/{id}/link`، `POST /customer/orders/{id}/confirm`، `POST /customer/orders/{id}/disconnect` |

افزودن endpoint تازه: یک متد در `public/js/api.js` و یک مسیر متناظر در `public/js/preview/backend.js` (برای پیش‌نمایش) اضافه کنید.

## امنیت و حریم خصوصی

- توکن بله، کد تأیید، کد ۱۲ کاراکتری و کلید سفارش فقط در حافظه صفحه می‌مانند؛ در `localStorage`، کوکی، Analytics یا لاگ نوشته نمی‌شوند.
- هیچ درخواستی به سرویس بیرونی فرستاده نمی‌شود؛ QR با کتابخانه محلی روی canvas ساخته می‌شود.
- «کپی گزارش» متن گزارش را می‌سازد، نشانی‌ها و مقادیر بلند شبیه توکن را حذف می‌کند و هیچ نشانی محرمانه Webhook یا توکنی در گزارش نیست.
- مسیر پایه REST و nonce از بیرون تزریق می‌شوند؛ در فایل‌های عمومی هارد‌کد نشده‌اند.

## وضعیت‌ها و واژه‌ها

- `sent` در رابط «پذیرفته‌شده توسط سرویس» است؛ هرگز «تحویل‌شده» یا «خوانده‌شده» نامیده نمی‌شود.
- نرخ یا هزینه نامشخص: «داده کافی نیست» و «تعرفه ثبت نشده».
- خطاها با کد و توضیح فارسی قابل فهم نمایش داده می‌شوند (`js/events.js`).

## آزمون جریان‌ها در پیش‌نمایش

نوار بالای صفحه برچسب «پیش‌نمایش» و انتخاب «حالت نمونه» دارد: عادی، بدون دسترسی، قطع اینترنت، داده خالی، بدون درایور پیامک. «بازنشانی» همه داده نمونه را به حالت اول برمی‌گرداند.

مقادیر نمونه:

- توکن بله: هر رشته ۲۰ نویسه یا بیشتر.
- کد اتصال مدیر: `A1B2C3D4E5F6`
- ایمیل صورتحساب سفارش نمونه: `sara@example.com`
- کد اتصال مشتری: `2B9D32AC57FE`
- درایور پیامک نمونه: کاوه‌نگار (پس از فعال‌سازی، گزینه «پیامک حیاتی» در قالب‌ها ظاهر می‌شود).

دو مسیر کامل قابل امتحان:

1. **راه‌اندازی مدیر تا پیام آزمایشی:** نمای کلی ← «ادامه راه‌اندازی» ← توکن ← روش دریافت ← اتصال مدیر ← ارسال آزمایشی ← «پایان راه‌اندازی» ← نمای کلی با شاخص‌ها.
2. **اتصال سفارش مشتری تا تأیید موفق:** «نمایش کارت مشتری» ← ایمیل صورتحساب ← «باز کردن بله» ← کد ۱۲ کاراکتری ← «تأیید اتصال» ← «متصل شد» ← «قطع اتصال».

## آنچه عمداً ساخته نشده است

- تاریخچه کامل ارسال، ارسال مجدد دستی و کنترل‌های بدون Endpoint.
- پنل مستقل مشتری خارج از ووکامرس.
- جایگزینی Backend افزونه، حساب کاربری، دیتابیس یا سرور واسط.

## دسترس‌پذیری و RTL

- `dir="rtl"` روی ریشه، فونت وزیرمتن، توکن/URL/کد/شناسه با `dir="ltr"` و ارقام جدولی.
- همه کنترل‌ها با کیبورد کار می‌کنند، فوکوس `:focus-visible` واضح دارد و دیالوگ تأیید با `Escape` بسته می‌شود.
- وضعیت‌ها با متن و آیکون کنار رنگ نمایش داده می‌شوند؛ رنگ تنها نشانه نیست.
- استایل‌ها به `.wom-app` محدود شده‌اند تا در پیشخوان وردپرس با قالب تداخل نکنند (تنها استایل عمومی، `body.wom-standalone` مخصوص صفحه پیش‌نمایش است).
