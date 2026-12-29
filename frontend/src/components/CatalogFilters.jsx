import { AlertTriangle, ArrowUpDown, Calendar, RotateCcw, Search, X } from 'lucide-react';
import { getTodayIso } from '../utils/datePrice';

const STATUS_OPTIONS = [
  { value: '', label: 'Усі статуси' },
  { value: 'AVAILABLE', label: 'Доступно' },
  { value: 'RENTED', label: 'В оренді' },
  { value: 'MAINTENANCE', label: 'На обслуговуванні' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'За замовчуванням (новіші)' },
  { value: 'price_asc', label: 'Ціна: від дешевших' },
  { value: 'price_desc', label: 'Ціна: від дорожчих' },
  { value: 'name_asc', label: 'Назва: А → Я' },
  { value: 'name_desc', label: 'Назва: Я → А' },
  { value: 'status', label: 'Статус: спочатку вільні' },
];

export default function CatalogFilters({
  categories,
  filters,
  onChange,
  onReset,
  dateWarning,
  priceWarning,
}) {
  const today = getTodayIso();

  const hasSearch = Boolean(String(filters.search ?? '').trim());

  const hasActiveFilters = Boolean(
    hasSearch ||
    String(filters.minPrice ?? '').trim() !== '' ||
    String(filters.maxPrice ?? '').trim() !== '' ||
    filters.categoryId ||
    filters.status ||
    filters.startDate ||
    filters.endDate ||
    (filters.sortBy && filters.sortBy !== 'newest'),
  );

  const handleField = (field) => (e) => {
    onChange({ ...filters, [field]: e.target.value });
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 p-5 shadow-[0_18px_55px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6">
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-violet-500 to-[#B8FF29]" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        {hasActiveFilters && (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#B8FF29]/40 bg-[#B8FF29]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#B8FF29]">
            Фільтри активні
          </span>
        )}
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1.5 md:col-span-2">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            <Search className="h-3 w-3" />
            Пошук за назвою,характеристиками або ID девайсу...
          </span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={filters.search}
              onChange={handleField('search')}
              placeholder="Наприклад: PlayStation, Meta Quest, DJI..."
              className="w-full rounded-sm border border-white/15 bg-[#090B14] py-2.5 pl-10 pr-9 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, search: '' })}
                aria-label="Очистити пошук"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            Ціна від, ₴
          </span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={filters.minPrice}
            onChange={handleField('minPrice')}
            placeholder="0"
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition [color-scheme:dark] focus:border-[#B8FF29] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            Ціна до, ₴
          </span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={filters.maxPrice}
            onChange={handleField('maxPrice')}
            placeholder="Без ліміту"
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition [color-scheme:dark] focus:border-[#B8FF29] focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            Категорія
          </span>
          <select
            value={filters.categoryId}
            onChange={handleField('categoryId')}
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white transition focus:border-[#B8FF29] focus:outline-none"
          >
            <option value="">Усі категорії</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            Статус
          </span>
          <select
            value={filters.status}
            onChange={handleField('status')}
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white transition focus:border-[#B8FF29] focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'ALL'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            <Calendar className="h-3 w-3" />
            Дата з
          </span>
          <input
            type="date"
            min={today}
            value={filters.startDate}
            onChange={handleField('startDate')}
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white transition [color-scheme:dark] focus:border-[#B8FF29] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            <Calendar className="h-3 w-3" />
            Дата по
          </span>
          <input
            type="date"
            min={filters.startDate || today}
            value={filters.endDate}
            onChange={handleField('endDate')}
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white transition [color-scheme:dark] focus:border-[#B8FF29] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            <ArrowUpDown className="h-3 w-3" />
            Сортування
          </span>
          <select
            value={filters.sortBy || 'newest'}
            onChange={handleField('sortBy')}
            className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white transition focus:border-[#B8FF29] focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <button
            type="button"
            onClick={onReset}
            disabled={!hasActiveFilters}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-[#B8FF29]/60 hover:bg-[#B8FF29]/10 hover:text-[#B8FF29] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/15 disabled:hover:bg-white/[0.04] disabled:hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Скинути
          </button>
        </div>
      </div>

      {(dateWarning || priceWarning) && (
        <div className="mt-4 space-y-2">
          {dateWarning && (
            <div className="flex items-center gap-2 rounded-sm border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-xs font-medium text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{dateWarning}</span>
            </div>
          )}
          {priceWarning && (
            <div className="flex items-center gap-2 rounded-sm border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-xs font-medium text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{priceWarning}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
