// تولید QR به‌صورت محلی؛ هیچ درخواستی به سرویس بیرونی فرستاده نمی‌شود.

export function renderQr(container, payload, size = 156) {
  container.replaceChildren();
  const text = String(payload || '').trim();
  if (!text) return false;

  try {
    if (typeof window.qrcode !== 'function') return false;
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const scale = 2;
    const pixel = size * scale;
    const cell = pixel / count;

    const canvas = document.createElement('canvas');
    canvas.width = pixel;
    canvas.height = pixel;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'کد QR برای باز کردن بله');

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pixel, pixel);
    ctx.fillStyle = '#172033';
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (!qr.isDark(row, col)) continue;
        ctx.fillRect(Math.round(col * cell), Math.round(row * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }

    container.append(canvas);
    return true;
  } catch (_) {
    return false;
  }
}
