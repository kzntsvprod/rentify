import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { StatusBadge } from './CyberVisuals';

const ALT_SORT_OPTIONS = [
  { value: 'match_desc', label: 'За релевантністю' },
  { value: 'price_asc', label: 'Ціна: спочатку дешевші' },
  { value: 'price_desc', label: 'Ціна: спочатку дорожчі' },
  { value: 'popular_desc', label: 'За популярністю' },
  { value: 'name_asc', label: 'За назвою (А → Я)' },
];

const AlternativesModal = ({
  targetEquipment,
  startDate = '',
  endDate = '',
  onClose,
  onSelectAlternative,
}) => {
  const [alternatives, setAlternatives] = useState([]);
  const [sortBy, setSortBy] = useState('match_desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetEquipment) return;

    let active = true;

    const loadAlternatives = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ limit: '5', sort_by: sortBy });
        if (startDate) params.set('start_date', startDate);
        if (endDate) params.set('end_date', endDate);

        const data = await apiRequest(
          `/equipment/${targetEquipment.id}/alternatives?${params.toString()}`,
        );
        if (active) {
          setAlternatives(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadAlternatives();

    return () => {
      active = false;
    };
  }, [targetEquipment, startDate, endDate, sortBy]);

  useEffect(() => {
    if (!targetEquipment) return;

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
  }, [targetEquipment, onClose]);

  if (!targetEquipment) return null;

  const dateQuery =
    startDate && endDate
      ? `?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
      : '';

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#06070D]/85 p-4 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#111322] shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
      >
        <div className="h-1 w-full shrink-0 bg-gradient-to-r from-cyan-400 via-[#B8FF29] to-violet-500" />

        <div className="shrink-0 px-6 pt-6 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#B8FF29]">
                <Sparkles className="h-3.5 w-3.5" />
                Розумний підбір альтернатив
              </p>
              <h3 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white">
                Заміна для «{targetEquipment.name}»
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Ранжування за категорією, близькістю ціни, характеристиками та популярністю
                {startDate && endDate ? ` · період ${startDate} — ${endDate}` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-white/5 text-slate-300 transition hover:border-white/40 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-white/10 py-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Знайдено аналогів: <strong className="text-[#B8FF29]">{alternatives.length}</strong>
            </span>

            <label className="flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-sm border border-white/15 bg-[#090B14] px-3 py-1.5 text-xs font-semibold text-white focus:border-[#B8FF29] focus:outline-none"
              >
                {ALT_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-5 sm:px-7 sm:pb-7 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {loading ? (
            <div className="py-12 text-center text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
              Аналізуємо вільний парк девайсів...
            </div>
          ) : error ? (
            <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          ) : alternatives.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#090B14] p-8 text-center text-sm text-slate-400">
              На жаль, зараз немає вільних альтернатив на вибрані умови.
            </div>
          ) : (
            <div className="space-y-3">
              {alternatives.map((alt, idx) => (
                <div
                  key={alt.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0A0C16]/95 p-4 transition hover:border-[#B8FF29]/45 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-[#B8FF29]/15 px-2 py-0.5 font-mono text-xs font-extrabold text-[#B8FF29]">
                        #{idx + 1} · Збіг {alt.match_score}%
                      </span>
                      <StatusBadge status={alt.status || 'AVAILABLE'} />
                      <span className="text-xs font-semibold text-cyan-300">
                        {alt.category_name}
                      </span>
                    </div>

                    <Link
                      to={`/equipment/${alt.id}${dateQuery}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 text-base font-bold text-white transition hover:text-[#B8FF29]"
                    >
                      {alt.name}
                    </Link>

                    <div className="flex flex-wrap gap-1.5">
                      {(alt.reasons || []).map((reason) => (
                        <span
                          key={reason}
                          className="rounded-sm border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          {reason}
                        </span>
                      ))}
                      {(alt.specs || []).slice(0, 2).map((spec, sIdx) => (
                        <span
                          key={`${spec.label}-${sIdx}`}
                          className="rounded-sm border border-cyan-400/20 bg-cyan-400/5 px-2 py-0.5 text-[11px] text-cyan-200"
                        >
                          {spec.label}: {spec.value}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <div className="text-right">
                      <div className="font-display text-2xl font-extrabold text-white">
                        {alt.daily_price} ₴
                        <span className="text-xs font-normal text-slate-400"> / доба</span>
                      </div>
                      {alt.price_diff !== 0 && (
                        <div
                          className={`text-[11px] font-semibold ${
                            alt.price_diff < 0 ? 'text-[#B8FF29]' : 'text-amber-300'
                          }`}
                        >
                          {alt.price_diff > 0 ? `+${alt.price_diff}` : alt.price_diff} ₴ різниці
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/equipment/${alt.id}${dateQuery}`}
                        onClick={onClose}
                        className="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-white/[0.04] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
                      >
                        Картка
                      </Link>
                      <button
                        type="button"
                        onClick={() => onSelectAlternative?.(alt)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#B8FF29] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#080910] transition hover:bg-[#c8ff57]"
                      >
                        Забронювати
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default AlternativesModal;
