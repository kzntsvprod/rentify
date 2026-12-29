import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import { apiDownload, apiRequest } from '../api/client';

const TOP_SORT_OPTIONS = [
  { value: 'revenue_desc', label: 'За виручкою ↓' },
  { value: 'bookings_desc', label: 'За кількістю оренд ↓' },
  { value: 'price_desc', label: 'Тариф: дорожчі' },
  { value: 'price_asc', label: 'Тариф: дешевші' },
  { value: 'name_asc', label: 'За назвою (А → Я)' },
];

const REVENUE_SORT_OPTIONS = [
  { value: 'month_asc', label: 'Хронологічно (старі → нові)' },
  { value: 'month_desc', label: 'Спочатку нові місяці' },
  { value: 'revenue_desc', label: 'Виручка: спадання' },
  { value: 'revenue_asc', label: 'Виручка: зростання' },
  { value: 'bookings_desc', label: 'За кількістю оренд ↓' },
];

const formatMoney = (value) =>
  `${Number(value || 0).toLocaleString('uk-UA', { maximumFractionDigits: 0 })} ₴`;

const AnalyticsPanel = () => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState('');
  const exportMenuRef = useRef(null);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [topSortBy, setTopSortBy] = useState('revenue_desc');
  const [revenueSortBy, setRevenueSortBy] = useState('month_asc');

  const hasInvalidDateOrder = Boolean(dateFrom && dateTo && dateTo < dateFrom);

  const buildDateQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }, [dateFrom, dateTo]);

  const buildSummaryQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    if (topSortBy) params.set('top_sort_by', topSortBy);
    if (revenueSortBy) params.set('revenue_sort_by', revenueSortBy);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }, [dateFrom, dateTo, topSortBy, revenueSortBy]);

  const loadAnalytics = useCallback(async () => {
    if (hasInvalidDateOrder) {
      setError('Дата «Період по» не може бути раніше дати «Період з».');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/analytics/summary${buildSummaryQuery()}`);
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [buildSummaryQuery, hasInvalidDateOrder]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (!exportMenuOpen) return;

    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [exportMenuOpen]);

  const handleExport = async (format) => {
    if (hasInvalidDateOrder) {
      setError('Виправте діапазон дат перед експортом звіту.');
      return;
    }

    setExportMenuOpen(false);
    setExportingFormat(format);
    setError('');

    try {
      const today = new Date().toISOString().split('T')[0];
      const endpoint =
        format === 'xlsx'
          ? `/analytics/export/xlsx${buildDateQuery()}`
          : `/analytics/export/csv${buildDateQuery()}`;
      await apiDownload(endpoint, `rentify_report_${today}.${format}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setExportingFormat('');
    }
  };

  if (loading && !summary) {
    return (
      <div className="py-16 text-center text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
        Обчислення аналітики...
      </div>
    );
  }

  const monthlyData = summary?.revenue_by_month || [];
  const rawMaxRevenue = Math.max(...monthlyData.map((m) => Number(m.revenue || 0)), 0);
  const maxMonthlyRevenue = rawMaxRevenue || 1;
  const hasVariance = monthlyData.some((m) => Number(m.revenue || 0) < rawMaxRevenue);
  const isExporting = Boolean(exportingFormat);
  const hasCustomFilters = Boolean(
    dateFrom || dateTo || topSortBy !== 'revenue_desc' || revenueSortBy !== 'month_asc',
  );

  return (
    <div className="space-y-6">
      <div className="relative z-20 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111322]/90 p-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Період з
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white scheme-dark focus:border-[#B8FF29] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Період по
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-sm border border-white/15 bg-[#090B14] px-3 py-2 text-xs text-white scheme-dark focus:border-[#B8FF29] focus:outline-none"
            />
          </div>
          {hasCustomFilters && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setTopSortBy('revenue_desc');
                setRevenueSortBy('month_asc');
              }}
              className="cursor-pointer rounded-sm border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-300 hover:text-white"
            >
              Скинути
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAnalytics}
            disabled={loading || hasInvalidDateOrder}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Оновити
          </button>

          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              disabled={isExporting || hasInvalidDateOrder}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#B8FF29] px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.28)] transition hover:bg-[#c8ff57] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {isExporting ? 'Формування...' : 'Експорт'}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  exportMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-white/15 bg-[#111322] p-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-xl"
              >
                <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  Оберіть формат звіту
                </p>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('xlsx')}
                  className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-white/[0.06]"
                >
                  <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#B8FF29]" />
                  <div>
                    <p className="text-xs font-bold text-white">Excel (.xlsx)</p>
                    <p className="text-[11px] text-slate-400">Готова таблиця з шириною колонок</p>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('csv')}
                  className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-white/[0.06]"
                >
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                  <div>
                    <p className="text-xs font-bold text-white">CSV (.csv)</p>
                    <p className="text-[11px] text-slate-400">Універсальний текстовий файл</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#111322]/90 p-5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                  Загальна виручка
                </span>
                <Wallet className="h-4 w-4 text-[#B8FF29]" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-[#B8FF29]">
                {formatMoney(summary.total_revenue)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Завершено: {formatMoney(summary.completed_revenue)} · Активні:{' '}
                {formatMoney(summary.active_revenue)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111322]/90 p-5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                  Активні оренди
                </span>
                <Activity className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-cyan-300">
                {summary.active_rentals_count}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                На руках: {summary.issued_rentals_count} · Завершено:{' '}
                {summary.completed_rentals_count}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111322]/90 p-5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                  Середній чек
                </span>
                <TrendingUp className="h-4 w-4 text-violet-400" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-white">
                {formatMoney(summary.average_check)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Всього заявок: {summary.total_bookings} (скасовано:{' '}
                {summary.cancelled_rentals_count})
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111322]/90 p-5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                  Завантаженість парку
                </span>
                <BarChart3 className="h-4 w-4 text-fuchsia-400" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-fuchsia-300">
                {summary.utilization_rate}%
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Вільні: {summary.equipment_by_status.AVAILABLE} · В оренді:{' '}
                {summary.equipment_by_status.RENTED} · Сервіс:{' '}
                {summary.equipment_by_status.MAINTENANCE}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <div className="rounded-2xl border border-white/10 bg-[#111322]/90 p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 font-display text-xl font-extrabold uppercase tracking-wide text-white">
                  <BarChart3 className="h-5 w-5 text-cyan-300" />
                  Динаміка виручки
                </h3>

                <label className="flex items-center gap-1.5">
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={revenueSortBy}
                    onChange={(e) => setRevenueSortBy(e.target.value)}
                    aria-label="Сортування динаміки виручки"
                    className="rounded-sm border border-white/15 bg-[#090B14] px-2.5 py-1.5 text-[11px] font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
                  >
                    {REVENUE_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {monthlyData.length === 0 ? (
                <p className="mt-8 text-center text-xs uppercase tracking-[0.16em] text-slate-500">
                  Немає даних за обраний період
                </p>
              ) : (
                <div className="mt-6 space-y-4">
                  {monthlyData.map((item) => {
                    const revenue = Number(item.revenue || 0);
                    const widthPct =
                      revenue > 0
                        ? Math.max(2, Math.round((revenue / maxMonthlyRevenue) * 100))
                        : 0;
                    const isPeak = rawMaxRevenue > 0 && hasVariance && revenue === rawMaxRevenue;
                    const isUniformFill = !hasVariance && revenue > 0;

                    return (
                      <div key={item.month}>
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-slate-300">
                              {item.month}
                            </span>
                            {isPeak && (
                              <span className="rounded-sm border border-[#B8FF29]/35 bg-[#B8FF29]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B8FF29]">
                                Пік
                              </span>
                            )}
                          </div>
                          <span className="text-slate-400 tabular-nums">
                            <strong className={isPeak ? 'text-[#B8FF29]' : 'text-white'}>
                              {formatMoney(revenue)}
                            </strong>{' '}
                            ({item.bookings_count} ор.)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-sm bg-white/5">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className={`h-full rounded-sm transition-all duration-500 ${
                              isPeak || isUniformFill ? 'bg-[#B8FF29]' : 'bg-cyan-400/45'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 lg:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
                <h3 className="flex items-center gap-2 font-display text-xl font-extrabold uppercase tracking-wide text-white">
                  <Trophy className="h-5 w-5 text-[#B8FF29]" />
                  Топ обладнання
                </h3>

                <label className="flex items-center gap-1.5">
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={topSortBy}
                    onChange={(e) => setTopSortBy(e.target.value)}
                    aria-label="Сортування топ обладнання"
                    className="rounded-sm border border-white/15 bg-[#090B14] px-2.5 py-1.5 text-[11px] font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
                  >
                    {TOP_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {summary.top_equipment.length === 0 ? (
                <div className="p-8 text-center text-xs uppercase tracking-[0.16em] text-slate-500">
                  Поки що немає бронювань
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/[0.03] text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                      <tr>
                        <th className="px-5 py-3">#</th>
                        <th className="px-5 py-3">Девайс</th>
                        <th className="px-5 py-3 text-center">Оренд</th>
                        <th className="px-5 py-3 text-right">Виручка</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {summary.top_equipment.map((item, idx) => (
                        <tr key={item.equipment_id} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#B8FF29]">
                            0{idx + 1}
                          </td>
                          <td className="px-5 py-3.5">
                            <Link
                              to={`/equipment/${item.equipment_id}`}
                              className="inline-flex items-center gap-1 font-semibold text-white transition hover:text-[#B8FF29]"
                            >
                              {item.name}
                            </Link>
                            <div className="text-xs text-cyan-300">
                              {item.category_name}
                              {Number(item.daily_price) > 0 && (
                                <span className="text-slate-400">
                                  {' '}
                                  · {formatMoney(item.daily_price)}/доба
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-center font-mono text-slate-200">
                            {item.bookings_count}
                          </td>
                          <td className="px-5 py-3.5 text-right font-display text-base font-bold text-white whitespace-nowrap">
                            {formatMoney(item.total_revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AnalyticsPanel;
