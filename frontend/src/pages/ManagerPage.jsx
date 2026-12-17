import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  PackageCheck,
  RefreshCw,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const getTodayIso = () => new Date().toISOString().split('T')[0];

const formatDateRange = (startIso, endIso) => {
  if (!startIso || !endIso) return `${startIso || ''} — ${endIso || ''}`;
  const [sy, sm, sd] = String(startIso).split('-');
  const [ey, em, ed] = String(endIso).split('-');
  if (!sd || !ed) return `${startIso} — ${endIso}`;
  return sy === ey ? `${sd}.${sm} — ${ed}.${em}.${ey}` : `${sd}.${sm}.${sy} — ${ed}.${em}.${ey}`;
};

const formatPrice = (value) => {
  const num = Number(value);
  return Number.isNaN(num) ? value : num.toLocaleString('uk-UA');
};

const ManagerPage = () => {
  const { user } = useAuth();
  const currentUserId = user?.id || user?._id;

  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [issuingId, setIssuingId] = useState(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [returnTarget, setReturnTarget] = useState(null);
  const [returnDate, setReturnDate] = useState(getTodayIso());
  const [returnCondition, setReturnCondition] = useState('');
  const [completing, setCompleting] = useState(false);

  const isBookingSelfBlocked = (booking) =>
    Boolean(
      user?.role === 'MANAGER' &&
      currentUserId &&
      String(booking.user_id) === String(currentUserId),
    );

  const loadBookings = useCallback(async (query = '') => {
    setLoading(true);
    setErrorMsg('');
    try {
      const trimmed = query.trim();
      const endpoint = trimmed
        ? `/bookings/active?search=${encodeURIComponent(trimmed)}`
        : '/bookings/active';
      const data = await apiRequest(endpoint);
      setBookings(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadBookings(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, loadBookings]);

  useEffect(() => {
    if (!returnTarget) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !completing) {
        setReturnTarget(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [returnTarget, completing]);

  const handleIssue = async (booking) => {
    if (isBookingSelfBlocked(booking)) return;

    setErrorMsg('');
    setSuccessMsg('');
    setIssuingId(booking.id);

    try {
      const updated = await apiRequest(`/bookings/${booking.id}/issue`, {
        method: 'PATCH',
      });
      setBookings((prev) => prev.map((item) => (item.id === booking.id ? updated : item)));
      setSuccessMsg(
        `Девайс "${booking.equipment_name || 'Обладнання'}" видано клієнту (#${booking.id.slice(-6)}).`,
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIssuingId(null);
    }
  };

  const openReturnModal = (booking) => {
    if (isBookingSelfBlocked(booking)) return;

    setErrorMsg('');
    setReturnTarget(booking);
    setReturnDate(getTodayIso());
    setReturnCondition('');
  };

  const closeReturnModal = () => {
    if (completing) return;
    setReturnTarget(null);
    setReturnCondition('');
  };

  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (!returnTarget || !returnCondition) return;

    setErrorMsg('');
    setSuccessMsg('');
    setCompleting(true);

    try {
      await apiRequest(`/bookings/${returnTarget.id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({
          actualReturnDate: returnDate,
          equipmentStatus: returnCondition,
        }),
      });

      setBookings((prev) => prev.filter((item) => item.id !== returnTarget.id));
      const statusLabel =
        returnCondition === 'AVAILABLE' ? 'Вільно (AVAILABLE)' : 'На обслуговуванні (MAINTENANCE)';
      setSuccessMsg(
        `Оренду #${returnTarget.id.slice(-6)} закрито. Статус техніки: ${statusLabel}.`,
      );
      setReturnTarget(null);
      setReturnCondition('');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCompleting(false);
    }
  };

  const issuedCount = bookings.filter((b) => Boolean(b.issued_at)).length;
  const waitingCount = bookings.length - issuedCount;

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101222]/85 p-6 backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-500/20 blur-[80px]" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#B8FF29]">
              // Операційна стійка
            </p>
            <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
              Панель менеджера
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Пошук активних оренд, видача девайсів клієнтам та прийом повернень
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Активних</p>
              <p className="font-display text-2xl font-extrabold text-white">{bookings.length}</p>
            </div>
            <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Очікують</p>
              <p className="font-display text-2xl font-extrabold text-amber-300">{waitingCount}</p>
            </div>
            <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">На руках</p>
              <p className="font-display text-2xl font-extrabold text-cyan-300">{issuedCount}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Швидкий пошук за прізвищем клієнта, email або номером замовлення (#df1aa2)..."
            className="w-full rounded-sm border border-white/15 bg-[#111322] py-3 pl-11 pr-10 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Очистити пошук"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadBookings(search)}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-white/15 bg-[#111322] px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Оновити
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-sm border border-[#B8FF29]/40 bg-[#B8FF29]/10 px-4 py-3 text-sm text-[#B8FF29]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 backdrop-blur-md">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-[#B8FF29] to-violet-500" />

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
              Завантаження активних оренд...
            </div>
          ) : bookings.length === 0 ? (
            <div className="py-16 text-center text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
              {search.trim()
                ? 'За цим запитом активних оренд не знайдено'
                : 'Наразі немає активних бронювань'}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Замовлення</th>
                  <th className="px-5 py-3.5">Клієнт</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Період / Сума</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Статус</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {bookings.map((booking) => {
                  const isIssued = Boolean(booking.issued_at);
                  const isOwnBooking = Boolean(
                    currentUserId && String(booking.user_id) === String(currentUserId),
                  );
                  const isSelfBlocked = user?.role === 'MANAGER' && isOwnBooking;

                  return (
                    <tr key={booking.id} className="transition hover:bg-white/[0.025]">
                      <td className="px-5 py-4 align-middle">
                        <div className="font-semibold text-white">
                          {booking.equipment_name || booking.equipment_id}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[#B8FF29]/85">
                          #{booking.id.slice(-6)}
                        </div>
                      </td>

                      <td className="px-5 py-4 align-middle">
                        <div className="flex items-center gap-2 font-medium text-slate-100">
                          <span>{booking.user_full_name || 'Клієнт'}</span>
                          {isOwnBooking && (
                            <span className="rounded-sm border border-[#B8FF29]/30 bg-[#B8FF29]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B8FF29]">
                              Ви
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {booking.user_email || booking.user_id}
                        </div>
                      </td>

                      <td className="px-5 py-4 align-middle whitespace-nowrap tabular-nums">
                        <div className="text-sm text-slate-200">
                          {formatDateRange(booking.start_date, booking.end_date)}
                        </div>
                        <div className="mt-0.5 font-display text-sm font-bold text-white">
                          {formatPrice(booking.total_price)} ₴
                        </div>
                      </td>

                      <td className="px-5 py-4 align-middle whitespace-nowrap">
                        {isIssued ? (
                          <span className="inline-flex items-center gap-1.5 rounded-sm border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-cyan-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                            На руках
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-sm border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                            Очікує
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 align-middle whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {isSelfBlocked ? (
                            <span
                              title="Власне замовлення має обробити інший менеджер або адміністратор"
                              className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-amber-400/30 bg-amber-400/10 px-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-200"
                            >
                              <Lock className="h-3.5 w-3.5 shrink-0" />
                              Власне замовлення
                            </span>
                          ) : (
                            <>
                              {!isIssued && (
                                <button
                                  type="button"
                                  disabled={issuingId === booking.id}
                                  onClick={() => handleIssue(booking)}
                                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-cyan-400/45 bg-cyan-400/15 px-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/25 disabled:opacity-50"
                                >
                                  <PackageCheck className="h-3.5 w-3.5 shrink-0" />
                                  {issuingId === booking.id ? 'Видача...' : 'Видати'}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => openReturnModal(booking)}
                                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm px-3.5 text-[11px] font-extrabold uppercase tracking-[0.14em] transition ${
                                  isIssued
                                    ? 'bg-[#B8FF29] text-[#080910] shadow-[0_0_16px_rgba(184,255,41,0.25)] hover:bg-[#c8ff57]'
                                    : 'border border-white/15 bg-white/[0.04] text-slate-300 hover:border-[#B8FF29]/50 hover:text-[#B8FF29]'
                                }`}
                              >
                                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                                {isIssued ? 'Прийняти повернення' : 'Повернення'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {returnTarget &&
        createPortal(
          <div
            onClick={closeReturnModal}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#05060B]/80 p-4 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#111322] p-6 shadow-[0_24px_90px_rgba(0,0,0,0.85)] sm:p-7"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8FF29] via-cyan-400 to-violet-500" />

              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#B8FF29]">
                    // Закриття оренди #{returnTarget.id.slice(-6)}
                  </p>
                  <h3 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white">
                    Прийняти повернення
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    {returnTarget.equipment_name} —{' '}
                    {returnTarget.user_full_name || returnTarget.user_email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeReturnModal}
                  aria-label="Закрити"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-white/5 text-slate-300 transition hover:border-white/40 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmReturn} className="mt-6 space-y-5">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                    Фактична дата повернення
                  </label>
                  <input
                    type="date"
                    required
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white transition scheme-dark focus:border-[#B8FF29] focus:outline-none"
                  />
                </div>

                <div>
                  <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                    Стан девайса після огляду <span className="text-rose-400">*</span>
                  </span>

                  <div className="grid grid-cols-1 gap-3">
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3.5 transition ${
                        returnCondition === 'AVAILABLE'
                          ? 'border-[#B8FF29] bg-[#B8FF29]/10'
                          : 'border-white/15 bg-[#090B14] hover:border-white/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="equipmentStatus"
                        value="AVAILABLE"
                        checked={returnCondition === 'AVAILABLE'}
                        onChange={(e) => setReturnCondition(e.target.value)}
                        className="mt-1 accent-[#B8FF29]"
                      />
                      <div>
                        <div className="flex items-center gap-2 font-bold text-white">
                          <CheckCircle2 className="h-4 w-4 text-[#B8FF29]" />
                          Вільно (AVAILABLE)
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Техніка справна і одразу доступна для нових бронювань
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3.5 transition ${
                        returnCondition === 'MAINTENANCE'
                          ? 'border-amber-400 bg-amber-400/10'
                          : 'border-white/15 bg-[#090B14] hover:border-white/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="equipmentStatus"
                        value="MAINTENANCE"
                        checked={returnCondition === 'MAINTENANCE'}
                        onChange={(e) => setReturnCondition(e.target.value)}
                        className="mt-1 accent-amber-400"
                      />
                      <div>
                        <div className="flex items-center gap-2 font-bold text-white">
                          <Wrench className="h-4 w-4 text-amber-300" />
                          На обслуговуванні (MAINTENANCE)
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Потрібна чистка, діагностика або ремонт — бронювання заблоковане
                        </p>
                      </div>
                    </label>
                  </div>

                  {!returnCondition && (
                    <p className="mt-2 text-xs text-amber-300">
                      Обов&apos;язково оберіть стан техніки, щоб підтвердити повернення.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={closeReturnModal}
                    disabled={completing}
                    className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-slate-300 transition hover:border-white/40 hover:text-white disabled:opacity-50"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={!returnCondition || completing}
                    className="flex cursor-pointer items-center gap-2 rounded-sm bg-[#B8FF29] px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] transition hover:bg-[#c8ff57] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    {completing ? 'Збереження...' : 'Підтвердити повернення'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default ManagerPage;
