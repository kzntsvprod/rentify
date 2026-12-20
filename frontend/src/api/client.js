const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export const apiRequest = async (path, options = {}) => {
  const token = localStorage.getItem('access_token');

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    const netError = new Error('Сервер недоступний. Перевірте підключення або запустіть бекенд.');
    netError.status = 0;
    throw netError;
  }

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    let message = 'Сталася помилка під час запиту';
    if (typeof data?.detail === 'string') {
      message = data.detail;
    } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
      message = data.detail[0].msg;
    } else if (data?.detail?.message) {
      message = data.detail.message;
    }

    const err = new Error(message);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
};

export const apiDownload = async (path, fallbackFilename = 'export.csv') => {
  const token = localStorage.getItem('access_token');
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { headers });
  } catch {
    throw new Error('Сервер недоступний. Перевірте підключення або запустіть бекенд.');
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : 'Не вдалося сформувати файл для завантаження';
    throw new Error(message);
  }

  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
