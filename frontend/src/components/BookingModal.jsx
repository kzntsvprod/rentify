import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, ShieldAlert, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { calculateRentalSummary, getTodayIso } from '../utils/datePrice';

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

  const [activeEquipment, setActiveEquipment] = useState(equipment);
  const [startDate, setStartDate] = useState(initialStartDate || today);
  const [endDate, setEndDate] = useState(initialEndDate || initialStartDate || today);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const [hasConflict, setHasConflict] = useState(false);
  const [alternatives, setAlternatives] = useState([]);
  const [loadingAlternatives, setLoadingAlternatives] = useState(false);
  const [alternativesError, setAlternativesError] = useState('');

  useEffect(() => {
    setActiveEquipment(equipment);
    setApiError('');
    setHasConflict(false);
    setAlternatives([]);
    setAlternativesError('');
  }, [equipment]);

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

  const loadAlternativesForConflict = async (equipmentId, fromDate, toDate) => {
    setLoadingAlternatives(true);
    setAlternativesError('');
    try {
      const params = new URLSearchParams({
        start_date: fromDate,
        end_date: toDate,
        limit: '3',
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

  const {
    days,
    totalPrice,
    error: validationError,
  } = calculateRentalSummary(activeEquipment.daily_price, startDate, endDate);

  const isSubmitDisabled = submitting || Boolean(validationError) || days <= 0;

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
          hasConflict ? 'max-w-3xl' : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[#B8FF29]/15 blur-[60px]" />

        <div className="relative flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B8FF29]">
              Оформлення оренди
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              {activeEquipment.name}
            </h2>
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-cyan-300" />
                  Початок
                </span>
                <input
                  type="date"
                  required
                  min={today}
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (endDate && nextStart > endDate) {
                      setEndDate(nextStart);
                    }
                    clearConflictState();
                  }}
                  className="rounded-sm border border-white/15 bg-[#090B14] px-3 py-2.5 text-sm text-white outline-none transition scheme-dark focus:border-[#B8FF29]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-fuchsia-400" />
                  Завершення
                </span>
                <input
                  type="date"
                  required
                  min={startDate || today}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    clearConflictState();
                  }}
                  className="rounded-sm border border-white/15 bg-[#090B14] px-3 py-2.5 text-sm text-white outline-none transition scheme-dark focus:border-[#B8FF29]"
                />
              </label>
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

            {(validationError || apiError) && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{validationError || apiError}</span>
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
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5 text-[#B8FF29]" />
                  Вільні альтернативи
                </p>
                <span className="font-mono text-[10px] text-slate-400">
                  {startDate} — {endDate}
                </span>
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
                            <span className="truncate text-xs font-bold text-white">
                              {alt.name}
                            </span>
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
                          <ArrowRight className="h-3 w-3" />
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
