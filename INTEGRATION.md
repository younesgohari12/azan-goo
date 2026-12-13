# رابط چت خصوصی GodUpload — راهنمای ادغام

این پوشه یک رابط کاربری کامل و مستقل برای **چت خصوصی دونفره** است که با HTML، CSS و JavaScript خالص نوشته شده و برای قرار گرفتن داخل سایت PHP موجود آماده است. هدر، فوتر و منوی اصلی سایت حذف نشده‌اند؛ رابط فقط بخش «صفحهٔ چت» و قطعهٔ «آیتم منو» را فراهم می‌کند.

---

## ۱) فایل‌ها

| فایل | نقش |
| --- | --- |
| `index.html` | صفحهٔ پیش‌نمایش کامل (نوار و پنل پیش‌نمایش فقط برای دمو) |
| `assets/css/chat.css` | تمام استایل چت، تم تیره/روشن، RTL و واکنش‌گرا |
| `assets/css/chat-nav-item.css` | استایل مستقل آیتم منوی «چت» + شمارنده |
| `assets/js/api.js` | قرارداد داده و دادهٔ نمونه (باید با بک‌اند جایگزین شود) |
| `assets/js/chat.js` | رندر و تعامل‌های رابط |
| `assets/js/chat-nav-item.js` | منطق شمارندهٔ خوانده‌نشده |
| `components/chat-nav-item.html` | مارک‌آپ آمادهٔ آیتم منو |
| `assets/fonts/Vazirmatn.woff2` | فونت وزیرمتن (متغیر، مجوز OFL) |
| `assets/img/*.svg` | آواتارهای نمونه (قابل جایگزینی) |

برای اجرای پیش‌نمایش در همین محیط:

```bash
docker compose -f docker-compose.base44.yml up -d
```

سپس `http://localhost:3000/`.

---

## ۲) جای‌گذاری در سایت PHP

۱. پوشهٔ `assets` را در ریشهٔ سایت قرار دهید (یا مسیرها را در HTML/CSS اصلاح کنید).
۲. در فایل layout سایت، داخل `<body>` و بین هدر و فوتر، این بخش‌ها را قرار دهید:

```php
<div class="gu-chat-root">
    <?php include __DIR__ . '/partials/chat-app.php'; ?>
    <?php include __DIR__ . '/partials/chat-modals.php'; ?>
    <div class="toast-stack" data-toast-stack aria-live="polite"></div>
</div>
```

۳. استایل‌ها را در `<head>` اضافه کنید:

```html
<link rel="stylesheet" href="/assets/css/chat.css">
```

۴. اسکریپت‌ها را قبل از `</body>` اضافه کنید:

```html
<script src="/assets/js/api.js"></script>
<script src="/assets/js/chat.js"></script>
```

۵. کلاس `preview-page` روی `<body>` را حذف کنید؛ آن فقط برای پس‌زمینهٔ صفحهٔ پیش‌نمایش است. استایل‌های چت به `.gu-chat-root` محدود شده‌اند و به هدر/فوتر سایت کاری ندارند.

۶. به `.gu-chat-root` ارتفاع بدهید تا صفحهٔ چت پر شود؛ مثلاً:

```css
.gu-chat-root {
  height: calc(100vh - 140px); /* ارتفاع هدر و فوتر سایت */
  min-height: 560px;
}
```

> `chat.js` نسبت به نبودن نوار و پنل پیش‌نمایش مقاوم است؛ می‌توانید `demo-bar`، `demo-panel` و دکمهٔ تم پیش‌نمایش را حذف کنید. فقط `toast-stack`، مودال‌ها و صفحهٔ چت لازم‌اند.

---

## ۳) آیتم منوی «چت» (پنل کاربر و پنل مدیر)

همان یک کامپوننت در هر دو پنل استفاده می‌شود. مارک‌آپ در `components/chat-nav-item.html` است:

```html
<a href="/chat" class="chat-nav-item" data-chat-nav-item data-unread="<?= (int)$unread ?>" aria-label="چت">
  <svg class="chat-nav-item__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-3.4-.6L3 21l1.7-4.3A8.4 8.4 0 1 1 21 11.5Z"/>
  </svg>
  <span class="chat-nav-item__label">چت</span>
  <span class="chat-nav-item__badge" data-chat-unread hidden>۰</span>
</a>
```

```html
<link rel="stylesheet" href="/assets/css/chat-nav-item.css">
<script src="/assets/js/chat-nav-item.js" defer></script>
```

