import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Package,
  RotateCcw,
  Search,
  X,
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

const ACTIVE_SORT_OPTIONS = [
  { value: 'start_asc', label: 'Дата старту: найближчі' },
  { value: 'start_desc', label: 'Дата старту: пізніші' },
  { value: 'created_desc', label: 'Оформлення: новіші' },
  { value: 'price_desc', label: 'Сума: від більшої' },
  { value: 'price_asc', label: 'Сума: від меншої' },
];

const HISTORY_SORT_OPTIONS = [
  { value: 'created_desc', label: 'Оформлення: новіші' },
  { value: 'created_asc', label: 'Оформлення: старіші' },
  { value: 'start_desc', label: 'Період: спочатку останні' },
  { value: 'start_asc', label: 'Період: спочатку ранні' },
  { value: 'price_desc', label: 'Сума: від більшої' },
  { value: 'price_asc', label: 'Сума: від меншої' },
  { value: 'status', label: 'За статусом' },
];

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

function matchesBookingSearch(booking, rawQuery) {
  const cleanQ = String(rawQuery || '')
    .trim()
    .toLowerCase()
    .replace(/^#/, '');
  if (!cleanQ) return true;

  const bookingId = String(booking.id || '').toLowerCase();
  const equipmentId = String(booking.equipment_id || '').toLowerCase();
  const equipmentName = String(booking.equipment_name || '').toLowerCase();

  return (
    bookingId.includes(cleanQ) || equipmentId.includes(cleanQ) || equipmentName.includes(cleanQ)
  );
}

const MyBookingsPage = () => {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const todayIso = getTodayIso();

  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [reloadTick, setReloadTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const [activeSortBy, setActiveSortBy] = useState('start_asc');
  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');
  const [historyStatus, setHistoryStatus] = useState('');
  const [historySortBy, setHistorySortBy] = useState('created_desc');

  const [summaryBookings, setSummaryBookings] = useState([]);
  const [listState, setListState] = useState({
    items: [],
    loading: true,
    error: '',
  });

  const [confirmingId, setConfirmingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const historyDateInvalid = Boolean(
    historyDateFrom && historyDateTo && historyDateTo < historyDateFrom,
  );

  useEffect(() => {
    if (!confirmingId) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !cancellingId) {
        setConfirmingId(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [confirmingId, cancellingId]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiRequest('/bookings/my')
      .then((data) => {
        if (active) setSummaryBookings(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, reloadTick]);

  useEffect(() => {
    if (!user) return;
    if (activeTab === 'HISTORY' && historyDateInvalid) return;

    let cancelled = false;
    setConfirmingId(null);
    setListState((prev) => ({ ...prev, loading: true, error: '' }));

    const params = new URLSearchParams();
    if (activeTab === 'ACTIVE') {
      params.set('status', 'ACTIVE');
      params.set('sort_by', activeSortBy);
    } else {
      if (historyDateFrom) params.set('date_from', historyDateFrom);
      if (historyDateTo) params.set('date_to', historyDateTo);
      if (historyStatus) params.set('status', historyStatus);
      params.set('sort_by', historySortBy);
    }

    apiRequest(`/bookings/my?${params.toString()}`)
      .then((data) => {
        if (cancelled) return;
        const rows = Array.isArray(data) ? data : [];
        const filtered = activeTab === 'HISTORY' ? rows.filter((b) => b.status !== 'ACTIVE') : rows;
        setListState({ items: filtered, loading: false, error: '' });
      })
      .catch((err) => {
        if (cancelled) return;
        setListState({
          items: [],
          loading: false,
          error: err.message || 'Не вдалося завантажити ваші бронювання',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    user,
    activeTab,
    activeSortBy,
    historyDateFrom,
    historyDateTo,
    historyStatus,
    historySortBy,
    historyDateInvalid,
    reloadTick,
  ]);

  const { activeCount, historyCount, activeTotalSum } = useMemo(() => {
    let active = 0;
    let history = 0;
    let sum = 0;

    for (const item of summaryBookings) {
      if (item.status === 'ACTIVE') {
        active += 1;
        sum += Number(item.total_price || 0);
      } else {
        history += 1;
      }
    }

    return {
      activeCount: active,
      historyCount: history,
      activeTotalSum: Math.round(sum * 100) / 100,
    };
  }, [summaryBookings]);

  const trimmedSearch = searchQuery.trim();

  const visibleItems = useMemo(() => {
    if (!trimmedSearch) return listState.items;
    return listState.items.filter((booking) => matchesBookingSearch(booking, trimmedSearch));
  }, [listState.items, trimmedSearch]);

  const otherTabMatchCount = useMemo(() => {
    if (!trimmedSearch) return 0;
    return summaryBookings.filter((booking) => {
      const belongsToOtherTab =
        activeTab === 'ACTIVE' ? booking.status !== 'ACTIVE' : booking.status === 'ACTIVE';
      return belongsToOtherTab && matchesBookingSearch(booking, trimmedSearch);
    }).length;
  }, [summaryBookings, activeTab, trimmedSearch]);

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

  const hasHistoryFilters = Boolean(
    historyDateFrom || historyDateTo || historyStatus || historySortBy !== 'created_desc',
  );

  const handleResetHistoryFilters = () => {
    setHistoryDateFrom('');
    setHistoryDateTo('');
    setHistoryStatus('');
    setHistorySortBy('created_desc');
  };

  const handleConfirmCancel = async (booking) => {
    setCancellingId(booking.id);
    try {
      await apiRequest(`/bookings/${booking.id}/cancel`, {
        method: 'PATCH',
      });

      setConfirmingId(null);
      setReloadTick((prev) => prev + 1);
      toast.success(
        `Бронювання «${booking.equipment_name || 'девайс'}» (${booking.start_date} — ${booking.end_date}) скасовано.`,
        'Бронювання скасовано',
        booking.equipment_id
          ? {
              action: {
                label: 'Картка девайсу',
                to: `/equipment/${booking.equipment_id}`,
              },
            }
          : {},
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
              {activeCount}
            </p>
          </div>

          <div className="rounded-sm border border-white/10 bg-[#090B14] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Усього в історії
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-white">{historyCount}</p>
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

      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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
              Активні ({activeCount})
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
              Історія ({historyCount})
            </button>
          </div>

          {activeTab === 'ACTIVE' && (
            <label className="flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={activeSortBy}
                onChange={(e) => setActiveSortBy(e.target.value)}
                className="rounded-sm border border-white/15 bg-[#111322] px-3.5 py-2 text-xs font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
              >
                {ACTIVE_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук за ID замовлення (повним із .xlsx або #df1aa2) чи назвою девайсу..."
            className="w-full rounded-sm border border-white/15 bg-[#111322] py-3 pl-11 pr-10 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Очистити пошук"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {activeTab === 'HISTORY' && (
        <section className="rounded-2xl border border-white/10 bg-[#111322]/90 p-5 backdrop-blur-md">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                <Calendar className="h-3 w-3 text-cyan-300" />
                Період з
              </span>
              <input
                type="date"
                value={historyDateFrom}
                onChange={(e) => setHistoryDateFrom(e.target.value)}
                className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white [color-scheme:dark] focus:border-[#B8FF29] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                <Calendar className="h-3 w-3 text-cyan-300" />
                Період по
              </span>
              <input
                type="date"
                min={historyDateFrom || undefined}
                value={historyDateTo}
                onChange={(e) => setHistoryDateTo(e.target.value)}
                className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white [color-scheme:dark] focus:border-[#B8FF29] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Статус
              </span>
              <select
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value)}
                className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white focus:border-[#B8FF29] focus:outline-none"
              >
                <option value="">Усі (завершені та скасовані)</option>
                <option value="COMPLETED">Завершено</option>
                <option value="CANCELLED">Скасовано</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                <ArrowUpDown className="h-3 w-3" />
                Сортування
              </span>
              <select
                value={historySortBy}
                onChange={(e) => setHistorySortBy(e.target.value)}
                className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white focus:border-[#B8FF29] focus:outline-none"
              >
                {HISTORY_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                disabled={!hasHistoryFilters}
                onClick={handleResetHistoryFilters}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-200 transition hover:border-[#B8FF29]/60 hover:text-[#B8FF29] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Скинути
              </button>
            </div>
          </div>

          {historyDateInvalid && (
            <p className="mt-3 flex items-center gap-2 text-xs text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Дата «Період по» не може бути раніше дати «Період з».
            </p>
          )}
        </section>
      )}

      {listState.loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-xl border border-white/10 bg-[#121426]"
            />
          ))}
        </div>
      ) : listState.error ? (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-200">
          {listState.error}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#101222]/60 p-14 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-4 font-display text-2xl font-bold uppercase tracking-wide text-white">
            {trimmedSearch
              ? 'За вашим запитом бронювань не знайдено'
              : activeTab === 'ACTIVE'
                ? 'У вас поки немає активних бронювань'
                : hasHistoryFilters
                  ? 'За вибраними датами бронювань не знайдено'
                  : 'Історія бронювань порожня'}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {trimmedSearch
              ? otherTabMatchCount > 0
                ? `Знайдено збігів на вкладці «${activeTab === 'ACTIVE' ? 'Історія' : 'Активні'}»: ${otherTabMatchCount}.`
                : 'Перевірте ID замовлення, ID девайсу або спробуйте інший запит.'
              : activeTab === 'ACTIVE'
                ? 'Оберіть консоль, VR-шолом або дрон у каталозі та зафіксуйте зручні дати.'
                : hasHistoryFilters
                  ? 'Спробуйте змінити період дат або скинути фільтри.'
                  : 'Завершені та скасовані оренди з’являтимуться тут.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {trimmedSearch && otherTabMatchCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab(activeTab === 'ACTIVE' ? 'HISTORY' : 'ACTIVE')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-cyan-300 px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#080910] transition hover:bg-cyan-200"
              >
                Перейти до «{activeTab === 'ACTIVE' ? 'Історії' : 'Активних'}» ({otherTabMatchCount}
                )
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {trimmedSearch ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[#B8FF29]/50 bg-[#B8FF29]/10 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#B8FF29] transition hover:bg-[#B8FF29] hover:text-[#080910]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Очистити пошук
              </button>
            ) : activeTab === 'ACTIVE' ? (
              <Link
                to="/#equipment-grid"
                className="inline-flex items-center gap-2 rounded-sm bg-[#B8FF29] px-6 py-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] transition hover:bg-[#c8ff57]"
              >
                Перейти до каталогу
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              hasHistoryFilters && (
                <button
                  type="button"
                  onClick={handleResetHistoryFilters}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[#B8FF29]/50 bg-[#B8FF29]/10 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#B8FF29] transition hover:bg-[#B8FF29] hover:text-[#080910]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Скинути фільтри
                </button>
              )
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((booking) => {
            const meta = STATUS_META[booking.status] || STATUS_META.ACTIVE;
            const days = countInclusiveDays(booking.start_date, booking.end_date);
            const canCancel = booking.status === 'ACTIVE' && booking.start_date > todayIso;
            const isStarted = booking.status === 'ACTIVE' && booking.start_date <= todayIso;
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;
            const equipmentUrl = booking.equipment_id ? `/equipment/${booking.equipment_id}` : null;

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
                    <span
                      title={String(booking.id)}
                      className="rounded-sm border border-white/10 bg-white/3 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.14em] text-slate-400"
                    >
                      #{String(booking.id).slice(-6)}
                    </span>
                  </div>

                  {equipmentUrl ? (
                    <Link
                      to={equipmentUrl}
                      className="group inline-flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-wide text-white transition hover:text-[#B8FF29]"
                    >
                      {booking.equipment_name || 'Обладнання Rentify'}
                      <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:text-[#B8FF29]" />
                    </Link>
                  ) : (
                    <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                      {booking.equipment_name || 'Обладнання Rentify'}
                    </h2>
                  )}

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

                <div className="flex flex-col items-start gap-3 border-t border-white/10 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
                  <div className="lg:text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      Вартість оренди
                    </p>
                    <p className="font-display text-3xl font-extrabold text-white">
                      {booking.total_price} ₴
                    </p>
                  </div>

                  {(equipmentUrl || canCancel) && (
                    <div className="relative inline-flex items-center gap-2">
                      {equipmentUrl && (
                        <Link
                          to={equipmentUrl}
                          tabIndex={canCancel && isConfirming ? -1 : 0}
                          aria-hidden={canCancel && isConfirming}
                          className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-sm border border-cyan-400/35 bg-cyan-400/10 px-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-[#B8FF29]/60 hover:bg-[#B8FF29]/15 hover:text-[#B8FF29] ${
                            canCancel && isConfirming ? 'invisible pointer-events-none' : ''
                          }`}
                        >
                          До картки
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                        </Link>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          tabIndex={isConfirming ? -1 : 0}
                          aria-hidden={isConfirming}
                          disabled={Boolean(cancellingId) || isConfirming}
                          onClick={() => setConfirmingId(booking.id)}
                          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-sm border border-rose-500/45 bg-rose-500/10 px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-rose-300 transition hover:bg-rose-500 hover:text-white disabled:opacity-50 ${
                            isConfirming ? 'invisible pointer-events-none' : ''
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                          Скасувати
                        </button>
                      )}

                      {canCancel && isConfirming && (
                        <div className="absolute inset-y-0 left-0 z-10 flex min-w-full items-center justify-between gap-2 whitespace-nowrap rounded-sm border border-rose-500/50 bg-rose-500/15 px-3 shadow-[0_0_18px_rgba(244,63,94,0.18)] lg:left-auto lg:right-0">
                          <span className="text-[11px] font-bold text-rose-200">Скасувати?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isCancelling}
                              onClick={() => handleConfirmCancel(booking)}
                              className="cursor-pointer rounded-sm bg-rose-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isCancelling ? '...' : 'Так'}
                            </button>
                            <button
                              type="button"
                              disabled={isCancelling}
                              onClick={() => setConfirmingId(null)}
                              className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-white/35 hover:text-white disabled:opacity-50"
                            >
                              Ні
                            </button>
                          </div>
                        </div>
                      )}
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
