import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';

const AlternativesModal = ({
  targetEquipment,
  startDate = '',
  endDate = '',
  onClose,
  onSelectAlternative,
}) => {
  const [alternatives, setAlternatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetEquipment) return;

    const loadAlternatives = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ limit: '3' });
        if (startDate) params.set('start_date', startDate);
        if (endDate) params.set('end_date', endDate);

        const data = await apiRequest(
          `/equipment/${targetEquipment.id}/alternatives?${params.toString()}`,
        );
        setAlternatives(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadAlternatives();
  }, [targetEquipment, startDate, endDate]);

  if (!targetEquipment) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060B]/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#111322] p-6 shadow-[0_24px_90px_rgba(0,0,0,0.85)] sm:p-7"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-[#B8FF29] to-violet-500" />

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
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-white/5 text-slate-300 hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6">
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
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-[#B8FF29]/15 px-2 py-0.5 font-mono text-xs font-extrabold text-[#B8FF29]">
                        #{idx + 1} · Збіг {alt.match_score}%
                      </span>
                      <span className="text-xs font-semibold text-cyan-300">
                        {alt.category_name}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-white">{alt.name}</h4>

                    <div className="flex flex-wrap gap-1.5">
                      {alt.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded-sm border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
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

                    <button
                      type="button"
                      onClick={() => onSelectAlternative?.(alt)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#B8FF29] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#080910] transition hover:bg-[#c8ff57]"
                    >
                      Забронювати
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AlternativesModal;
