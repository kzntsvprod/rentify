export function getTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoToUtcMs(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

export function calculateRentalSummary(dailyPrice, startDate, endDate) {
  if (!startDate || !endDate) {
    return { days: 0, totalPrice: 0, error: null };
  }

  const todayIso = getTodayIso();
  if (startDate < todayIso) {
    return { days: 0, totalPrice: 0, error: 'Дата початку не може бути в минулому' };
  }

  if (endDate < startDate) {
    return { days: 0, totalPrice: 0, error: 'Дата завершення не може бути раніше початку' };
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  const days = Math.round((parseIsoToUtcMs(endDate) - parseIsoToUtcMs(startDate)) / msPerDay) + 1;
  const totalPrice = Number((days * Number(dailyPrice)).toFixed(2));

  return { days, totalPrice, error: null };
}