- تعداد اولیه را با `data-unread` بدهید؛ یا از JS:
  ```js
  window.ChatNavItem.setUnread(<?= (int)$unread ?>);
  ```
- وقتی تعداد صفر باشد شمارنده خودکار پنهان می‌شود و `aria-label` به «چت» برمی‌گردد.
- برای هم‌گام‌سازی زنده با صفحهٔ چت:
  ```js
  document.dispatchEvent(new CustomEvent('godupload:unread', {
    detail: { count: 4 }
  }));
  ```
- برچسب دسترس‌پذیر به‌صورت خودکار «چت، ۴ پیام خوانده‌نشده» می‌شود.
- همین فایل را در پنل مدیر هم قرار دهید؛ فقط مقدار شمارنده متفاوت است.

---

## ۴) قرارداد بک‌اند

`assets/js/api.js` را با پیاده‌سازی واقعی جایگزین کنید. رابط فقط این متدها را صدا می‌زند:

| متد | پیشنهاد مسیر | ورودی | خروجی |
| --- | --- | --- | --- |
| `me()` | `GET /api/chat/me` | — | `User` |
| `updateMe({name, username})` | `PUT /api/chat/me` | JSON | `User` |
| `conversations()` | `GET /api/chat/conversations` | — | `Conversation[]` |
| `messages(id, {older})` | `GET /api/chat/conversations/{id}/messages?before=…` | — | `{ messages, hasOlder, prepended? }` |
| `sendMessage(id, text)` | `POST /api/chat/conversations/{id}/messages` | `{ text }` | `Message` |
| `markRead(id)` | `POST /api/chat/conversations/{id}/read` | — | مجموع خوانده‌نشده |
| `searchUser(username)` | `GET /api/chat/users/search?username=…` | — | `User` یا `null` |
| `findOrCreateConversation(userId)` | `POST /api/chat/conversations` | `{ username }` | `{ id }` |
| `lookupUser(username)` | همان جست‌وجو، بدون تأخیر | — | `User` یا `null` |

### مدل داده

```json
{
  "user": {
    "id": "u-1",
    "name": "سارا محمدی",
    "username": "SARA",
    "avatar": "/uploads/avatars/sara.jpg",
    "verified": false,
    "admin": false,
    "online": true
  },
  "conversation": {
    "id": "c-10",
    "user": { "...": "طرف مقابل" },
    "unread": 2,
    "updatedAt": 1765520000000,
    "hasOlder": true,
    "lastMessage": {
      "id": "m-50",
      "from": "them",
      "text": "ممنون از راهنماییت 🙏",
      "at": 1765520000000,
      "status": "read"
    }
  },
  "message": {
    "id": "m-51",
    "from": "me",
    "text": "سلام! به @YOUNES پیام بدهید.",
    "at": 1765520300000,
    "status": "sent"
  }
}
```

- `at` و `updatedAt` میلی‌ثانیه‌اند. اگر بک‌اند ISO برمی‌گرداند، در لایهٔ adapter به عدد تبدیل کنید.
- `from` را در adapter از `sender_id` بسازید: پیام خودتان `me`، طرف مقابل `them`.
- `status`: `pending` / `sent` / `read` / `error`.

### خطاهای تنظیمات

`updateMe` در صورت تکرار یوزرنیم باید خطایی با `code: "USERNAME_TAKEN"` برگرداند تا پیام «این یوزرنیم قبلاً گرفته شده است» نمایش داده شود. کدهای دیگر: `USERNAME_INVALID`، `NAME_INVALID`.

نمونهٔ adapter:

```js
window.ChatAPI = {
  async me() {
    return fetch('/api/chat/me', { credentials: 'include' }).then(r => r.json());
  },
  async searchUser(username) {
    const res = await fetch('/api/chat/users/search?username=' + encodeURIComponent(username), {
      credentials: 'include'
    });
    if (res.status === 404) return null;
    return res.json();
  },
  // ...
};
```

### به‌روزرسانی زنده

- ساده‌ترین راه: هر ۱۰ تا ۱۵ ثانیه `conversations()` و در صورت نیاز `messages(activeId)` را دوباره صدا بزنید.
- یا WebSocket/SSE با رویدادهای `message.created` و `conversation.read` و سپس به‌روزرسانی `state` و رندر.
- شمارندهٔ منو را با `godupload:unread` هم‌گام نگه دارید.

---

## ۵) تیک آبی رسمی و برچسب مدیر

