import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  History,
  Lock,
  PackageCheck,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatShortDate, getTodayIso } from '../utils/datePrice';

const ACTIVE_SORT_OPTIONS = [
  { value: 'created_desc', label: 'Спочатку нові' },
  { value: 'start_asc', label: 'Початок: найближчі' },
  { value: 'start_desc', label: 'Початок: найпізніші' },
  { value: 'price_desc', label: 'Сума: спочатку більші' },
  { value: 'price_asc', label: 'Сума: спочатку менші' },
];

const ALL_SORT_OPTIONS = [...ACTIVE_SORT_OPTIONS, { value: 'status', label: 'За статусом' }];

const compareIso = (a, b) => String(a || '').localeCompare(String(b || ''));

const ISSUE_FILTERS = [
  { value: 'ALL', label: 'Усі активні' },
  { value: 'WAITING', label: 'Очікують видачі' },
  { value: 'ISSUED', label: 'На руках' },
];

const HISTORY_STATUS_FILTERS = [
  { value: '', label: 'Усі' },
  { value: 'ACTIVE', label: 'Активні' },
  { value: 'COMPLETED', label: 'Завершені' },
  { value: 'CANCELLED', label: 'Скасовані' },
];

const STATUS_ORDER = { ACTIVE: 0, COMPLETED: 1, CANCELLED: 2 };

const formatDateRange = (startIso, endIso) => {
  if (!startIso || !endIso) return `${startIso || ''} — ${endIso || ''}`;
  const [sy, sm, sd] = String(startIso).split('-');
  const [ey, em, ed] = String(endIso).split('-');
  if (!sd || !ed) return `${startIso} — ${endIso}`;
  return sy === ey ? `${sd}.${sm} — ${ed}.${em}.${ey}` : `${sd}.${sm}.${sy} — ${ed}.${em}.${ey}`;
};

const formatSingleDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  if (!y || !m || !d) return String(iso);
  return `${d}.${m}.${y}`;
};

const formatPrice = (value) => {
  const num = Number(value);
  return Number.isNaN(num) ? value : num.toLocaleString('uk-UA');
};

