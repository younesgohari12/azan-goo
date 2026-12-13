/* ==========================================================================
   GodUpload Chat — لایهٔ داده و قرارداد API
   --------------------------------------------------------------------------
   این فایل فقط برای پیش‌نمایش است. برای اتصال به بک‌اند PHP، همان متدهای
   window.ChatAPI را با fetch به مسیرهای واقعی پیاده‌سازی کنید:

     GET    /api/chat/me
     PUT    /api/chat/me                 { name, username }
     GET    /api/chat/conversations
     GET    /api/chat/conversations/{id}/messages?before={cursor}
     POST   /api/chat/conversations/{id}/messages   { text }
     POST   /api/chat/conversations/{id}/read
     GET    /api/chat/users/search?username={username}
     POST   /api/chat/conversations       { username }   ← شروع گفت‌وگو

   نکتهٔ مهم: مقدار verified فقط از وضعیت تیک رسمی حساب در GodUpload
   می‌آید. هیچ‌جای رابط، تیک را از نام یا یوزرنیم حساب نمی‌سازد.
   ========================================================================== */
(function () {
  'use strict';

  var MINUTE = 60 * 1000;
  var DAY = 24 * 60;
  var now = Date.now();

  function ago(minutes) {
    return now - Math.round(minutes * MINUTE);
  }

  function msg(id, from, text, at, status) {
    return {
      id: id,
      from: from,               // 'me' | 'them'
      text: text,
      at: at,                   // timestamp (ms)
      status: status || 'read'  // 'pending' | 'sent' | 'read' | 'error'
    };
  }

  /* حساب‌های نمونه — verified و admin مستقل از هم و مستقل از نام هستند. */
  var directory = {
    GODUPLOAD: {
      id: 'u-godupload',
      name: 'GodUpload',
      username: 'GODUPLOAD',
      avatar: 'assets/img/avatar-godupload.svg',
      verified: true,
      admin: true,
      online: true
    },
    SUPPORT: {
      id: 'u-support',
      name: 'پشتیبانی GodUpload',
      username: 'SUPPORT',
      avatar: 'assets/img/avatar-support.svg',
      verified: true,
      admin: true,
      online: false
    },
    SARA: {
      id: 'u-sara',
      name: 'سارا محمدی',
      username: 'SARA',
      avatar: 'assets/img/avatar-sara.svg',
      verified: false,
      admin: false,
      online: true
    },
    NEGIN: {
      id: 'u-negin',
      name: 'نگین کریمی',
      username: 'NEGIN',
      avatar: 'assets/img/avatar-negin.svg',
      verified: false,
      admin: false,
      online: false
    },
    YOUNES: {
      id: 'u-younes',
      name: 'یونس ق.',
      username: 'YOUNES',
      avatar: null,
      verified: false,
      admin: false,
      online: true
    },
    AMIR: {
      id: 'u-amir',
      name: 'امیر رضایی',
      username: 'AMIR',
      avatar: null,
      verified: false,
      admin: true,             // مدیرِ بدون تیک — برای نمایش استقلال دو نشان
      online: false
    }
  };

  function initialState() {
    return {
      currentUser: {
        id: 'me',
        name: 'کاربر مهمان',
        username: 'GUEST',
        avatar: null,
        verified: false,
        admin: false
      },
      savedProfile: null,
      firstLogin: false,
      failNext: false,
      conversations: [
        {
          id: 'c-godupload',
          user: directory.GODUPLOAD,
          unread: 0,
          updatedAt: ago(3),
          hasOlder: true,
          messages: [
            msg('m1', 'them', 'سلام 👋 به GodUpload خوش آمدید. برای شروع می‌توانید فایل‌هایتان را همین‌جا برای پشتیبانی بفرستید.', ago(74)),
            msg('m2', 'them', 'اگر سؤالی داشتید به @YOUNES پیام بدهید.', ago(73)),
            msg('m3', 'me', 'سلام، ممنون! برای آپلود فایل ۲ گیگابایتی محدودیتی هست؟', ago(66), 'read'),
            msg('m4', 'them', 'خیر، پلن حرفه‌ای تا ۵ گیگابایت را پشتیبانی می‌کند.', ago(64)),
            msg('m5', 'me', 'عالیه، ممنون از پاسخگویی سریع 🙏', ago(12), 'read'),
            msg('m6', 'them', 'فایل شما با موفقیت بارگذاری شد ✅', ago(3))
          ],
          older: [
            msg('o1', 'them', 'راهنمای شروع کار با GodUpload را برایتان ارسال کردیم.', ago(27 * 60)),
            msg('o2', 'me', 'دریافت کردم، ممنون.', ago(26 * 60 + 45), 'read'),
            msg('o3', 'them', 'اگر لینک دانلود منقضی شد، از بخش «فایل‌های من» دوباره دریافت کنید.', ago(26 * 60 + 10)),
            msg('o4', 'me', 'حتماً، همین کار را می‌کنم.', ago(25 * 60 + 50), 'read')
          ]
        },
        {
          id: 'c-sara',
          user: directory.SARA,
          unread: 2,
          updatedAt: ago(96),
          hasOlder: true,
          messages: [
            msg('s1', 'them', 'سلام! فایل psd رو آپلود کردم، مشکلی نداره؟', ago(121)),
            msg('s2', 'me', 'سلام سارا، چک می‌کنم و خبر می‌دم.', ago(114), 'read'),
            msg('s3', 'them', 'ممنون از راهنماییت 🙏', ago(96))
          ],
          older: [
            msg('so1', 'them', 'فایل قبلی هم بدون مشکل باز شد.', ago(2 * 24 * 60)),
            msg('so2', 'me', 'خوشحالم که به کارت اومد.', ago(2 * 24 * 60 - 10), 'read')
          ]
        },
        {
          id: 'c-amir',
          user: directory.AMIR,
          unread: 1,
          updatedAt: ago(26 * 60),
          hasOlder: true,
          messages: [
            msg('a1', 'me', 'سلام امیر، لینک دانلود فایل قبلی منقضی شده بود.', ago(27 * 60), 'read'),
            msg('a2', 'them', 'لینک دانلود رو دوباره می‌فرستی؟', ago(26 * 60))
          ],
          older: [
            msg('ao1', 'them', 'فایل جدید رو گذاشتم روی سرور.', ago(4 * 24 * 60)),
            msg('ao2', 'me', 'عالیه، بررسی می‌کنم.', ago(4 * 24 * 60 - 12), 'read')
          ]
        },
        {
          id: 'c-negin',
          user: directory.NEGIN,
          unread: 0,
          updatedAt: ago(2 * 24 * 60),
          hasOlder: false,
          messages: [
            msg('n1', 'me', 'سلام نگین، فایل نمونه رو دیدی؟', ago(2 * 24 * 60 + 40), 'read'),
            msg('n2', 'them', 'آره، خیلی خوب بود. مرسی 🌸', ago(2 * 24 * 60 + 20)),
            msg('n3', 'them', 'باشه، پس فردا هماهنگ می‌کنیم', ago(2 * 24 * 60))
          ],
          older: []
        },
        {
          id: 'c-support',
          user: directory.SUPPORT,
          unread: 0,
          updatedAt: ago(6 * 24 * 60),
          hasOlder: false,
          messages: [
            msg('p1', 'them', 'تیکت شما با موفقیت بسته شد.', ago(6 * 24 * 60)),
            msg('p2', 'them', 'اگر مشکل ادامه داشت، همین‌جا پیام بدهید.', ago(6 * 24 * 60 - 2))
          ],
          older: []
        }
      ]
    };
  }

  var db = initialState();

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function wait(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function fail(code, message) {
    var error = new Error(message || code);
    error.code = code;
    return error;
  }

  function normalizeUsername(value) {
    return String(value || '').trim().replace(/^@+/, '').toUpperCase();
  }

  function findConversation(id) {
    return db.conversations.filter(function (c) {
      return c.id === id;
    })[0];
  }

  function summary(conversation) {
    var messages = conversation.messages;
    var last = messages.length ? messages[messages.length - 1] : null;
    return {
      id: conversation.id,
      user: clone(conversation.user),
      unread: conversation.unread,
      updatedAt: conversation.updatedAt,
      lastMessage: last ? clone(last) : null,
      hasOlder: !!conversation.hasOlder
    };
  }

  window.ChatAPI = {
    /* حساب فعلی */
    me: function () {
      return wait(160).then(function () {
        return clone(db.currentUser);
      });
    },

    /* ذخیرهٔ نام نمایشی و یوزرنیم — verified هرگز تغییر نمی‌کند */
    updateMe: function (payload) {
      return wait(520).then(function () {
        var name = String((payload && payload.name) || '').trim();
        var username = normalizeUsername(payload && payload.username);

        if (name.length < 2) throw fail('NAME_INVALID', 'نام نمایشی کوتاه است.');
        if (!/^[A-Z0-9_]{3,20}$/.test(username)) {
          throw fail('USERNAME_INVALID', 'قالب یوزرنیم معتبر نیست.');
        }

        var taken = Object.keys(directory).some(function (key) {
          return directory[key].username === username && directory[key].id !== db.currentUser.id;
        });
        if (taken) throw fail('USERNAME_TAKEN', 'این یوزرنیم قبلاً گرفته شده است.');

        db.currentUser.name = name;
        db.currentUser.username = username;
        /* db.currentUser.verified دست نمی‌خورد. */
        db.firstLogin = false;
        return clone(db.currentUser);
      });
    },

    /* فهرست گفت‌وگوها */
    conversations: function () {
      return wait(700).then(function () {
        return db.conversations
          .slice()
          .sort(function (a, b) { return b.updatedAt - a.updatedAt; })
          .map(summary);
      });
    },

    /* پیام‌های یک گفت‌وگو؛ با older:true پیام‌های قبلی هم برگردانده می‌شوند */
    messages: function (conversationId, options) {
      var older = !!(options && options.older);
      return wait(older ? 850 : 320).then(function () {
        var conversation = findConversation(conversationId);
        if (!conversation) throw fail('CONVERSATION_NOT_FOUND');

        var prepended = 0;
        if (older && conversation.hasOlder) {
          var previous = conversation.older || [];
          conversation.messages = previous.concat(conversation.messages);
          conversation.older = [];
          conversation.hasOlder = false;
          prepended = previous.length;
        }

        return {
          messages: clone(conversation.messages),
          hasOlder: !!conversation.hasOlder,
          prepended: prepended
        };
      });
    },

    /* ارسال پیام */
    sendMessage: function (conversationId, text) {
      return wait(680).then(function () {
        var conversation = findConversation(conversationId);
        if (!conversation) throw fail('CONVERSATION_NOT_FOUND');

        if (db.failNext) {
          db.failNext = false;
          throw fail('SEND_FAILED', 'ارسال پیام ناموفق بود.');
        }

        var message = msg('m-' + Date.now(), 'me', String(text || '').trim(), Date.now(), 'sent');
        conversation.messages.push(message);
        conversation.updatedAt = message.at;
        return clone(message);
      });
    },

    /* علامت‌گذاری گفت‌وگو به‌عنوان خوانده‌شده */
    markRead: function (conversationId) {
      return wait(140).then(function () {
        var conversation = findConversation(conversationId);
        if (conversation) conversation.unread = 0;
        return db.conversations.reduce(function (total, c) { return total + c.unread; }, 0);
      });
    },

    /* جست‌وجوی یوزرنیم */
    searchUser: function (query) {
      var username = normalizeUsername(query);
      return wait(620).then(function () {
        var found = Object.keys(directory)
          .map(function (key) { return directory[key]; })
          .filter(function (user) { return user.username === username; })[0];
        return found ? clone(found) : null;
      });
    },

    /* یافتن کاربر بدون تأخیر (برای کلیک روی منشن) */
    lookupUser: function (username) {
      var found = directory[normalizeUsername(username)];
      return Promise.resolve(found ? clone(found) : null);
    },

    /* یافتن یا ساختن گفت‌وگو با یک حساب */
    findOrCreateConversation: function (userId) {
      return wait(260).then(function () {
        var existing = db.conversations.filter(function (c) {
          return c.user.id === userId;
        })[0];
        if (existing) return existing.id;

        var user = Object.keys(directory)
          .map(function (key) { return directory[key]; })
          .filter(function (u) { return u.id === userId; })[0];
        if (!user) throw fail('USER_NOT_FOUND');

        var conversation = {
          id: 'c-' + user.id,
          user: user,
          unread: 0,
          updatedAt: Date.now(),
          hasOlder: false,
          messages: [],
          older: []
        };
        db.conversations.unshift(conversation);
        return conversation.id;
      });
    },

    /* ابزارهای پیش‌نمایش */
    setFailNext: function (value) {
      db.failNext = !!value;
    },

    setFirstLogin: function (value) {
      if (value) {
        if (!db.savedProfile) db.savedProfile = clone(db.currentUser);
        db.currentUser.name = '';
        db.currentUser.username = '';
        db.firstLogin = true;
      } else {
        if (db.savedProfile) {
          db.currentUser = db.savedProfile;
          db.savedProfile = null;
        }
        db.firstLogin = false;
      }
    },

    reset: function () {
      now = Date.now();
      db = initialState();
    }
  };
})();
