const API_URL = import.meta.env?.VITE_API_URL || 'http://127.0.0.1:8000';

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
  sortBy,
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
  if (sortBy && sortBy !== 'newest') {
    params.append('sort_by', sortBy);
  }

  const query = params.toString();
  const res = await fetch(`${API_URL}/equipment${query ? `?${query}` : ''}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Помилка завантаження каталогу');
  }
  return res.json();
}

export async function fetchEquipmentBookedDates(equipmentId) {
  const res = await fetch(`${API_URL}/equipment/${equipmentId}/booked-dates`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Не вдалося завантажити зайняті дати');
  }
  return res.json();
}

export async function fetchEquipmentById(equipmentId) {
  const res = await fetch(`${API_URL}/equipment/${equipmentId}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Не вдалося завантажити картку девайсу');
  }
  return res.json();
}

export async function fetchEquipmentAlternatives(
  equipmentId,
  { startDate, endDate, limit = 5, sortBy = 'match_desc' } = {},
) {
  const params = new URLSearchParams({
    limit: String(limit),
    sort_by: sortBy,
  });
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);

  const res = await fetch(`${API_URL}/equipment/${equipmentId}/alternatives?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Не вдалося підібрати альтернативи');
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
