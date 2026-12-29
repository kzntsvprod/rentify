import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  doesRangeOverlapBooked,
  formatCompactRange,
  formatShortDate,
  getTodayIso,
  isDateInRanges,
} from '../utils/datePrice';

const MONTH_NAMES = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
];

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

const parseYearMonth = (iso) => {
  const [y, m] = String(iso || getTodayIso())
    .slice(0, 10)
    .split('-')
    .map(Number);
  return {
    year: Number.isFinite(y) ? y : new Date().getFullYear(),
    month: Number.isFinite(m) ? m - 1 : new Date().getMonth(),
  };
};

const toIso = (year, monthIndex, day) =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const BookedRangesStrip = ({
  ranges = [],
  maxVisible = 2,
  emptyText = '',
  className = '',
}) => {
  const validRanges = Array.isArray(ranges)
    ? ranges.filter((r) => r?.start_date && r?.end_date)
    : [];

  if (validRanges.length === 0) {
    if (!emptyText) return null;
    return (
      <div className={`flex items-center gap-1.5 text-[11px] text-emerald-300/80 ${className}`}>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
        <span>{emptyText}</span>
      </div>
    );
  }

  const visible = validRanges.slice(0, maxVisible);
  const hidden = validRanges.slice(maxVisible);
  const hiddenTitle = hidden.map((r) => formatCompactRange(r.start_date, r.end_date)).join(', ');

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-rose-300/90">
        <Calendar className="h-3 w-3 shrink-0" />
        Зайнято:
      </span>

      {visible.map((range, idx) => (
        <span
          key={`${range.start_date}-${range.end_date}-${idx}`}
          className="rounded-sm border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200 tabular-nums"
        >
          {formatCompactRange(range.start_date, range.end_date)}
        </span>
      ))}

      {hidden.length > 0 && (
        <span
          title={`Також зайнято: ${hiddenTitle}`}
          className="cursor-help rounded-sm border border-rose-500/25 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300"
        >
          +{hidden.length}
        </span>
      )}
    </div>
  );
};

