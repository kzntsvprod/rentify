import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Package,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getTodayIso } from '../utils/datePrice';

const STATUS_META = {
  ACTIVE: {
    label: 'Активне',
    badgeClass: 'border-[#B8FF29]/40 bg-[#B8FF29]/12 text-[#B8FF29]',
  },
  COMPLETED: {
    label: 'Завершено',
    badgeClass: 'border-cyan-400/40 bg-cyan-400/12 text-cyan-300',
  },
  CANCELLED: {
    label: 'Скасовано',
    badgeClass: 'border-rose-500/40 bg-rose-500/12 text-rose-300',
  },
};

function countInclusiveDays(startIso, endIso) {
  if (!startIso || !endIso) return 0;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.max(
    1,
    Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / msPerDay) + 1,
  );
}

const MyBookingsPage = () => {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const todayIso = getTodayIso();

  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState({
    bookings: [],
    error: '',
    loadedTick: -1,
  });

  const [confirmingId, setConfirmingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const loadBookings = async () => {
      try {
        const data = await apiRequest('/bookings/my');
        if (!cancelled) {
          setFetchState({
            bookings: Array.isArray(data) ? data : [],
            error: '',
            loadedTick: reloadTick,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setFetchState({
            bookings: [],
            error: err.message || 'Не вдалося завантажити ваші бронювання',
            loadedTick: reloadTick,
          });
        }
      }
    };

    void loadBookings();

    return () => {
      cancelled = true;
    };
  }, [user, reloadTick]);

  const { activeBookings, historyBookings, activeTotalSum } = useMemo(() => {
    const active = [];
    const history = [];
    let sum = 0;

    for (const item of fetchState.bookings) {
      if (item.status === 'ACTIVE') {
        active.push(item);
        sum += Number(item.total_price || 0);
      } else {
        history.push(item);
      }
    }

    return {
      activeBookings: active,
      historyBookings: history,
      activeTotalSum: Math.round(sum * 100) / 100,
    };
  }, [fetchState.bookings]);

  if (authLoading) {
    return (
      <div className="space-y-4 py-10">
        <div className="h-32 animate-pulse rounded-2xl border border-white/10 bg-[#121426]" />
        <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#121426]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const loading = fetchState.loadedTick !== reloadTick;
  const visibleBookings = activeTab === 'ACTIVE' ? activeBookings : historyBookings;

  const handleConfirmCancel = async (booking) => {
    setCancellingId(booking.id);
    try {
      const updated = await apiRequest(`/bookings/${booking.id}/cancel`, {
        method: 'PATCH',
      });

      setFetchState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((item) =>
          item.id === booking.id ? updated || { ...item, status: 'CANCELLED' } : item,
        ),
      }));
      setConfirmingId(null);
      toast.success(
        `Бронювання «${booking.equipment_name || 'девайс'}» (${booking.start_date} — ${booking.end_date}) скасовано.`,
        'Бронювання скасовано',
      );
    } catch (err) {
      toast.error(err.message || 'Не вдалося скасувати бронювання', 'Помилка скасування');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101222]/85 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:p-9">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-500/20 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-violet-600/20 blur-[90px]" />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#B8FF29]">
              // Особистий кабінет
            </p>
            <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
              МОЇ БРОНЮВАННЯ
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Керуйте активними замовленнями, перевіряйте дати видачі та переглядайте історію оренд.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setReloadTick((prev) => prev + 1)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-white/15 bg-white/3 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Оновити
            </button>

            <Link
              to="/#equipment-grid"
              className="inline-flex items-center gap-2 rounded-sm bg-[#B8FF29] px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#080910] transition hover:bg-[#c8ff57]"
            >
              До каталогу
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="relative z-10 mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-sm border border-white/10 bg-[#090B14] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Активні замовлення
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#B8FF29]">
              {activeBookings.length}
            </p>
          </div>

          <div className="rounded-sm border border-white/10 bg-[#090B14] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Усього в історії
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-white">
              {historyBookings.length}
            </p>
          </div>

          <div className="rounded-sm border border-white/10 bg-[#090B14] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Сума активних оренд
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-cyan-300">
              {activeTotalSum} ₴
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('ACTIVE')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] transition ${
            activeTab === 'ACTIVE'
              ? 'border-[#B8FF29] bg-[#B8FF29] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.3)]'
              : 'border-white/10 bg-white/3 text-slate-300 hover:border-white/30 hover:text-white'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Активні ({activeBookings.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('HISTORY')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] transition ${
            activeTab === 'HISTORY'
              ? 'border-cyan-300 bg-cyan-300 text-[#080910] shadow-[0_0_20px_rgba(34,211,238,0.3)]'
              : 'border-white/10 bg-white/3 text-slate-300 hover:border-white/30 hover:text-white'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Історія ({historyBookings.length})
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-xl border border-white/10 bg-[#121426]"
            />
          ))}
        </div>
      ) : fetchState.error ? (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-200">
          {fetchState.error}
        </div>
      ) : visibleBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#101222]/60 p-14 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-4 font-display text-2xl font-bold uppercase tracking-wide text-white">
            {activeTab === 'ACTIVE'
              ? 'У вас поки немає активних бронювань'
              : 'Історія бронювань порожня'}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {activeTab === 'ACTIVE'
              ? 'Оберіть консоль, VR-шолом або дрон у каталозі та зафіксуйте зручні дати.'
              : 'Завершені та скасовані оренди з’являтимуться тут.'}
          </p>
          {activeTab === 'ACTIVE' && (
            <Link
              to="/#equipment-grid"
              className="mt-6 inline-flex items-center gap-2 rounded-sm bg-[#B8FF29] px-6 py-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] transition hover:bg-[#c8ff57]"
            >
              Перейти до каталогу
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleBookings.map((booking) => {
            const meta = STATUS_META[booking.status] || STATUS_META.ACTIVE;
            const days = countInclusiveDays(booking.start_date, booking.end_date);
            const canCancel = booking.status === 'ACTIVE' && booking.start_date > todayIso;
            const isStarted = booking.status === 'ACTIVE' && booking.start_date <= todayIso;
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#111322]/90 p-5 transition hover:border-white/25 lg:flex-row lg:items-center sm:p-6"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`rounded-sm border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="rounded-sm border border-white/10 bg-white/3 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      #{String(booking.id).slice(-6)}
                    </span>
                  </div>

                  <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                    {booking.equipment_name || 'Обладнання Rentify'}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-cyan-300" />
                      {booking.start_date} — {booking.end_date} ({days} дн.)
                    </span>

                    {booking.actual_return_date && (
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#B8FF29]" />
                        Повернуто: {booking.actual_return_date}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-start gap-4 border-t border-white/10 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
                  <div className="lg:text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      Вартість оренди
                    </p>
                    <p className="font-display text-3xl font-extrabold text-white">
                      {booking.total_price} ₴
                    </p>
                  </div>

                  {canCancel && !isConfirming && (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(booking.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-rose-500/45 bg-rose-500/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-rose-300 transition hover:bg-rose-500 hover:text-white"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Скасувати бронювання
                    </button>
                  )}

                  {canCancel && isConfirming && (
                    <div className="flex flex-wrap items-center gap-2 rounded-sm border border-rose-500/40 bg-rose-500/10 p-2">
                      <span className="px-1.5 text-[11px] font-semibold text-rose-200">
                        Точно скасувати?
                      </span>
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => handleConfirmCancel(booking)}
                        className={`rounded-sm px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition ${
                          isCancelling
                            ? 'cursor-not-allowed bg-rose-500/40 text-rose-100'
                            : 'cursor-pointer bg-rose-500 text-white hover:bg-rose-400'
                        }`}
                      >
                        {isCancelling ? 'Скасовуємо...' : 'Так, скасувати'}
                      </button>
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => setConfirmingId(null)}
                        className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300 transition hover:text-white"
                      >
                        Ні
                      </button>
                    </div>
                  )}

                  {isStarted && (
                    <span className="rounded-sm border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
                      Оренда вже стартувала — скасування через менеджера
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyBookingsPage;
