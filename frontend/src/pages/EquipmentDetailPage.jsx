import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Cpu,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import AlternativesModal from '../components/AlternativesModal';
import { BookedRangesStrip, DateRangeField } from '../components/AvailabilityCalendar';
import BookingModal from '../components/BookingModal.jsx';
import { EquipmentFallbackArt, StatusBadge } from '../components/CyberVisuals';
import { getTodayIso } from '../utils/datePrice';

const EquipmentDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const today = getTodayIso();

  const [startDate, setStartDate] = useState(searchParams.get('startDate') || '');
  const [endDate, setEndDate] = useState(searchParams.get('endDate') || '');
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedImgUrl, setFailedImgUrl] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [bookingTarget, setBookingTarget] = useState(null);
  const [alternativesOpen, setAlternativesOpen] = useState(false);
  const [bookingBanner, setBookingBanner] = useState(null);

  useEffect(() => {
    setStartDate(searchParams.get('startDate') || '');
    setEndDate(searchParams.get('endDate') || '');
  }, [id, searchParams]);

  const hasOnlyOneDate = Boolean(startDate) !== Boolean(endDate);
  const hasInvalidDateOrder = Boolean(startDate && endDate && endDate < startDate);
  const hasValidDateRange = Boolean(startDate && endDate && !hasInvalidDateOrder);

  const dateWarning = hasOnlyOneDate
    ? 'Оберіть обидві дати, щоб перевірити доступність на конкретний період.'
    : hasInvalidDateOrder
      ? 'Дата завершення не може бути раніше дати початку.'
      : '';

  useEffect(() => {
    if (!id || hasOnlyOneDate || hasInvalidDateOrder) return;

    let active = true;
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (hasValidDateRange) {
      params.set('startDate', startDate);
      params.set('endDate', endDate);
    }
    const qs = params.toString();

    apiRequest(`/equipment/${id}${qs ? `?${qs}` : ''}`)
      .then((data) => {
        if (!active) return;
        setEquipment(data);
        setFailedImgUrl(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Не вдалося завантажити картку девайсу');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, startDate, endDate, hasOnlyOneDate, hasInvalidDateOrder, hasValidDateRange, reloadTick]);

  const syncDatesToUrl = (nextStart, nextEnd) => {
    const next = new URLSearchParams(searchParams);
    if (nextStart) next.set('startDate', nextStart);
    else next.delete('startDate');
    if (nextEnd) next.set('endDate', nextEnd);
    else next.delete('endDate');
    setSearchParams(next, { replace: true });
  };

  const handleDateRangeChange = (nextStart, nextEnd) => {
    setStartDate(nextStart);
    setEndDate(nextEnd);
    syncDatesToUrl(nextStart, nextEnd);
  };

  const handleResetDates = () => {
    setStartDate('');
    setEndDate('');
    syncDatesToUrl('', '');
  };

  const handleBookingSuccess = (booking) => {
    const bookedId = booking?.equipment_id || bookingTarget?.id || equipment?.id;
    const bookedName = booking?.equipment_name || bookingTarget?.name || equipment?.name;
    setBookingTarget(null);
    setBookingBanner({
      message: `Заброньовано «${bookedName}» на ${booking.start_date} — ${booking.end_date} (${booking.total_price} ₴).`,
      equipmentId: bookedId,
    });
    setReloadTick((prev) => prev + 1);
  };

  const handleSelectAlternative = (alt) => {
    setAlternativesOpen(false);
    setBookingTarget(alt);
  };

  if (loading && !equipment) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 animate-pulse rounded-sm bg-[#121426]" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-white/10 bg-[#121426] lg:col-span-6" />
          <div className="h-96 animate-pulse rounded-2xl border border-white/10 bg-[#121426] lg:col-span-6" />
        </div>
      </div>
    );
  }

  if (error && !equipment) {
    return (
      <div className="space-y-4">
        <Link
          to="/#equipment-grid"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400 transition hover:text-[#B8FF29]"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад до каталогу
        </Link>
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-6 text-sm text-rose-200">
          {error}
        </div>
      </div>
    );
  }

  if (!equipment) return null;

  const showImage = Boolean(equipment.image_url) && failedImgUrl !== equipment.image_url;
  const isMaintenance = equipment.status === 'MAINTENANCE';
  const specs = Array.isArray(equipment.specs) ? equipment.specs : [];
  const bookedRanges = Array.isArray(equipment.booked_ranges) ? equipment.booked_ranges : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-300 transition hover:border-[#B8FF29]/50 hover:text-[#B8FF29]"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад
        </button>

        <Link
          to="/#equipment-grid"
          className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400 transition hover:text-cyan-300"
        >
          Увесь каталог →
        </Link>
      </div>

      {bookingBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#B8FF29]/45 bg-[#B8FF29]/10 px-4 py-3 text-sm text-[#B8FF29] shadow-[0_0_24px_rgba(184,255,41,0.12)]">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{bookingBanner.message}</span>
          </div>
          <div className="flex items-center gap-3">
            {bookingBanner.equipmentId && bookingBanner.equipmentId !== equipment.id && (
              <Link
                to={`/equipment/${bookingBanner.equipmentId}`}
                className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider underline underline-offset-4 hover:opacity-80"
              >
                Картка аналога
              </Link>
            )}
            <Link
              to="/my-bookings"
              className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider underline underline-offset-4 hover:opacity-80"
            >
              Мої бронювання
            </Link>
            <button
              type="button"
              onClick={() => setBookingBanner(null)}
              aria-label="Закрити сповіщення"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[#B8FF29]/30 text-[#B8FF29] transition hover:bg-[#B8FF29]/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101222]/90 p-6 shadow-[0_24px_90px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:p-8">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-violet-500 to-[#B8FF29]" />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/11] w-full overflow-hidden rounded-xl border border-white/10 bg-[#090B14]">
              {showImage ? (
                <img
                  src={equipment.image_url}
                  alt={equipment.name}
                  onError={() => setFailedImgUrl(equipment.image_url)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <EquipmentFallbackArt
                  name={equipment.name}
                  categoryName={equipment.category_name}
                />
              )}

              <div className="absolute left-4 top-4 flex items-center gap-2">
                <StatusBadge status={equipment.status} />
                {hasValidDateRange && equipment.status === 'AVAILABLE' && (
                  <span className="rounded-sm border border-[#B8FF29]/50 bg-[#080910]/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B8FF29] backdrop-blur-md">
                    Вільний на дати
                  </span>
                )}
              </div>

              <span className="absolute bottom-3 right-3 rounded-sm border border-white/15 bg-[#080910]/80 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-300 backdrop-blur-md">
                #{String(equipment.id).slice(-6)}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 lg:col-span-6">
            <div className="space-y-4">
              <span className="inline-block text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
                {equipment.category_name || 'Без категорії'}
              </span>

              <h1 className="font-display text-3xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-5xl">
                {equipment.name}
              </h1>

              {equipment.description && (
                <p className="text-sm leading-relaxed text-slate-300">{equipment.description}</p>
              )}

              <div className="space-y-3 rounded-xl border border-white/10 bg-[#090B14] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
                    <Calendar className="h-3.5 w-3.5 text-cyan-300" />
                    Перевірити вільні дати
                  </span>
                  {(startDate || endDate) && (
                    <button
                      type="button"
                      onClick={handleResetDates}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 transition hover:text-[#B8FF29]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Скинути
                    </button>
                  )}
                </div>

                <BookedRangesStrip
                  ranges={bookedRanges}
                  maxVisible={4}
                  emptyText={
                    isMaintenance ? '' : 'Немає активних бронювань — вільний на будь-які дати'
                  }
                />

                <DateRangeField
                  startDate={startDate}
                  endDate={endDate}
                  bookedRanges={bookedRanges}
                  minDate={today}
                  onChange={handleDateRangeChange}
                  onClear={handleResetDates}
                />

                {dateWarning && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {dateWarning}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-4 border-t border-white/10 pt-5">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                    Тариф оренди
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="font-display text-4xl font-extrabold text-white">
                      {equipment.daily_price} ₴
                    </span>
                    <span className="text-xs uppercase tracking-wider text-slate-400">/ доба</span>
                  </div>
                </div>
                {loading && (
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                    Оновлення статусу...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                {!isMaintenance && (
                  <button
                    type="button"
                    onClick={() => setBookingTarget(equipment)}
                    className="flex-1 cursor-pointer rounded-sm bg-[#B8FF29] px-6 py-3.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] transition hover:bg-[#c8ff57]"
                  >
                    Забронювати
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAlternativesOpen(true)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-sm border px-5 py-3.5 text-xs font-extrabold uppercase tracking-[0.16em] transition ${
                    isMaintenance
                      ? 'flex-1 border-cyan-400/50 bg-cyan-400/15 text-cyan-200 hover:border-[#B8FF29] hover:bg-[#B8FF29]/15 hover:text-[#B8FF29]'
                      : 'border-white/15 bg-white/[0.04] text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200'
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  Підібрати аналоги
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#111322]/90 p-6 backdrop-blur-md sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide text-white sm:text-3xl">
          <Cpu className="h-5 w-5 text-[#B8FF29]" />
          Технічні характеристики
        </h2>

        {specs.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">
            Детальні характеристики для цієї позиції ще не заповнені.
          </p>
        ) : (
          <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {specs.map((spec, idx) => (
              <div
                key={`${spec.label}-${idx}`}
                className="flex items-baseline justify-between gap-4 rounded-xl border border-white/10 bg-[#090B14] px-4 py-3.5"
              >
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  {spec.label}
                </dt>
                <dd className="text-right text-sm font-semibold text-white">{spec.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {bookingTarget && (
        <BookingModal
          equipment={bookingTarget}
          initialStartDate={hasValidDateRange ? startDate : ''}
          initialEndDate={hasValidDateRange ? endDate : ''}
          onClose={() => setBookingTarget(null)}
          onSuccess={handleBookingSuccess}
        />
      )}

      {alternativesOpen && (
        <AlternativesModal
          targetEquipment={equipment}
          startDate={hasValidDateRange ? startDate : ''}
          endDate={hasValidDateRange ? endDate : ''}
          onClose={() => setAlternativesOpen(false)}
          onSelectAlternative={handleSelectAlternative}
        />
      )}
    </div>
  );
};

export default EquipmentDetailPage;
