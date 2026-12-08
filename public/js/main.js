// نقطه ورود: ساخت پوسته و شروع مسیریابی

import { config, isPreview } from './config.js';
import { buildShell } from './views/shell.js';
import { startRouter, reload } from './router.js';
import { resetPreview, setPreviewMode } from './preview/backend.js';
import { pageState } from './views/shared.js';

function mount(target) {
  const root =
    (typeof target === 'string' ? document.querySelector(target) : target) ||
    document.querySelector(config.mount) ||
    document.getElementById('wom-root');

  if (!root) return;

  root.classList.add('wom-app');
  root.setAttribute('dir', 'rtl');

  if (config.mode === 'wordpress' && !config.restUrl) {
    root.replaceChildren(
      pageState({
        iconName: 'plug',
        title: 'نشانی REST تنظیم نشده است',
        text: 'این رابط باید از داخل افزونه وردپرس با rest_url( "wom/v1/" ) و nonce بارگذاری شود. مسیر پایه را در فایل عمومی هارد‌کد نکنید.',
      }),
    );
    return;
  }

  const shell = buildShell(root, {
    onReset() {
      resetPreview();
      setPreviewMode('normal');
      if (location.hash && location.hash !== '#/overview') {
        location.hash = '#/overview';
      } else {
        reload();
      }
    },
  });

  startRouter(shell);
}

mount();

// API عمومی برای جاسازی در وردپرس
window.WomUI = {
  mount,
  reload,
  isPreview,
};