const copyToClipboard = async (text) => {
  const value = String(text ?? '');
  if (!value) return false;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {}

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

const isBookingActive = (booking) => !booking.status || booking.status === 'ACTIVE';

const ManagerPage = () => {
  const { user } = useAuth();
  const currentUserId = user?.id || user?._id;

  const [scope, setScope] = useState('ACTIVE');
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_desc');
  const [issueFilter, setIssueFilter] = useState('ALL');
  const [historyStatusFilter, setHistoryStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [confirmIssueId, setConfirmIssueId] = useState(null);
  const [issuingId, setIssuingId] = useState(null);

  const [copiedKey, setCopiedKey] = useState(null);
  const copyTimerRef = useRef(null);
  const requestIdRef = useRef(0);
  const prevSearchRef = useRef(search);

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

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyId = async (value, key) => {
    const ok = await copyToClipboard(value);
    if (!ok) {
      setErrorMsg('Не вдалося скопіювати ID у буфер обміну.');
      return;
    }

    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1600);
  };

  const loadBookings = useCallback(
    async (query = '', sortVal = 'created_desc', currentScope = 'ACTIVE') => {
      const reqId = ++requestIdRef.current;
      setLoading(true);
      setErrorMsg('');
      setConfirmIssueId(null);

      try {
        const params = new URLSearchParams();
        const trimmed = query.trim();
        if (trimmed) params.set('search', trimmed);
        if (sortVal) params.set('sort_by', sortVal);

        const basePath = currentScope === 'ALL' ? '/bookings/all' : '/bookings/active';
        const qs = params.toString();
        const data = await apiRequest(`${basePath}${qs ? `?${qs}` : ''}`);
        if (reqId !== requestIdRef.current) return;
        setBookings(Array.isArray(data) ? data : []);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setErrorMsg(err.message);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const searchChanged = prevSearchRef.current !== search;
    prevSearchRef.current = search;

    const timer = setTimeout(
      () => {
        loadBookings(search, sortBy, scope);
      },
      searchChanged ? 300 : 0,
    );

    return () => clearTimeout(timer);
  }, [search, sortBy, scope, loadBookings]);

  useEffect(() => {
    if (!confirmIssueId) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !issuingId) {
        setConfirmIssueId(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [confirmIssueId, issuingId]);

  useEffect(() => {
    if (!returnTarget) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !completing) {
        setReturnTarget(null);
        setReturnCondition('');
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

  const handleScopeChange = (nextScope) => {
    if (nextScope === scope) return;
    setScope(nextScope);
    setConfirmIssueId(null);
    if (nextScope === 'ACTIVE' && sortBy === 'status') {
      setSortBy('created_desc');
    }
  };

  const handleConfirmIssue = async (booking) => {
    if (isBookingSelfBlocked(booking) || booking.can_issue === false) return;

    setErrorMsg('');
    setSuccessMsg('');
    setIssuingId(booking.id);

    try {
      const updated = await apiRequest(`/bookings/${booking.id}/issue`, {
        method: 'PATCH',
      });
      setBookings((prev) => prev.map((item) => (item.id === booking.id ? updated : item)));
      setSuccessMsg(
        `Девайс "${booking.equipment_name || 'Обладнання'}" видано клієнту (#${String(booking.id || '').slice(-6)}).`,
      );
      setConfirmIssueId(null);
    } catch (err) {
      setErrorMsg(err.message);
      setConfirmIssueId(null);
    } finally {
      setIssuingId(null);
    }
  };

  const openReturnModal = (booking) => {
    if (isBookingSelfBlocked(booking)) return;

    setConfirmIssueId(null);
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
      const updated = await apiRequest(`/bookings/${returnTarget.id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({
          actualReturnDate: returnDate,
          equipmentStatus: returnCondition,
        }),
      });

      if (scope === 'ALL') {
        setBookings((prev) =>
          prev.map((item) =>
            item.id === returnTarget.id
              ? {
                  ...item,
                  ...(updated && typeof updated === 'object' ? updated : {}),
                  status: 'COMPLETED',
                  actual_return_date: updated?.actual_return_date || returnDate,
                }
              : item,
          ),
        );
      } else {
        setBookings((prev) => prev.filter((item) => item.id !== returnTarget.id));
      }

      const statusLabel =
        returnCondition === 'AVAILABLE' ? 'Вільно (AVAILABLE)' : 'На обслуговуванні (MAINTENANCE)';
      setSuccessMsg(
        `Оренду #${String(returnTarget.id || '').slice(-6)} закрито. Статус техніки: ${statusLabel}.`,
      );
      setReturnTarget(null);
      setReturnCondition('');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCompleting(false);
    }
  };

  const activeBookings = useMemo(() => bookings.filter(isBookingActive), [bookings]);
  const issuedCount = activeBookings.filter((b) => Boolean(b.issued_at)).length;
  const waitingCount = activeBookings.length - issuedCount;
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;

  const visibleBookings = useMemo(() => {
    const filtered =
      scope === 'ACTIVE'
        ? issueFilter === 'WAITING'
          ? bookings.filter((b) => !b.issued_at)
          : issueFilter === 'ISSUED'
            ? bookings.filter((b) => Boolean(b.issued_at))
            : [...bookings]
        : historyStatusFilter
          ? bookings.filter((b) => (b.status || 'ACTIVE') === historyStatusFilter)
          : [...bookings];

    if (sortBy === 'start_asc') {
      return [...filtered].sort(
        (a, b) => compareIso(a.start_date, b.start_date) || compareIso(a.end_date, b.end_date),
      );
    }
    if (sortBy === 'start_desc') {
      return [...filtered].sort(
        (a, b) => compareIso(b.start_date, a.start_date) || compareIso(a.end_date, b.end_date),
      );
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort(
        (a, b) =>
          Number(b.total_price || 0) - Number(a.total_price || 0) ||
          compareIso(a.start_date, b.start_date),
      );
    }
    if (sortBy === 'price_asc') {
      return [...filtered].sort(
        (a, b) =>
          Number(a.total_price || 0) - Number(b.total_price || 0) ||
          compareIso(a.start_date, b.start_date),
      );
    }
    if (sortBy === 'status') {
      return [...filtered].sort(
        (a, b) =>
          (STATUS_ORDER[a.status || 'ACTIVE'] ?? 9) - (STATUS_ORDER[b.status || 'ACTIVE'] ?? 9) ||
          compareIso(b.created_at, a.created_at),
      );
    }
    return [...filtered].sort((a, b) => compareIso(b.created_at, a.created_at));
  }, [bookings, scope, issueFilter, historyStatusFilter, sortBy]);

  const sortOptions = scope === 'ALL' ? ALL_SORT_OPTIONS : ACTIVE_SORT_OPTIONS;
  const hasFilters = Boolean(
    search ||
    sortBy !== 'created_desc' ||
    (scope === 'ACTIVE' ? issueFilter !== 'ALL' : historyStatusFilter),
  );

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101222]/85 p-6 backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-500/20 blur-[80px]" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
              Панель менеджера
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Пошук активних та архівних оренд за ID із .xlsx, видача девайсів і прийом повернень
            </p>
          </div>

          {scope === 'ACTIVE' ? (
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Активних</p>
                <p className="font-display text-2xl font-extrabold text-white">
                  {activeBookings.length}
                </p>
              </div>
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Очікують</p>
                <p className="font-display text-2xl font-extrabold text-amber-300">
                  {waitingCount}
                </p>
              </div>
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">На руках</p>
                <p className="font-display text-2xl font-extrabold text-cyan-300">{issuedCount}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Усього</p>
                <p className="font-display text-2xl font-extrabold text-white">{bookings.length}</p>
              </div>
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Активних</p>
                <p className="font-display text-2xl font-extrabold text-[#B8FF29]">
                  {activeBookings.length}
                </p>
              </div>
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Завершено</p>
                <p className="font-display text-2xl font-extrabold text-emerald-300">
                  {completedCount}
                </p>
              </div>
              <div className="rounded-sm border border-white/10 bg-[#0A0C16]/90 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Скасовано</p>
                <p className="font-display text-2xl font-extrabold text-rose-300">
                  {cancelledCount}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleScopeChange('ACTIVE')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] transition ${
              scope === 'ACTIVE'
                ? 'border-[#B8FF29] bg-[#B8FF29] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.28)]'
                : 'border-white/15 bg-[#111322]/90 text-slate-300 hover:border-white/35 hover:text-white'
            }`}
          >
            <PackageCheck className="h-4 w-4" />
            Активні
          </button>

          <button
            type="button"
            onClick={() => handleScopeChange('ALL')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] transition ${
              scope === 'ALL'
                ? 'border-cyan-300 bg-cyan-300 text-[#080910] shadow-[0_0_20px_rgba(34,211,238,0.28)]'
                : 'border-white/15 bg-[#111322]/90 text-slate-300 hover:border-white/35 hover:text-white'
            }`}
          >
            <History className="h-4 w-4" />
            Усі замовлення (з історією)
          </button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук за ID замовлення (повним із .xlsx або #df1aa2), ID/назвою девайсу, клієнтом чи email..."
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

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex flex-1 items-center gap-2 rounded-sm border border-white/15 bg-[#111322] px-3 py-2.5 sm:flex-none">
              <ArrowUpDown className="h-4 w-4 shrink-0 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Сортування замовлень"
                className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#111322]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => loadBookings(search, sortBy, scope)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-white/15 bg-[#111322] px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Оновити
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {scope === 'ACTIVE'
              ? ISSUE_FILTERS.map((tab) => {
                  const count =
                    tab.value === 'ALL'
                      ? activeBookings.length
                      : tab.value === 'WAITING'
                        ? waitingCount
                        : issuedCount;
                  const active = issueFilter === tab.value;

                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setIssueFilter(tab.value)}
                      className={`cursor-pointer rounded-sm border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                        active
                          ? 'border-[#B8FF29] bg-[#B8FF29]/15 text-[#B8FF29]'
                          : 'border-white/10 bg-[#111322]/80 text-slate-400 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })
              : HISTORY_STATUS_FILTERS.map((tab) => {
                  const count =
                    tab.value === ''
                      ? bookings.length
                      : tab.value === 'ACTIVE'
                        ? activeBookings.length
                        : tab.value === 'COMPLETED'
                          ? completedCount
                          : cancelledCount;
                  const active = historyStatusFilter === tab.value;

                  return (
                    <button
                      key={tab.value || 'ALL'}
                      type="button"
                      onClick={() => setHistoryStatusFilter(tab.value)}
                      className={`cursor-pointer rounded-sm border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                        active
                          ? 'border-cyan-300 bg-cyan-300/15 text-cyan-200'
                          : 'border-white/10 bg-[#111322]/80 text-slate-400 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSortBy('created_desc');
                setIssueFilter('ALL');
                setHistoryStatusFilter('');
              }}
              className="cursor-pointer text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 transition hover:text-[#B8FF29]"
            >
              Скинути фільтри
            </button>
          )}
        </div>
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
              {scope === 'ALL'
                ? 'Завантаження усіх замовлень...'
                : 'Завантаження активних оренд...'}
            </div>
          ) : visibleBookings.length === 0 ? (
            <div className="space-y-4 px-6 py-16 text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                {search.trim() ||
                (scope === 'ACTIVE' ? issueFilter !== 'ALL' : Boolean(historyStatusFilter))
                  ? scope === 'ACTIVE'
                    ? 'Серед активних оренд за цими умовами нічого не знайдено'
                    : 'За цими умовами замовлень не знайдено'
                  : scope === 'ACTIVE'
                    ? 'Наразі немає активних бронювань'
                    : 'Замовлень ще немає'}
              </p>

              {scope === 'ACTIVE' && search.trim() && (
                <button
                  type="button"
                  onClick={() => handleScopeChange('ALL')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-cyan-400/45 bg-cyan-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/20"
                >
                  <History className="h-3.5 w-3.5" />
                  Шукати серед усіх (з історією)
                </button>
              )}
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
                {visibleBookings.map((booking) => {
                  const rowStatus = booking.status || 'ACTIVE';
                  const isActive = rowStatus === 'ACTIVE';
                  const isCompleted = rowStatus === 'COMPLETED';
                  const isCancelled = rowStatus === 'CANCELLED';
                  const isIssued = isActive && Boolean(booking.issued_at);
                  const isOwnBooking = Boolean(
                    currentUserId && String(booking.user_id) === String(currentUserId),
                  );
                  const isSelfBlocked = user?.role === 'MANAGER' && isOwnBooking;
                  const isConfirmingIssue = confirmIssueId === booking.id;
                  const isIssuingCurrent = issuingId === booking.id;

                  const isIssueBlockedByServer = booking.can_issue === false;
                  const isTooEarly = booking.issue_block_reason === 'TOO_EARLY';
                  const isExpired = booking.issue_block_reason === 'EXPIRED';

                  const issueBlockTooltip = isTooEarly
                    ? `Видача можлива з дати початку оренди (${formatSingleDate(booking.start_date)})`
                    : isExpired
                      ? 'Термін дії цього бронювання вже минув'
                      : 'Видача наразі недоступна';

                  const bookingIdStr = String(booking.id || '');
                  const eqIdStr = String(booking.equipment_id || '');
                  const orderCopyKey = `order-${bookingIdStr}`;
                  const eqCopyKey = `eq-${bookingIdStr}`;
                  const isOrderCopied = copiedKey === orderCopyKey;
                  const isEqCopied = copiedKey === eqCopyKey;

                  return (
                    <tr key={bookingIdStr} className="transition hover:bg-white/[0.025]">
                      <td className="px-5 py-4 align-middle">
                        {eqIdStr ? (
                          <Link
                            to={`/equipment/${eqIdStr}`}
                            className="block font-semibold text-white transition hover:text-[#B8FF29]"
                          >
                            {booking.equipment_name || eqIdStr}
                          </Link>
                        ) : (
                          <div className="font-semibold text-white">
                            {booking.equipment_name || 'Обладнання'}
                          </div>
                        )}

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyId(bookingIdStr, orderCopyKey)}
                            title={`Скопіювати повний ID замовлення: ${bookingIdStr}`}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[11px] transition ${
                              isOrderCopied
                                ? 'border-[#B8FF29]/60 bg-[#B8FF29]/15 text-[#B8FF29]'
                                : 'border-white/10 bg-white/[0.03] text-[#B8FF29]/85 hover:border-[#B8FF29]/50 hover:text-[#B8FF29]'
                            }`}
                          >
                            <span>
                              {isOrderCopied ? 'Скопійовано' : `#${bookingIdStr.slice(-6)}`}
                            </span>
                            {isOrderCopied ? (
                              <Check className="h-3 w-3 shrink-0" />
                            ) : (
                              <Copy className="h-3 w-3 shrink-0 opacity-70" />
                            )}
                          </button>

                          {eqIdStr && (
                            <button
                              type="button"
                              onClick={() => handleCopyId(eqIdStr, eqCopyKey)}
                              title={`Скопіювати повний ID девайсу: ${eqIdStr}`}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] transition ${
                                isEqCopied
                                  ? 'border-cyan-300/60 bg-cyan-300/15 text-cyan-200'
                                  : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-cyan-400/40 hover:text-cyan-200'
                              }`}
                            >
                              <span>
                                {isEqCopied ? 'ID девайсу!' : `Девайс #${eqIdStr.slice(-4)}`}
                              </span>
                              {isEqCopied ? (
                                <Check className="h-2.5 w-2.5 shrink-0" />
                              ) : (
                                <Copy className="h-2.5 w-2.5 shrink-0 opacity-70" />
                              )}
                            </button>
                          )}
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
                        {booking.actual_return_date && (
                          <div className="mt-0.5 text-[11px] text-emerald-300/80">
                            Повернуто: {formatSingleDate(booking.actual_return_date)}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 align-middle whitespace-nowrap">
                        {isCompleted ? (
                          <span className="inline-flex w-28 items-center justify-center rounded-sm border border-emerald-400/35 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-200">
                            Завершено
                          </span>
                        ) : isCancelled ? (
                          <span className="inline-flex w-28 items-center justify-center rounded-sm border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-rose-300">
                            Скасовано
                          </span>
                        ) : isIssued ? (
                          <span className="inline-flex w-28 items-center justify-center rounded-sm border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-cyan-200">
                            На руках
                          </span>
                        ) : (
                          <span className="inline-flex w-28 items-center justify-center rounded-sm border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-200">
                            Очікує
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 align-middle whitespace-nowrap">
                        <div className="flex items-center justify-end">
                          {!isActive ? (
                            eqIdStr ? (
                              <Link
                                to={`/equipment/${eqIdStr}`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-white/15 bg-white/[0.03] px-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-cyan-400/45 hover:text-cyan-200"
                              >
                                До картки
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                              </Link>
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )
                          ) : isSelfBlocked ? (
                            <span
                              title="Власне замовлення має обробити інший менеджер або адміністратор"
                              className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-amber-400/30 bg-amber-400/10 px-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-200"
                            >
                              <Lock className="h-3.5 w-3.5 shrink-0" />
                              Власне замовлення
                            </span>
                          ) : isIssued ? (
                            <button
                              type="button"
                              onClick={() => openReturnModal(booking)}
                              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm bg-[#B8FF29] px-3.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#080910] shadow-[0_0_16px_rgba(184,255,41,0.25)] transition hover:bg-[#c8ff57]"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                              Прийняти повернення
                            </button>
                          ) : (
                            <div className="relative inline-flex items-center gap-2">
                              <button
                                type="button"
                                tabIndex={isConfirmingIssue ? -1 : 0}
                                aria-hidden={isConfirmingIssue}
                                disabled={
                                  isIssueBlockedByServer || Boolean(issuingId) || isConfirmingIssue
                                }
                                onClick={() => {
                                  if (isIssueBlockedByServer) return;
                                  setConfirmIssueId(booking.id);
                                }}
                                title={
                                  isIssueBlockedByServer
                                    ? issueBlockTooltip
                                    : 'Підтвердити видачу девайсу клієнту'
                                }
                                className={`inline-flex h-9 items-center gap-1.5 rounded-sm border px-3.5 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                                  isIssueBlockedByServer
                                    ? 'cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500'
                                    : 'cursor-pointer border-cyan-400/45 bg-cyan-400/15 text-cyan-200 hover:border-cyan-300 hover:bg-cyan-400/25 disabled:opacity-50'
                                } ${isConfirmingIssue ? 'invisible pointer-events-none' : ''}`}
                              >
                                {isIssueBlockedByServer ? (
                                  <>
                                    <Clock className="h-3.5 w-3.5 shrink-0" />
                                    {isTooEarly
                                      ? `З ${formatShortDate(booking.start_date)}`
                                      : isExpired
                                        ? 'Термін минув'
                                        : 'Недоступно'}
                                  </>
                                ) : (
                                  <>
                                    <PackageCheck className="h-3.5 w-3.5 shrink-0" />
                                    Видати
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                tabIndex={isConfirmingIssue ? -1 : 0}
                                aria-hidden={isConfirmingIssue}
                                disabled={isConfirmingIssue}
                                onClick={() => openReturnModal(booking)}
                                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-white/15 bg-white/[0.04] px-3.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-300 transition hover:border-[#B8FF29]/50 hover:text-[#B8FF29] ${
                                  isConfirmingIssue ? 'invisible pointer-events-none' : ''
                                }`}
                              >
                                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                                Повернення
                              </button>

                              {isConfirmingIssue && (
                                <div className="absolute inset-0 z-10 flex items-center justify-between gap-2 rounded-sm border border-cyan-400/50 bg-cyan-400/15 px-3 shadow-[0_0_18px_rgba(34,211,238,0.16)]">
                                  <span className="text-[11px] font-bold text-cyan-200">
                                    Видати?
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isIssuingCurrent}
                                      onClick={() => handleConfirmIssue(booking)}
                                      className="cursor-pointer rounded-sm bg-cyan-400 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#080910] transition hover:bg-cyan-300 disabled:opacity-50"
                                    >
                                      {isIssuingCurrent ? '...' : 'Так'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isIssuingCurrent}
                                      onClick={() => setConfirmIssueId(null)}
                                      className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-white/35 hover:text-white disabled:opacity-50"
                                    >
                                      Ні
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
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
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#05060B]/80 p-4 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#111322] p-6 shadow-[0_24px_90px_rgba(0,0,0,0.85)] sm:p-7"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#B8FF29] via-cyan-400 to-violet-500" />

              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white">
                    Прийняти повернення
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyId(returnTarget.id, `modal-${String(returnTarget.id || '')}`)
                      }
                      title={`Скопіювати повний ID замовлення: ${returnTarget.id}`}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-xs transition ${
                        copiedKey === `modal-${String(returnTarget.id || '')}`
                          ? 'border-[#B8FF29]/60 bg-[#B8FF29]/15 text-[#B8FF29]'
                          : 'border-white/15 bg-white/[0.04] text-[#B8FF29] hover:border-[#B8FF29]/50'
                      }`}
                    >
                      <span>
                        {copiedKey === `modal-${String(returnTarget.id || '')}`
                          ? 'Скопійовано'
                          : `#${String(returnTarget.id || '').slice(-6)}`}
                      </span>
                      {copiedKey === `modal-${String(returnTarget.id || '')}` ? (
                        <Check className="h-3 w-3 shrink-0" />
                      ) : (
                        <Copy className="h-3 w-3 shrink-0 opacity-75" />
                      )}
                    </button>
                    <span>
                      {returnTarget.equipment_name} —{' '}
                      {returnTarget.user_full_name || returnTarget.user_email}
                    </span>
                  </div>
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
                        <div className="flex items-center gap-2 font-bold text-white">Вільно</div>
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
                          На обслуговуванні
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
