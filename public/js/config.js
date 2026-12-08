// پیکربندی: پیش‌نمایش با داده نمونه، یا اتصال واقعی به REST وردپرس.
// در وردپرس، پیش از بارگذاری این فایل مقدارها تزریق می‌شوند:
// window.WOM_UI_CONFIG = { mode:'wordpress', restUrl: rest_url('wom/v1/'), nonce: wp_create_nonce('wp_rest') }

const injected = typeof window !== 'undefined' && window.WOM_UI_CONFIG ? window.WOM_UI_CONFIG : {};

export const config = {
  mode: injected.mode === 'wordpress' ? 'wordpress' : 'preview',
  restUrl: typeof injected.restUrl === 'string' ? injected.restUrl : '',
  nonce: typeof injected.nonce === 'string' ? injected.nonce : '',
  mount: injected.mount || '#wom-root',
  shopName: injected.shopName || 'فروشگاه نمونه',
  // زمینه سفارش برای کارت مشتری؛ از قالب ووکامرس تزریق می‌شود.
  order: injected.order || null,
};

export const isPreview = config.mode === 'preview';
