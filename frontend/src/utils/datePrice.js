export function getTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoToUtcMs(isoDate) {
  const [year, month, day] = String(isoDate).slice(0, 10).split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

export function addDaysIso(isoDate, deltaDays) {
  const msPerDay = 24 * 60 * 60 * 1000;
  const dt = new Date(parseIsoToUtcMs(isoDate) + deltaDays * msPerDay);
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDate(isoDate, includeYear = false) {
  if (!isoDate) return '';
  const [y, m, d] = String(isoDate).slice(0, 10).split('-');
  if (!y || !m || !d) return String(isoDate);
  return includeYear ? `${d}.${m}.${y}` : `${d}.${m}`;
}

export function formatCompactRange(startIso, endIso) {
  if (!startIso) return '';
  const s = String(startIso).slice(0, 10);
  const e = String(endIso || startIso).slice(0, 10);
  const currentYear = String(new Date().getFullYear());
  const [sy, sm, sd] = s.split('-');
  const [ey, em, ed] = e.split('-');

  if (!sd || !sm) return `${s}–${e}`;

  if (s === e) {
    return sy !== currentYear ? `${sd}.${sm}.${sy.slice(-2)}` : `${sd}.${sm}`;
  }

  const showYear = sy !== ey || ey !== currentYear;
  if (showYear) {
    return sy === ey
      ? `${sd}.${sm}–${ed}.${em}.${ey.slice(-2)}`
      : `${sd}.${sm}.${sy.slice(-2)}–${ed}.${em}.${ey.slice(-2)}`;
  }

  return `${sd}.${sm}–${ed}.${em}`;
}

export function isDateInRanges(isoDate, ranges = []) {
  if (!isoDate || !Array.isArray(ranges) || ranges.length === 0) return false;
  return ranges.some((range) => range?.start_date <= isoDate && isoDate <= range?.end_date);
}

export function doesRangeOverlapBooked(startDate, endDate, ranges = []) {
  if (!startDate || !endDate || !Array.isArray(ranges) || ranges.length === 0) {
    return false;
  }
  return ranges.some((range) => range?.start_date <= endDate && range?.end_date >= startDate);
}

export function findFirstAvailableDate(ranges = [], fromIso = getTodayIso()) {
  if (!Array.isArray(ranges) || ranges.length === 0) return fromIso;

  const sorted = [...ranges]
    .filter((r) => r?.start_date && r?.end_date)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  let candidate = fromIso;
  for (const range of sorted) {
    if (range.end_date < candidate) continue;
    if (range.start_date <= candidate && candidate <= range.end_date) {
      candidate = addDaysIso(range.end_date, 1);
    } else if (range.start_date > candidate) {
      break;
    }
  }
  return candidate;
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
