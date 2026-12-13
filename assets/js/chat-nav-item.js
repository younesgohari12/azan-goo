/* ============================================================
   آیتم منوی «چت» — GodUpload
   API عمومی:  window.ChatNavItem.setUnread(n)
   رویداد:     document → 'godupload:unread'  { detail: { count } }
   ============================================================ */
(function () {
  'use strict';

  var items = Array.prototype.slice.call(document.querySelectorAll('[data-chat-nav-item]'));
  var current = 0;
  var faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function toFa(value) {
    return String(value).replace(/\d/g, function (d) {
      return faDigits[Number(d)];
    });
  }

  function normalize(count) {
    var n = Number(count);
    if (!isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function setUnread(count) {
    current = normalize(count);

    items.forEach(function (item) {
      var badge = item.querySelector('[data-chat-unread]');
      if (!badge) return;

      var labelNode = item.querySelector('.chat-nav-item__label');
      var label = (labelNode && labelNode.textContent.trim()) || 'چت';

      if (current === 0) {
        badge.hidden = true;
        badge.textContent = '';
        badge.removeAttribute('data-empty');
        item.setAttribute('aria-label', label);
      } else {
        badge.hidden = false;
        badge.textContent = current > 99 ? '+۹۹' : toFa(current);
        item.setAttribute('aria-label', label + '، ' + toFa(current) + ' پیام خوانده‌نشده');
      }
    });
  }

  // مقدار اولیه از HTML (اگر بک‌اند آن را رندر کرده باشد)
  items.forEach(function (item) {
    if (item.hasAttribute('data-unread')) {
      setUnread(item.getAttribute('data-unread'));
    }
  });

  // هم‌گام‌سازی با صفحهٔ چت
  document.addEventListener('godupload:unread', function (event) {
    var detail = event && event.detail;
    if (detail && typeof detail.count !== 'undefined') {
      setUnread(detail.count);
    }
  });

  window.ChatNavItem = {
    setUnread: setUnread,
    getUnread: function () {
      return current;
    }
  };
})();