export const AvailabilityCalendar = ({
  startDate = '',
  endDate = '',
  bookedRanges = [],
  minDate = getTodayIso(),
  onChange,
  onRangeComplete,
  loading = false,
}) => {
  const today = getTodayIso();
  const minYM = useMemo(() => parseYearMonth(minDate), [minDate]);
  const initialYM = useMemo(() => parseYearMonth(startDate || minDate), [startDate, minDate]);

  const [view, setView] = useState(initialYM);
  const [selectingEnd, setSelectingEnd] = useState(false);
  const [hoverDate, setHoverDate] = useState(null);
  const [rangeHint, setRangeHint] = useState('');
  const prevStartRef = useRef(startDate);

  useEffect(() => {
    if (startDate && startDate !== prevStartRef.current) {
      setView(parseYearMonth(startDate));
    }
    prevStartRef.current = startDate;
  }, [startDate]);

  const canGoPrev =
    view.year > minYM.year || (view.year === minYM.year && view.month > minYM.month);

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    setView((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 },
    );
  };

  const goNextMonth = () => {
    setView((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 },
    );
  };

  const calendarCells = useMemo(() => {
    const firstWeekday = (new Date(view.year, view.month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        day,
        iso: toIso(view.year, view.month, day),
      });
    }
    return cells;
  }, [view.year, view.month]);

  const previewOverlap = useMemo(() => {
    if (!selectingEnd || !startDate || !hoverDate || hoverDate < startDate) return false;
    return doesRangeOverlapBooked(startDate, hoverDate, bookedRanges);
  }, [selectingEnd, startDate, hoverDate, bookedRanges]);

  const handleDayClick = (dayIso) => {
    if (dayIso < minDate || isDateInRanges(dayIso, bookedRanges)) return;

    if (!selectingEnd || !startDate) {
      onChange?.(dayIso, dayIso);
      setSelectingEnd(true);
      setRangeHint('');
      return;
    }

    if (dayIso < startDate) {
      onChange?.(dayIso, dayIso);
      setSelectingEnd(true);
      setRangeHint('');
      return;
    }

    if (doesRangeOverlapBooked(startDate, dayIso, bookedRanges)) {
      onChange?.(dayIso, dayIso);
      setSelectingEnd(true);
      setRangeHint('У проміжку є зайняті дати — початок перенесено на обраний день.');
      return;
    }

    onChange?.(startDate, dayIso);
    setSelectingEnd(false);
    setHoverDate(null);
    setRangeHint('');
    onRangeComplete?.();
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#090B14] p-3.5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={goPrevMonth}
          disabled={!canGoPrev}
          aria-label="Попередній місяць"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-[#B8FF29]/50 hover:text-[#B8FF29] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="text-center">
          <div className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-white">
            {MONTH_NAMES[view.month]} {view.year}
          </div>
          {loading && (
            <div className="text-[10px] uppercase tracking-[0.14em] text-cyan-300">
              Синхронізація дат...
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={goNextMonth}
          aria-label="Наступний місяць"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-[#B8FF29]/50 hover:text-[#B8FF29]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((dayName) => (
          <div
            key={dayName}
            className="py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500"
          >
            {dayName}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1" onMouseLeave={() => setHoverDate(null)}>
        {calendarCells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }

          const { day, iso } = cell;
          const isPast = iso < minDate;
          const isBooked = !isPast && isDateInRanges(iso, bookedRanges);
          const isDisabled = isPast || isBooked;
          const isToday = iso === today;

          const isStart = Boolean(startDate && iso === startDate);
          const isEnd = Boolean(endDate && iso === endDate);
          const isSelectedEdge = isStart || isEnd;
          const isInSelectedRange = Boolean(
            startDate && endDate && iso > startDate && iso < endDate,
          );

          const isInHoverRange = Boolean(
            selectingEnd &&
            startDate &&
            hoverDate &&
            hoverDate > startDate &&
            iso > startDate &&
            iso <= hoverDate,
          );

          let cellClasses =
            'border-transparent text-slate-200 hover:border-[#B8FF29]/50 hover:bg-white/[0.06] cursor-pointer';

          if (isPast) {
            cellClasses = 'border-transparent text-slate-600/60 cursor-not-allowed';
          } else if (isBooked) {
            cellClasses =
              'border-rose-500/35 bg-rose-500/15 text-rose-300/80 line-through cursor-not-allowed';
          } else if (isSelectedEdge) {
            cellClasses =
              'border-[#B8FF29] bg-[#B8FF29] text-[#080910] font-extrabold shadow-[0_0_12px_rgba(184,255,41,0.38)] cursor-pointer';
          } else if (isInSelectedRange) {
            cellClasses =
              'border-[#B8FF29]/30 bg-[#B8FF29]/18 text-[#B8FF29] font-semibold cursor-pointer';
          } else if (isInHoverRange) {
            cellClasses = previewOverlap
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-200 cursor-pointer'
              : 'border-[#B8FF29]/25 bg-[#B8FF29]/12 text-[#B8FF29] cursor-pointer';
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={isDisabled}
              onClick={() => handleDayClick(iso)}
              onMouseEnter={() => {
                if (selectingEnd && !isDisabled) setHoverDate(iso);
              }}
              title={
                isBooked
                  ? 'Ця дата вже зайнята'
                  : isPast
                    ? 'Минула дата'
                    : isToday
                      ? 'Сьогодні'
                      : formatShortDate(iso, true)
              }
              className={`relative flex h-8 items-center justify-center rounded-sm border text-xs tabular-nums transition ${cellClasses} ${
                isToday && !isSelectedEdge ? 'ring-1 ring-cyan-400/65' : ''
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[10px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#B8FF29]" />
            Обрано
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-rose-500/50 bg-rose-500/25" />
            Зайнято
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-cyan-400/70" />
            Сьогодні
          </span>
        </div>

        <span className="text-cyan-300/90">
          {selectingEnd ? 'Оберіть дату завершення' : 'Клікніть початок і кінець'}
        </span>
      </div>

      {rangeHint && <p className="mt-2 text-[11px] text-amber-300">{rangeHint}</p>}
    </div>
  );
};

export const DateRangeField = ({
  startDate = '',
  endDate = '',
  bookedRanges = [],
  minDate = getTodayIso(),
  onChange,
  onClear,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`flex cursor-pointer flex-col items-start gap-1 rounded-sm border px-3 py-2 text-left transition ${
            open
              ? 'border-[#B8FF29] bg-[#111322]'
              : 'border-white/15 bg-[#111322] hover:border-white/35'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Дата з
          </span>
          <span className="flex w-full items-center justify-between text-sm font-medium text-white tabular-nums">
            <span>{startDate ? formatShortDate(startDate, true) : 'Оберіть дату'}</span>
            <Calendar className="h-3.5 w-3.5 text-cyan-300" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`flex cursor-pointer flex-col items-start gap-1 rounded-sm border px-3 py-2 text-left transition ${
            open
              ? 'border-[#B8FF29] bg-[#111322]'
              : 'border-white/15 bg-[#111322] hover:border-white/35'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Дата по
          </span>
          <span className="flex w-full items-center justify-between text-sm font-medium text-white tabular-nums">
            <span>{endDate ? formatShortDate(endDate, true) : 'Оберіть дату'}</span>
            <Calendar className="h-3.5 w-3.5 text-fuchsia-400" />
          </span>
        </button>
      </div>

      {open && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Календар зайнятості
            </span>
            <div className="flex items-center gap-2">
              {(startDate || endDate) && onClear && (
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setOpen(false);
                  }}
                  className="cursor-pointer text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 transition hover:text-[#B8FF29]"
                >
                  Очистити
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Сховати календар"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm border border-white/10 text-slate-400 transition hover:border-white/30 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <AvailabilityCalendar
            startDate={startDate}
            endDate={endDate}
            bookedRanges={bookedRanges}
            minDate={minDate}
            onChange={onChange}
            onRangeComplete={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
