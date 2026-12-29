import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, ChevronDown, RotateCcw, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AlternativesModal from '../components/AlternativesModal';
import BookingModal from '../components/BookingModal.jsx';
import CatalogFilters from '../components/CatalogFilters';
import { RevealOnScroll } from '../components/ScrollEffects';
import { BookedRangesStrip } from '../components/AvailabilityCalendar';
import {
  BrandMarquee,
  EquipmentFallbackArt,
  FeatureCrystalSphere3D,
  FeatureCube3D,
  FeatureHexRing3D,
  HeroCyberShowcase,
  HolographicStoryBanner,
  ParkAnalyticsChartVisual,
  StatusBadge,
} from '../components/CyberVisuals';

const INITIAL_FILTERS = {
  search: '',
  minPrice: '',
  maxPrice: '',
  categoryId: '',
  status: '',
  startDate: '',
  endDate: '',
  sortBy: 'newest',
};

async function fetchInitialSnapshot() {
  const [equipmentRes, categoriesRes] = await Promise.allSettled([
    apiRequest('/equipment'),
    apiRequest('/categories'),
  ]);

  if (equipmentRes.status === 'rejected') {
    throw equipmentRes.reason;
  }

  const equipmentData = equipmentRes.value || [];
  let categoriesData;

  if (categoriesRes.status === 'fulfilled' && Array.isArray(categoriesRes.value)) {
    categoriesData = categoriesRes.value;
  } else {
    const derivedMap = new Map();
    equipmentData.forEach((item) => {
      if (item.category_id && !derivedMap.has(item.category_id)) {
        derivedMap.set(item.category_id, {
          id: item.category_id,
          name: item.category_name || 'Без категорії',
        });
      }
    });
    categoriesData = Array.from(derivedMap.values());
  }

  return { equipmentData, categoriesData };
}

