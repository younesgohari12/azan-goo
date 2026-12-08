// خطاهای لایه API

export class ApiError extends Error {
  constructor(code, message, status = 0, data = null) {
    super(message || 'درخواست ناموفق بود.');
    this.name = 'ApiError';
    this.code = code || 'unknown_error';
    this.status = status;
    this.data = data;
  }
}

export function isNetworkError(err) {
  return err instanceof ApiError && (err.code === 'network_error' || err.status === 0);
}

export function isForbidden(err) {
  return err instanceof ApiError && (err.status === 403 || err.code === 'wom_forbidden');
}

export function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
