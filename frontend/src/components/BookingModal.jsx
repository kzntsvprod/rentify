import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Calendar, ChevronDown, ChevronUp, ShieldAlert, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AvailabilityCalendar, BookedRangesStrip } from './AvailabilityCalendar';
import {
  calculateRentalSummary,
  doesRangeOverlapBooked,
  findFirstAvailableDate,
  formatShortDate,
  getTodayIso,
} from '../utils/datePrice';

const CONFLICT_ALT_SORT_OPTIONS = [
  { value: 'match_desc', label: 'За збігом' },
  { value: 'price_asc', label: 'Дешевші' },
  { value: 'price_desc', label: 'Дорожчі' },
  { value: 'popular_desc', label: 'Популярні' },
];

const BookingModal = ({
  equipment,
  initialStartDate,
  initialEndDate,
  onClose,
  onSuccess,
  onSwitchEquipment,
}) => {
  const { user } = useAuth();
  const toast = useToast();
  const today = getTodayIso();

  const initialBooked = Array.isArray(equipment?.booked_ranges) ? equipment.booked_ranges : [];
  const defaultFreeDate = useMemo(
    () => findFirstAvailableDate(initialBooked, today),
    [equipment?.id],
  );

  const [activeEquipment, setActiveEquipment] = useState(equipment);
  const [bookedRanges, setBookedRanges] = useState(initialBooked);
  const [loadingBooked, setLoadingBooked] = useState(true);
  const [calendarOpen, setCalendarOpen] = useState(true);

  const [startDate, setStartDate] = useState(initialStartDate || defaultFreeDate);
  const [endDate, setEndDate] = useState(initialEndDate || initialStartDate || defaultFreeDate);
  const userTouchedDatesRef = useRef(Boolean(initialStartDate || initialEndDate));

  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const [hasConflict, setHasConflict] = useState(false);
  const [alternatives, setAlternatives] = useState([]);
  const [loadingAlternatives, setLoadingAlternatives] = useState(false);
  const [alternativesError, setAlternativesError] = useState('');

  const [altSortBy, setAltSortBy] = useState('match_desc');

  useEffect(() => {
    setActiveEquipment(equipment);
    setBookedRanges(Array.isArray(equipment?.booked_ranges) ? equipment.booked_ranges : []);
    setApiError('');
    setHasConflict(false);
    setAlternatives([]);
    setAlternativesError('');
  }, [equipment]);

  useEffect(() => {
    if (!activeEquipment?.id) return;

    let active = true;
    setLoadingBooked(true);

    apiRequest(`/equipment/${activeEquipment.id}/booked-dates`)
      .then((ranges) => {
        if (!active) return;
        const list = Array.isArray(ranges) ? ranges : [];
        setBookedRanges(list);

        if (!userTouchedDatesRef.current) {
          const nextFree = findFirstAvailableDate(list, today);
          setStartDate(nextFree);
          setEndDate(nextFree);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingBooked(false);
      });

    return () => {
      active = false;
    };
  }, [activeEquipment?.id, today]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEsc);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const clearConflictState = () => {
    setApiError('');
    setHasConflict(false);
    setAlternatives([]);
    setAlternativesError('');
  };

  const loadAlternativesForConflict = async (
    equipmentId,
    fromDate,
    toDate,
    sortVal = altSortBy,
  ) => {
    setLoadingAlternatives(true);
    setAlternativesError('');
    try {
      const params = new URLSearchParams({
        start_date: fromDate,
        end_date: toDate,
        limit: '3',
        sort_by: sortVal,
      });
      const data = await apiRequest(`/equipment/${equipmentId}/alternatives?${params.toString()}`);
      setAlternatives(Array.isArray(data) ? data : []);
    } catch (err) {
      setAlternativesError(err.message || 'Не вдалося підібрати альтернативи');
    } finally {
      setLoadingAlternatives(false);
    }
  };

  const handleSelectAlternative = (alt) => {
    setActiveEquipment(alt);
    clearConflictState();
    onSwitchEquipment?.(alt);
  };

  const handleCalendarChange = (nextStart, nextEnd) => {
    userTouchedDatesRef.current = true;
    setStartDate(nextStart);
    setEndDate(nextEnd);
    clearConflictState();
  };

  const hasLocalBookedConflict = useMemo(
    () => doesRangeOverlapBooked(startDate, endDate, bookedRanges),
    [startDate, endDate, bookedRanges],
  );

  const nearestFreeDate = useMemo(
    () => findFirstAvailableDate(bookedRanges, today),
    [bookedRanges, today],
  );

  const {
    days,
    totalPrice,
    error: validationError,
  } = calculateRentalSummary(activeEquipment.daily_price, startDate, endDate);

  const displayError =
    validationError ||
    (hasLocalBookedConflict
      ? 'Обраний період перетинається із зайнятими датами. Оберіть вільні дні в календарі або перегляньте аналоги.'
      : '') ||
    apiError;

  const isSubmitDisabled =
    submitting || Boolean(validationError) || hasLocalBookedConflict || days <= 0;

  const handleShowAlternativesForBusySelection = () => {
    if (!startDate || !endDate) return;
    setHasConflict(true);
    loadAlternativesForConflict(activeEquipment.id, startDate, endDate);
  };

  const handleJumpToNearestFree = () => {
    userTouchedDatesRef.current = true;
    setStartDate(nearestFreeDate);
    setEndDate(nearestFreeDate);
    clearConflictState();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || isSubmitDisabled) return;

    setSubmitting(true);
    clearConflictState();

    try {
      const createdBooking = await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          equipmentId: activeEquipment.id,
          startDate,
          endDate,
        }),
      });

      const finalPrice = createdBooking?.total_price ?? totalPrice;
      toast.success(
        `«${activeEquipment.name}» заброньовано на ${startDate} — ${endDate} (${finalPrice} ₴).`,
        'Бронювання оформлено',
        {
          action: {
            label: 'Картка девайсу',
            to: `/equipment/${activeEquipment.id}`,
          },
        },
      );
      onSuccess(createdBooking);
    } catch (err) {
      if (err.status === 409) {
        const conflictMsg =
          err.message ||
          'Обраний девайс уже заброньований на ці дати. Оберіть інший період або вільний аналог.';
        setApiError(conflictMsg);
        setHasConflict(true);
        loadAlternativesForConflict(activeEquipment.id, startDate, endDate);
        apiRequest(`/equipment/${activeEquipment.id}/booked-dates`)
          .then((ranges) => setBookedRanges(Array.isArray(ranges) ? ranges : []))
          .catch(() => {});
      } else {
        const fallbackMsg =
          err.message || 'Не вдалося забронювати девайс на ці дати. Спробуйте інший період.';
        setApiError(fallbackMsg);
        toast.error(fallbackMsg, 'Помилка бронювання');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#06070D]/85 p-4 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <div
        className={`relative my-auto w-full overflow-hidden rounded-2xl border border-white/15 bg-[#101222] p-6 text-white shadow-[0_24px_90px_rgba(0,0,0,0.85)] transition-[max-width] duration-300 ${
          hasConflict ? 'max-w-3xl' : 'max-w-lg'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[#B8FF29]/15 blur-[60px]" />

        <div className="relative flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B8FF29]">
              Оформлення оренди
            </p>
            <Link
              to={`/equipment/${activeEquipment.id}`}
              onClick={onClose}
              className="mt-1 inline-flex items-center gap-1.5 font-display text-2xl font-extrabold uppercase tracking-wide text-white transition hover:text-[#B8FF29]"
            >
              {activeEquipment.name}
            </Link>
            <p className="mt-0.5 text-xs text-slate-400">
              {activeEquipment.category_name || 'Обладнання Rentify'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded-sm border border-white/10 bg-white/3 p-2 text-slate-400 transition hover:border-white/30 hover:text-white"
            aria-label="Закрити"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`relative mt-5 ${hasConflict ? 'grid grid-cols-1 gap-6 md:grid-cols-12' : ''}`}
        >
          <form
            onSubmit={handleSubmit}
            className={`space-y-4 ${hasConflict ? 'md:col-span-6' : ''}`}
          >
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCalendarOpen((prev) => !prev)}
                  className="flex cursor-pointer flex-col items-start gap-1 rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-left transition hover:border-[#B8FF29]/60"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    <Calendar className="h-3 w-3 text-cyan-300" />
                    Початок
                  </span>
                  <span className="text-sm font-semibold text-white tabular-nums">
                    {startDate ? formatShortDate(startDate, true) : '—'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setCalendarOpen((prev) => !prev)}
                  className="flex cursor-pointer flex-col items-start gap-1 rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-left transition hover:border-[#B8FF29]/60"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    <Calendar className="h-3 w-3 text-fuchsia-400" />
                    Завершення
                  </span>
                  <span className="text-sm font-semibold text-white tabular-nums">
                    {endDate ? formatShortDate(endDate, true) : '—'}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <BookedRangesStrip
                  ranges={bookedRanges}
                  maxVisible={3}
                  emptyText="Вільний на найближчі дати"
                />

                <button
                  type="button"
                  onClick={() => setCalendarOpen((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 transition hover:text-[#B8FF29]"
                >
                  {calendarOpen ? (
                    <>
                      Сховати
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Календар
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>

              {calendarOpen && (
                <AvailabilityCalendar
                  startDate={startDate}
                  endDate={endDate}
                  bookedRanges={bookedRanges}
                  minDate={today}
                  loading={loadingBooked}
                  onChange={handleCalendarChange}
                />
              )}
            </div>

            <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#090B14] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="uppercase tracking-wider">Тариф за добу</span>
                <span className="font-semibold text-slate-200">
                  {activeEquipment.daily_price} ₴
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="uppercase tracking-wider">Тривалість (включно)</span>
                <span className="font-semibold text-slate-200">{days} дн.</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-white/10 pt-3">
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-slate-300">
                  Підсумкова сума
                </span>
                <span className="font-display text-3xl font-extrabold text-[#B8FF29]">
                  {totalPrice} ₴
                </span>
              </div>
            </div>

            {displayError && (
              <div className="space-y-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-200">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{displayError}</span>
                </div>

                {hasLocalBookedConflict && (
                  <div className="flex flex-wrap gap-2 pl-6">
                    <button
                      type="button"
                      onClick={handleJumpToNearestFree}
                      className="cursor-pointer rounded-sm border border-[#B8FF29]/50 bg-[#B8FF29]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#B8FF29] transition hover:bg-[#B8FF29] hover:text-[#080910]"
                    >
                      Найближча вільна ({formatShortDate(nearestFreeDate)})
                    </button>

                    {!hasConflict && (
                      <button
                        type="button"
                        onClick={handleShowAlternativesForBusySelection}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-cyan-400/50 bg-cyan-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-cyan-200 transition hover:bg-cyan-400/25"
                      >
                        <Sparkles className="h-3 w-3" />
                        Вільні аналоги
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {!user ? (
              <div className="space-y-3 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-4 text-center">
                <p className="text-xs text-slate-200">
                  Щоб зафіксувати бронювання, увійдіть у свій акаунт Rentify.
                </p>
                <Link
                  to="/login"
                  className="inline-block w-full rounded-sm bg-[#B8FF29] px-5 py-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] transition hover:bg-[#c8ff57]"
                >
                  Увійти в акаунт
                </Link>
              </div>
            ) : (
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 cursor-pointer rounded-sm border border-white/15 bg-white/3 py-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-300 transition hover:border-white/30 hover:text-white"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={isSubmitDisabled}
                  className={`flex-1 rounded-sm py-3 text-xs font-extrabold uppercase tracking-[0.18em] transition ${
                    isSubmitDisabled
                      ? 'cursor-not-allowed bg-[#B8FF29]/45 text-[#080910]/70'
                      : 'cursor-pointer bg-[#B8FF29] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] hover:bg-[#c8ff57]'
                  }`}
                >
                  {submitting ? 'Бронюємо...' : 'Підтвердити'}
                </button>
              </div>
            )}
          </form>

          {hasConflict && (
            <div className="flex flex-col rounded-xl border border-cyan-400/25 bg-[#090B14] p-4 md:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5 text-[#B8FF29]" />
                  Вільні альтернативи
                </p>
                <select
                  value={altSortBy}
                  onChange={(e) => {
                    const nextSort = e.target.value;
                    setAltSortBy(nextSort);
                    loadAlternativesForConflict(activeEquipment.id, startDate, endDate, nextSort);
                  }}
                  className="rounded-sm border border-white/15 bg-[#111322] px-2 py-1 text-[11px] text-white focus:border-[#B8FF29] focus:outline-none"
                >
                  {CONFLICT_ALT_SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 flex-1">
                {loadingAlternatives ? (
                  <div className="flex h-full min-h-[160px] items-center justify-center text-xs uppercase tracking-[0.16em] text-slate-400">
                    Підбираємо заміни...
                  </div>
                ) : alternativesError ? (
                  <p className="text-xs text-rose-300">{alternativesError}</p>
                ) : alternatives.length === 0 ? (
                  <div className="flex h-full min-h-[160px] items-center justify-center text-center text-xs text-slate-400">
                    На обраний період вільних аналогів не знайдено. Спробуйте інші дати.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {alternatives.map((alt) => (
                      <div
                        key={alt.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111322] p-3 transition hover:border-[#B8FF29]/45"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="shrink-0 rounded-sm bg-[#B8FF29]/15 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#B8FF29]">
                              {alt.match_score}%
                            </span>
                            <Link
                              to={`/equipment/${alt.id}?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`}
                              onClick={onClose}
                              className="truncate text-xs font-bold text-white transition hover:text-[#B8FF29]"
                            >
                              {alt.name}
                            </Link>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                            <span className="font-semibold text-cyan-300">
                              {alt.daily_price} ₴/доба
                            </span>
                            {alt.reasons?.[0] && (
                              <span className="truncate">· {alt.reasons[0]}</span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectAlternative(alt)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-[#B8FF29]/50 bg-[#B8FF29]/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#B8FF29] transition hover:bg-[#B8FF29] hover:text-[#080910]"
                        >
                          Обрати
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default BookingModal;