const EquipmentCatalogCard = ({ item, dateQuery = '', onBook, onFindAlternatives }) => {
  const [failedImgUrl, setFailedImgUrl] = useState(null);

  const showImage = Boolean(item.image_url) && failedImgUrl !== item.image_url;
  const isMaintenance = item.status === 'MAINTENANCE';
  const isRented = item.status === 'RENTED';
  const detailUrl = `/equipment/${item.id}${dateQuery}`;
  const previewSpecs = Array.isArray(item.specs) ? item.specs.slice(0, 3) : [];

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111322]/90 transition duration-300 hover:-translate-y-1.5 hover:border-[#B8FF29]/60 hover:shadow-[0_18px_50px_rgba(139,92,246,0.28)]">
      <Link
        to={detailUrl}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#0A0C16]"
      >
        {showImage ? (
          <img
            src={item.image_url}
            alt={item.name}
            onError={() => setFailedImgUrl(item.image_url)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <EquipmentFallbackArt name={item.name} categoryName={item.category_name} />
        )}

        <div className="absolute left-3 top-3">
          <StatusBadge status={item.status} />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300">
            {item.category_name || 'Без категорії'}
          </span>
          <Link
            to={detailUrl}
            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 transition hover:text-[#B8FF29]"
          >
            Детальніше
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <Link to={detailUrl} className="mt-1.5 block">
          <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white transition group-hover:text-[#B8FF29]">
            {item.name}
          </h3>
        </Link>

        {item.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-400">
            {item.description}
          </p>
        )}

        {previewSpecs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {previewSpecs.map((spec, idx) => (
              <span
                key={`${spec.label}-${idx}`}
                className="rounded-sm border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300"
              >
                <span className="text-slate-400">{spec.label}:</span> {spec.value}
              </span>
            ))}
          </div>
        )}

        <BookedRangesStrip
          ranges={item.booked_ranges}
          maxVisible={2}
          emptyText={isMaintenance ? '' : 'Вільний на найближчі дати'}
          className="mt-3"
        />

        <div className="mt-auto space-y-4 border-t border-white/10 pt-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Тариф оренди
              </p>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-extrabold text-white">
                  {item.daily_price} ₴
                </span>
                <span className="text-xs uppercase tracking-wider text-slate-400">/ доба</span>
              </div>
            </div>

            <span
              title={String(item.id || '')}
              className="rounded-sm border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300"
            >
              #{String(item.id || '').slice(-4)}
            </span>
          </div>

          {isMaintenance ? (
            <button
              type="button"
              onClick={() => onFindAlternatives(item)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-cyan-400/50 bg-cyan-400/15 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] text-cyan-200 transition hover:border-[#B8FF29] hover:bg-[#B8FF29]/15 hover:text-[#B8FF29]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Підібрати аналог
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onBook(item)}
                className="flex-1 cursor-pointer rounded-sm bg-[#B8FF29] py-2.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] shadow-[0_0_20px_rgba(184,255,41,0.2)] transition hover:bg-[#c8ff57] hover:shadow-[0_0_28px_rgba(184,255,41,0.45)]"
              >
                Забронювати
              </button>

              <button
                type="button"
                onClick={() => onFindAlternatives(item)}
                title="Підібрати схожі вільні аналоги"
                aria-label={`Підібрати аналоги для ${item.name}`}
                className={`flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm border py-2.5 text-xs font-bold uppercase tracking-[0.14em] transition ${
                  isRented
                    ? 'border-cyan-400/50 bg-cyan-400/15 px-3 text-cyan-200 hover:border-[#B8FF29] hover:text-[#B8FF29]'
                    : 'border-white/15 bg-white/[0.04] px-3 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                {isRented && <span>Аналоги</span>}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

const STEPS = [
  {
    num: '01',
    title: 'Оберіть сетап',
    text: 'Вибирайте консолі, VR-шоломи, сімрейсинг-бази, дрони чи зарядні станції з актуальним статусом та прозорою ціною за добу.',
  },
  {
    num: '02',
    title: 'Забронюйте онлайн',
    text: 'Авторизуйтесь у Rentify за кілька секунд і зафіксуйте потрібні дати для вечірки, стріму чи виїзної зйомки без зайвої бюрократії.',
  },
  {
    num: '03',
    title: 'Підключай та грай',
    text: 'Забирайте повністю заряджений і готовий до старту комплект у точці видачі та повертайте після завершення сесії.',
  },
];

const CatalogPage = () => {
  const { user } = useAuth();
  const location = useLocation();

  const [allItems, setAllItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [initialError, setInitialError] = useState('');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);

  const [debouncedQuery, setDebouncedQuery] = useState({
    search: '',
    minPrice: '',
    maxPrice: '',
  });

  const [catalogState, setCatalogState] = useState({
    key: null,
    items: [],
    error: '',
  });

  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [alternativesTarget, setAlternativesTarget] = useState(null);
  const [bookingBanner, setBookingBanner] = useState(null);

  const isAdmin = user?.role === 'ADMIN';
  const isManager = user?.role === 'MANAGER';

  useEffect(() => {
    const nextSearch = String(filters.search ?? '').trim();
    const nextMinPrice = String(filters.minPrice ?? '').trim();
    const nextMaxPrice = String(filters.maxPrice ?? '').trim();
    const delay = !nextSearch && !nextMinPrice && !nextMaxPrice ? 0 : 300;

    const timer = window.setTimeout(() => {
      setDebouncedQuery((prev) =>
        prev.search === nextSearch &&
        prev.minPrice === nextMinPrice &&
        prev.maxPrice === nextMaxPrice
          ? prev
          : { search: nextSearch, minPrice: nextMinPrice, maxPrice: nextMaxPrice },
      );
    }, delay);

    return () => window.clearTimeout(timer);
  }, [filters.search, filters.minPrice, filters.maxPrice]);

  const hasOnlyOneDate = Boolean(filters.startDate) !== Boolean(filters.endDate);
  const hasInvalidDateOrder = Boolean(
    filters.startDate && filters.endDate && filters.endDate < filters.startDate,
  );
  const hasValidDateRange = Boolean(filters.startDate && filters.endDate && !hasInvalidDateOrder);
  const dateFilterWarning = hasOnlyOneDate
    ? 'Оберіть обидві дати («Дата з» та «Дата по»), щоб відфільтрувати доступні девайси.'
    : hasInvalidDateOrder
      ? 'Дата завершення не може бути раніше дати початку.'
      : '';

  const trimmedMinPrice = String(filters.minPrice ?? '').trim();
  const trimmedMaxPrice = String(filters.maxPrice ?? '').trim();
  const parsedMinPrice = trimmedMinPrice === '' ? null : Number(trimmedMinPrice);
  const parsedMaxPrice = trimmedMaxPrice === '' ? null : Number(trimmedMaxPrice);

  const hasNegativePrice =
    (parsedMinPrice !== null && (!Number.isFinite(parsedMinPrice) || parsedMinPrice < 0)) ||
    (parsedMaxPrice !== null && (!Number.isFinite(parsedMaxPrice) || parsedMaxPrice < 0));
  const hasInvalidPriceOrder =
    parsedMinPrice !== null &&
    parsedMaxPrice !== null &&
    !hasNegativePrice &&
    parsedMaxPrice < parsedMinPrice;

  const priceFilterWarning = hasNegativePrice
    ? 'Ціна не може бути відʼємною або некоректною.'
    : hasInvalidPriceOrder
      ? 'Максимальна ціна («Ціна до») не може бути меншою за мінімальну («Ціна від»).'
      : '';

  const hasActiveFilters = Boolean(
    String(filters.search ?? '').trim() ||
    trimmedMinPrice !== '' ||
    trimmedMaxPrice !== '' ||
    filters.categoryId ||
    filters.status ||
    filters.startDate ||
    filters.endDate ||
    (filters.sortBy && filters.sortBy !== 'newest'),
  );

  useEffect(() => {
    if (location.hash === '#equipment-grid') {
      const timer = window.setTimeout(() => {
        document.getElementById('equipment-grid')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return () => window.clearTimeout(timer);
    }
  }, [location.hash, location.key]);

  useEffect(() => {
    let active = true;

    fetchInitialSnapshot()
      .then(({ equipmentData, categoriesData }) => {
        if (!active) return;
        setInitialError('');
        setAllItems(equipmentData);
        setCategories(categoriesData);
      })
      .catch((err) => {
        if (active) {
          setInitialError(err.message || 'Не вдалося завантажити каталог');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const requestParams = useMemo(() => {
    if (hasOnlyOneDate || hasInvalidDateOrder || hasNegativePrice || hasInvalidPriceOrder) {
      return null;
    }

    const dMin = debouncedQuery.minPrice === '' ? null : Number(debouncedQuery.minPrice);
    const dMax = debouncedQuery.maxPrice === '' ? null : Number(debouncedQuery.maxPrice);
    if (
      (dMin !== null && (!Number.isFinite(dMin) || dMin < 0)) ||
      (dMax !== null && (!Number.isFinite(dMax) || dMax < 0)) ||
      (dMin !== null && dMax !== null && dMax < dMin)
    ) {
      return null;
    }

    const params = new URLSearchParams();
    if (debouncedQuery.search) params.append('search', debouncedQuery.search);
    if (dMin !== null) params.append('min_price', String(dMin));
    if (dMax !== null) params.append('max_price', String(dMax));
    if (filters.categoryId) params.append('category_id', filters.categoryId);
    if (filters.status) params.append('status', filters.status);
    if (filters.startDate && filters.endDate) {
      params.append('startDate', filters.startDate);
      params.append('endDate', filters.endDate);
    }
    if (filters.sortBy && filters.sortBy !== 'newest') {
      params.append('sort_by', filters.sortBy);
    }

    const query = params.toString();
    return {
      url: `/equipment${query ? `?${query}` : ''}`,
      key: `${reloadKey}|${query}`,
    };
  }, [
    debouncedQuery.search,
    debouncedQuery.minPrice,
    debouncedQuery.maxPrice,
    filters.categoryId,
    filters.status,
    filters.startDate,
    filters.endDate,
    filters.sortBy,
    hasOnlyOneDate,
    hasInvalidDateOrder,
    hasNegativePrice,
    hasInvalidPriceOrder,
    reloadKey,
  ]);

  useEffect(() => {
    if (!requestParams) return;

    let active = true;

    apiRequest(requestParams.url)
      .then((data) => {
        if (!active) return;
        setCatalogState({
          key: requestParams.key,
          items: data || [],
          error: '',
        });
      })
      .catch((err) => {
        if (!active) return;
        setCatalogState((prev) => ({
          key: requestParams.key,
          items: prev.items,
          error: err.message || 'Не вдалося застосувати фільтри',
        }));
      });

    return () => {
      active = false;
    };
  }, [requestParams]);

  const loading = Boolean(requestParams) && catalogState.key !== requestParams.key;
  const filteredEquipment = catalogState.items;
  const error = catalogState.error || initialError;

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleBookingSuccess = (booking) => {
    const bookedName = booking?.equipment_name || selectedEquipment?.name || 'девайс';
    const bookedId = booking?.equipment_id || selectedEquipment?.id || null;
    setSelectedEquipment(null);
    setBookingBanner({
      message: `Заброньовано «${bookedName}» на період ${booking.start_date} — ${booking.end_date} (${booking.total_price} ₴).`,
      equipmentId: bookedId,
    });
    setReloadKey((prev) => prev + 1);
    fetchInitialSnapshot()
      .then(({ equipmentData, categoriesData }) => {
        setInitialError('');
        setAllItems(equipmentData);
        setCategories(categoriesData);
      })
      .catch((err) => {
        setInitialError(err.message || 'Не вдалося завантажити каталог');
      });
  };

  const handleSelectAlternative = (alt) => {
    setAlternativesTarget(null);
    setSelectedEquipment(alt);
  };

  const stats = useMemo(() => {
    const total = allItems.length;
    const available = allItems.filter((i) => i.status === 'AVAILABLE').length;
    const rented = allItems.filter((i) => i.status === 'RENTED').length;
    const maintenance = allItems.filter((i) => i.status === 'MAINTENANCE').length;
    const minPrice = total > 0 ? Math.min(...allItems.map((i) => Number(i.daily_price))) : 0;

    return {
      total,
      available,
      rented,
      maintenance,
      minPrice,
      availablePct: total ? Math.round((available / total) * 100) : 0,
      rentedPct: total ? Math.round((rented / total) * 100) : 0,
      maintenancePct: total ? Math.round((maintenance / total) * 100) : 0,
    };
  }, [allItems]);

  const dateQuery = hasValidDateRange
    ? `?startDate=${encodeURIComponent(filters.startDate)}&endDate=${encodeURIComponent(filters.endDate)}`
    : '';

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-20 sm:space-y-28">
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101222]/85 px-6 py-10 shadow-[0_24px_90px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-12 sm:py-14">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/25 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-fuchsia-600/25 blur-[110px]" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/20 blur-[100px]" />

        <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="mt-4 font-display text-5xl font-extrabold uppercase leading-[1.02] tracking-wide text-white sm:text-7xl">
              Геймінг, VR і дрони{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                без обмежень
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Консолі PlayStation, Xbox і Nintendo, VR-шоломи Meta Quest, кокпіти Moza й Fanatec,
              дрони DJI, камери Insta360 та зарядні станції EcoFlow. Прозорий тариф за добу та
              миттєва видача.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('equipment-grid')}
                className="flex cursor-pointer items-center gap-2 rounded-sm bg-[#B8FF29] px-7 py-3.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080910] shadow-[0_0_28px_rgba(184,255,41,0.35)] transition hover:-translate-y-0.5 hover:bg-[#c8ff57] hover:shadow-[0_0_42px_rgba(184,255,41,0.6)]"
              >
                Дивитись каталог
              </button>

              {isAdmin ? (
                <Link
                  to="/admin"
                  className="rounded-sm border border-white/20 bg-white/5 px-6 py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:border-cyan-400/60 hover:bg-cyan-400/10"
                >
                  Панель адміна
                </Link>
              ) : isManager ? (
                <Link
                  to="/manager"
                  className="rounded-sm border border-white/20 bg-white/5 px-6 py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:border-cyan-400/60 hover:bg-cyan-400/10"
                >
                  Панель менеджера
                </Link>
              ) : !user ? (
                <Link
                  to="/register"
                  className="rounded-sm border border-white/20 bg-white/5 px-6 py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:border-violet-400/60 hover:bg-violet-500/10"
                >
                  Створити акаунт
                </Link>
              ) : null}
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroCyberShowcase />
          </div>
        </div>

        <div className="relative z-10 mt-8 flex justify-center border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={() => scrollToSection('story-section')}
            className="group flex cursor-pointer items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400 transition hover:text-[#B8FF29]"
          >
            Прокрутіть далі
            <ChevronDown className="h-4 w-4 animate-bounce text-[#B8FF29]" />
          </button>
        </div>
      </section>

      <RevealOnScroll>
        <section id="story-section" className="scroll-mt-24 space-y-8">
          <HolographicStoryBanner />

          <div className="grid grid-cols-1 items-start gap-8 rounded-2xl border border-white/10 bg-[#101222]/65 p-7 backdrop-blur-md md:grid-cols-12 sm:p-10">
            <div className="md:col-span-5">
              <h2 className="mt-1 font-display text-4xl font-extrabold uppercase leading-none tracking-wide text-white sm:text-5xl">
                ІСТОРІЯ RENTIFY
              </h2>
            </div>

            <div className="space-y-3 text-sm leading-relaxed text-slate-300 md:col-span-7">
              <p>
                Навіщо витрачати десятки тисяч гривень на нову консоль, VR-шолом, директ-драйв кермо
                чи FPV-дрон заради вікенду з друзями або тестового заїзду? Rentify відкриває доступ
                до флагманських девайсів для геймінгу, стрімінгу й екшн-зйомок за чесною добовою
                ставкою.
              </p>
              <p className="text-slate-400">
                Кожен комплект перевіряється, оновлюється та повністю заряджається перед видачею, а
                статус у каталозі синхронізується в реальному часі — бронюй потрібний сетап за пару
                кліків без дзвінків і очікування.
              </p>
            </div>
          </div>
        </section>
      </RevealOnScroll>

      <RevealOnScroll>
        <section className="rounded-2xl border border-white/10 bg-[#101222]/65 p-7 backdrop-blur-md sm:p-10">
          <div className="border-b border-white/10 pb-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-violet-400">
              Три прості кроки
            </p>
            <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
              ЯК ПРАЦЮЄ ОРЕНДА
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <RevealOnScroll key={step.num} delay={index * 120}>
                <div className="group relative rounded-xl border border-transparent p-4 transition duration-300 hover:border-white/10 hover:bg-white/[0.02]">
                  <span className="font-display text-6xl font-extrabold leading-none text-white/10 transition duration-300 group-hover:text-[#B8FF29]/45">
                    {step.num}
                  </span>
                  <h3 className="-mt-3 flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-wide text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B8FF29] shadow-[0_0_8px_#B8FF29]" />
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{step.text}</p>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </section>
      </RevealOnScroll>

      <section className="space-y-14">
        <RevealOnScroll className="text-center">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
            ОДНА МЕТА — <span className="text-[#B8FF29]">МАКСИМУМ FPS</span>
          </h2>
        </RevealOnScroll>

        <RevealOnScroll direction="left">
          <div className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-white/10 bg-[#101222]/55 p-7 backdrop-blur-md md:grid-cols-12 sm:p-10">
            <div className="space-y-3 md:col-span-7">
              <h3 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
                ТЕСТУЙ ТОП-ЗАЛІЗО І ЕКОНОМ ДО <span className="text-[#B8FF29]">5X БЮДЖЕТУ</span>
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                Не заморожуй бюджет у купівлі дорогої консолі, VR-гарнітури Meta Quest чи кокпіту
                Fanatec і Moza. Орендуй флагмани на вихідні, турнір із друзями або спробуй девайс у
                справі перед власною покупкою.
              </p>
            </div>
            <div className="md:col-span-5">
              <FeatureCube3D />
            </div>
          </div>
        </RevealOnScroll>

        <RevealOnScroll direction="right">
          <div className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-white/10 bg-[#101222]/55 p-7 backdrop-blur-md md:grid-cols-12 sm:p-10">
            <div className="order-2 md:order-1 md:col-span-5">
              <FeatureCrystalSphere3D />
            </div>
            <div className="order-1 space-y-3 md:order-2 md:col-span-7">
              <h3 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
                ЖИВИЙ СТАТУС ПАРКУ І <span className="text-cyan-300">ТОЧНИЙ КОНТРОЛЬ ДАТ</span>
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                Жодних накладок чи подвійних бронювань перед вечірнім стрімом або виїздом на
                локацію. Статус кожної консолі, дрона DJI чи станції EcoFlow оновлюється в реальному
                часі — ти бачиш, що вільно просто зараз.
              </p>
            </div>
          </div>
        </RevealOnScroll>

        <RevealOnScroll direction="left">
          <div className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-white/10 bg-[#101222]/55 p-7 backdrop-blur-md md:grid-cols-12 sm:p-10">
            <div className="space-y-3 md:col-span-7">
              <h3 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
                ПОВНИЙ ЗАРЯД І ГОТОВНІСТЬ <span className="text-fuchsia-400">З ПЕРШОЇ ХВИЛИНИ</span>
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                Геймпади, VR-контролери, акумулятори дронів DJI, камери Insta360 та станції EcoFlow
                і Proove видаються зарядженими на 100% і з повним комплектом кабелів. Просто вмикай
                і поринай у гру чи ефір.
              </p>
            </div>
            <div className="md:col-span-5">
              <FeatureHexRing3D />
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <RevealOnScroll direction="scale">
        <section className="space-y-8 rounded-2xl border border-white/10 bg-[#101222]/80 p-6 backdrop-blur-xl sm:p-10">
          <ParkAnalyticsChartVisual
            availablePct={stats.availablePct}
            rentedPct={stats.rentedPct}
            maintenancePct={stats.maintenancePct}
            availableCount={stats.available}
            rentedCount={stats.rented}
            maintenanceCount={stats.maintenance}
            totalCount={stats.total}
          />

          <div className="grid grid-cols-2 gap-x-8 gap-y-6 border-t border-white/10 pt-7 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Усього в парку
              </p>
              <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                {stats.total}
                <span className="ml-1.5 text-sm font-bold uppercase tracking-wider text-slate-500">
                  од.
                </span>
              </p>
            </div>

            <div className="space-y-1 lg:border-l lg:border-white/10 lg:pl-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Готово до видачі
              </p>
              <p className="font-display text-3xl font-extrabold text-[#B8FF29] tabular-nums">
                {stats.available}
                <span className="ml-1.5 text-sm font-bold uppercase tracking-wider text-[#B8FF29]/60">
                  од.
                </span>
              </p>
            </div>

            <div className="space-y-1 lg:border-l lg:border-white/10 lg:pl-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Категорій девайсів
              </p>
              <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                {categories.length}
              </p>
            </div>

            <div className="space-y-1 lg:border-l lg:border-white/10 lg:pl-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Старт ціни / доба
              </p>
              <p className="font-display text-3xl font-extrabold text-cyan-300 tabular-nums">
                {stats.minPrice > 0 ? `${stats.minPrice} ₴` : '—'}
              </p>
            </div>
          </div>
        </section>
      </RevealOnScroll>

      <section id="equipment-grid" className="scroll-mt-24 space-y-6">
        <RevealOnScroll>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide text-white sm:text-5xl">
                КАТАЛОГ ДЕВАЙСІВ
              </h2>
            </div>
            <span className="w-fit rounded-sm border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
              Показано: <strong className="text-[#B8FF29]">{filteredEquipment.length}</strong> з{' '}
              {allItems.length}
            </span>
          </div>
        </RevealOnScroll>

        <RevealOnScroll>
          <CatalogFilters
            categories={categories}
            filters={filters}
            onChange={setFilters}
            onReset={handleResetFilters}
            dateWarning={dateFilterWarning}
            priceWarning={priceFilterWarning}
          />
        </RevealOnScroll>

        {bookingBanner && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#B8FF29]/45 bg-[#B8FF29]/10 px-4 py-3 text-sm text-[#B8FF29] shadow-[0_0_24px_rgba(184,255,41,0.12)]">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{bookingBanner.message}</span>
            </div>
            <div className="flex items-center gap-3">
              {bookingBanner.equipmentId && (
                <Link
                  to={`/equipment/${bookingBanner.equipmentId}`}
                  className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider underline underline-offset-4 transition hover:opacity-80"
                >
                  Картка девайсу
                </Link>
              )}
              <button
                type="button"
                onClick={() => setBookingBanner(null)}
                aria-label="Закрити сповіщення"
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#B8FF29]/30 text-[#B8FF29] transition hover:bg-[#B8FF29]/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 animate-pulse rounded-xl border border-white/10 bg-[#121426]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
            Помилка завантаження каталогу: {error}
          </div>
        ) : filteredEquipment.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#101222]/60 p-14 text-center">
            <p className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              {allItems.length === 0
                ? 'Каталог поки порожній'
                : 'За обраними фільтрами нічого не знайдено'}
            </p>
            <p className="mt-2 text-sm text-slate-400">
              {allItems.length === 0
                ? 'Додайте першу позицію через панель управління.'
                : 'Спробуйте змінити пошуковий запит, діапазон цін, категорію, статус або дати оренди.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[#B8FF29]/50 bg-[#B8FF29]/10 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#B8FF29] transition hover:bg-[#B8FF29] hover:text-[#080910]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Скинути фільтри
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEquipment.map((item, idx) => (
              <RevealOnScroll key={item.id} delay={(idx % 3) * 90}>
                <EquipmentCatalogCard
                  item={item}
                  dateQuery={dateQuery}
                  onBook={setSelectedEquipment}
                  onFindAlternatives={setAlternativesTarget}
                />
              </RevealOnScroll>
            ))}
          </div>
        )}
      </section>

      <RevealOnScroll>
        <section className="space-y-4">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.26em] text-slate-400">
            Топові бренди геймінгу, VR, екшн-зйомки та енергії
          </p>
          <BrandMarquee />
        </section>
      </RevealOnScroll>

      {selectedEquipment && (
        <BookingModal
          equipment={selectedEquipment}
          initialStartDate={filters.startDate}
          initialEndDate={filters.endDate}
          onClose={() => setSelectedEquipment(null)}
          onSuccess={handleBookingSuccess}
        />
      )}

      {alternativesTarget && (
        <AlternativesModal
          targetEquipment={alternativesTarget}
          startDate={hasValidDateRange ? filters.startDate : ''}
          endDate={hasValidDateRange ? filters.endDate : ''}
          onClose={() => setAlternativesTarget(null)}
          onSelectAlternative={handleSelectAlternative}
        />
      )}
    </div>
  );
};

export default CatalogPage;
