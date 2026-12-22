const API_URL = 'http://127.0.0.1:8000';

function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchCategories() {
  const res = await fetch(`${API_URL}/categories`);
  if (!res.ok) throw new Error('Не вдалося завантажити категорії');
  return res.json();
}

export async function fetchEquipment({
  categoryId,
  status,
  search,
  minPrice,
  maxPrice,
  startDate,
  endDate,
} = {}) {
  const params = new URLSearchParams();
  const trimmedSearch = String(search ?? '').trim();
  const trimmedMinPrice = String(minPrice ?? '').trim();
  const trimmedMaxPrice = String(maxPrice ?? '').trim();

  if (trimmedSearch) params.append('search', trimmedSearch);
  if (
    trimmedMinPrice !== '' &&
    Number.isFinite(Number(trimmedMinPrice)) &&
    Number(trimmedMinPrice) >= 0
  ) {
    params.append('min_price', trimmedMinPrice);
  }
  if (
    trimmedMaxPrice !== '' &&
    Number.isFinite(Number(trimmedMaxPrice)) &&
    Number(trimmedMaxPrice) >= 0
  ) {
    params.append('max_price', trimmedMaxPrice);
  }
  if (categoryId) params.append('category_id', categoryId);
  if (status) params.append('status', status);
  if (startDate && endDate) {
    params.append('startDate', startDate);
    params.append('endDate', endDate);
  }

  const query = params.toString();
  const res = await fetch(`${API_URL}/equipment${query ? `?${query}` : ''}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Помилка завантаження каталогу');
  }
  return res.json();
}

export async function createBooking({ equipmentId, startDate, endDate }) {
  const res = await fetch(`${API_URL}/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ equipmentId, startDate, endDate }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.detail || 'Не вдалося створити бронювання');
    error.status = res.status;
    throw error;
  }
  return data;
}
