import api from './axios';

export const getActiveBookings = async (search = '') => {
  const params = search.trim() ? { search: search.trim() } : {};
  const { data } = await api.get('/bookings/active', { params });
  return data;
};

export const issueBookingEquipment = async (bookingId) => {
  const { data } = await api.patch(`/bookings/${bookingId}/issue`);
  return data;
};

export const completeBookingReturn = async (bookingId, { actualReturnDate, equipmentStatus }) => {
  const { data } = await api.patch(`/bookings/${bookingId}/complete`, {
    actualReturnDate,
    equipmentStatus,
  });
  return data;
};

export const getUsers = async (search = '') => {
  const params = search.trim() ? { search: search.trim() } : {};
  const { data } = await api.get('/auth/users', { params });
  return data;
};

export const updateUserRole = async (userId, role) => {
  const { data } = await api.patch(`/auth/users/${userId}/role`, { role });
  return data;
};