- تیک آبی **فقط** وقتی رندر می‌شود که `user.verified === true` باشد (مقایسهٔ دقیق).
- این مقدار باید از وضعیت تیک رسمی همان حساب در GodUpload بیاید؛ هرگز از نام، یوزرنیم یا نقش حساب ساخته نشود.
- در هر چهار محل نمایش داده می‌شود: فهرست گفت‌وگوها، سربرگ چت، پنجرهٔ پروفایل و نتیجهٔ جست‌وجو.
- برچسب دسترس‌پذیر تیک: «حساب رسمی GodUpload» (`role="img"` + `aria-label`).
- برچسب «مدیر» مستقل است: `user.admin === true` حتی بدون تیک نمایش داده می‌شود (حساب نمونهٔ «امیر رضایی» چنین است).
- `updateMe` هرگز `verified` را تغییر نمی‌دهد؛ تغییر نام یا یوزرنیم وضعیت تیک را عوض نمی‌کند.

---

## ۶) حالت‌های طراحی

پنل «ابزار پیش‌نمایش» (فقط دمو) این حالت‌ها را نشان می‌دهد:

- **عادی**: دادهٔ نمونه با گفت‌وگوی فعال.
- **در حال بارگذاری**: اسکلت فهرست و پیام‌ها.
- **فهرست خالی**: حالت بدون گفت‌وگو + دکمهٔ شروع.
- **بدون انتخاب**: فهرست پر، پنل پیام خالی.
- **شبیه‌سازی خطای ارسال**: پیام با وضعیت خطا + بنر «پیام ارسال نشد» + تلاش دوباره.
- **ورود اول**: پروفایل ناقص + مودال «تکمیل پروفایل» + حالت ذخیرهٔ موفق.

در خروجی نهایی، `demo-bar` و `demo-panel` را حذف کنید؛ منطق چت به آن‌ها وابسته نیست.

---

## ۷) دسترس‌پذیری

- ساختار RTL، فونت وزیرمتن، اندازه‌های خوانا و کنتراست مناسب در هر دو تم.
- مودال‌ها `role="dialog"` و `aria-modal` دارند؛ `Esc` می‌بندد و `Tab` داخل مودال می‌ماند.
- تیک آبی و شمارنده‌ها برچسب متنی دارند؛ شمارندهٔ صفر پنهان می‌شود.
- یوزرنیم‌ها در متن پیام با `dir="ltr"` و `unicode-bidi: isolate` جدا شده‌اند تا در متن فارسی به‌هم نریزند.
- دکمهٔ بازگشت موبایل فقط در عرض کم نمایش داده می‌شود.

---

## ۸) تم روشن و تیره

تم با `data-theme="light"` روی `<html>` عوض می‌شود و در `localStorage` با کلید `godupload-chat-theme` ذخیره می‌شود. برای هم‌گام کردن با تم سایت، همان مقدار را روی `<html>` بگذارید. تمام رنگ‌ها در متغیرهای ابتدای `chat.css` تعریف شده‌اند.

---

## ۹) نکات امنیتی برای بک‌اند

- عضویت کاربر در گفت‌وگو را در سرور بررسی کنید؛ به `conversation_id` از کلاینت اعتماد نکنید.
- متن پیام و نام/یوزرنیم را در سرور اعتبارسنجی و در خروجی escape کنید (رابط هم escape می‌کند).
- یوزرنیم را یکتا و case-insensitive نگه دارید؛ خطای `USERNAME_TAKEN` را از دیتابیس برگردانید.
- `verified` و `admin` فقط از دیتابیس خوانده شوند؛ هرگز از ورودی کلاینت.
- نرخ ارسال پیام و جست‌وجوی یوزرنیم را محدود کنید.
- برای آپلود آواتار، نوع و اندازهٔ فایل را در سرور بررسی کنید.

---

## ۱۰) نکتهٔ پیش‌نمایش

در مرورگر خودکار پیش‌نمایش، فوکوس صفحه از دست می‌رود و Clipboard API خطای `Document is not focused` می‌دهد؛ در این حالت رابط یوزرنیم را انتخاب می‌کند و پیام راهنما نشان می‌دهد. با کلیک واقعی کاربر در مرورگر، کپی انجام می‌شود و پیام «یوزرنیم کپی شد» نمایش داده می‌شود. برای اطمینان، مسیر موفق را روی مرورگر واقعی یک‌بار امتحان کنید.
