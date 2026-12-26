import { useState } from 'react';
import { Box, Camera, Cpu, Gamepad2, Sparkles, Zap } from 'lucide-react';

const PARTNER_BRANDS = [
  { name: 'Meta Quest', logo: '/brands/meta-quest.svg' },
  { name: 'EcoFlow', logo: '/brands/ecoflow.svg' },
  { name: 'Nintendo', logo: '/brands/nintendo.svg' },
  { name: 'Sony PlayStation', logo: '/brands/sony-playstation.svg' },
  { name: 'Moza', logo: '/brands/moza.svg' },
  { name: 'NVIDIA RTX', logo: '/brands/nvidia-rtx.svg' },
  { name: 'Insta360', logo: '/brands/insta-360.svg' },
  { name: 'Logitech', logo: '/brands/logitech.svg' },
  { name: 'Proove', logo: '/brands/proove.svg' },
  { name: 'Hator', logo: '/brands/hator.svg' },
  { name: 'Fanatec', logo: '/brands/fanatec.svg' },
  { name: 'DJI', logo: '/brands/dji.svg' },
  { name: 'Xbox', logo: '/brands/xbox.svg' },
  { name: 'Steam Machine', logo: '/brands/steam-machine.svg' },
];

export const STATUS_CONFIG = {
  AVAILABLE: {
    label: 'Доступно',
    badge: 'border-[#B8FF29]/60 bg-[#080910]/90 text-[#B8FF29] shadow-[0_4px_16px_rgba(0,0,0,0.5)]',
    dot: 'bg-[#B8FF29] shadow-[0_0_8px_#B8FF29]',
  },
  RENTED: {
    label: 'В оренді',
    badge: 'border-amber-400/60 bg-[#080910]/90 text-amber-300 shadow-[0_4px_16px_rgba(0,0,0,0.5)]',
    dot: 'bg-amber-300 shadow-[0_0_8px_#fcd34d]',
  },
  MAINTENANCE: {
    label: 'На обслуговуванні',
    badge:
      'border-fuchsia-400/60 bg-[#080910]/90 text-fuchsia-300 shadow-[0_4px_16px_rgba(0,0,0,0.5)]',
    dot: 'bg-fuchsia-300 shadow-[0_0_8px_#f0abfc]',
  },
};

export const StatusBadge = ({ status, className = '' }) => {
  const meta = STATUS_CONFIG[status] || {
    label: status,
    badge: 'border-white/30 bg-[#080910]/90 text-white',
  };

  return (
    <span
      className={`inline-flex w-44 items-center justify-center whitespace-nowrap rounded-sm border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] backdrop-blur-md ${meta.badge} ${className}`}
    >
      {meta.label}
    </span>
  );
};

export const HeroCyberShowcase = () => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 18;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -18;
    setTilt({ x, y });
  };

  const handleMouseLeave = () => setTilt({ x: 0, y: 0 });

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex min-h-[290px] w-full items-center justify-center sm:min-h-[340px]"
    >
      <div className="animate-pulse-slow pointer-events-none absolute h-64 w-64 rounded-full bg-gradient-to-tr from-cyan-400/40 via-violet-500/45 to-fuchsia-500/40 blur-[65px]" />

      <div
        style={{
          transform: `perspective(900px) rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
        }}
        className="relative z-10 transition-transform duration-200 ease-out"
      >
        <svg
          viewBox="0 0 380 340"
          className="animate-float h-64 w-72 drop-shadow-[0_0_38px_rgba(139,92,246,0.55)] sm:h-80 sm:w-96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              id="heroLiquid"
              x1="30"
              y1="30"
              x2="350"
              y2="310"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.85" />
              <stop offset="48%" stopColor="#7C3AED" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient
              id="heroGlassTop"
              x1="110"
              y1="60"
              x2="270"
              y2="165"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#818CF8" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#F472B6" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient
              id="heroGlassLeft"
              x1="95"
              y1="118"
              x2="190"
              y2="275"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#1E1B4B" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient
              id="heroGlassRight"
              x1="190"
              y1="118"
              x2="285"
              y2="275"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#170E2E" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient
              id="heroOrbit"
              x1="20"
              y1="170"
              x2="360"
              y2="170"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#B8FF29" />
              <stop offset="50%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#F472B6" />
            </linearGradient>
          </defs>

          <path
            d="M78 142C66 86 126 38 196 44C266 50 326 102 312 168C298 234 246 286 176 282C106 278 90 198 78 142Z"
            fill="url(#heroLiquid)"
            fillOpacity="0.22"
            stroke="url(#heroOrbit)"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />

          <ellipse
            cx="190"
            cy="170"
            rx="162"
            ry="56"
            transform="rotate(-18 190 170)"
            stroke="url(#heroOrbit)"
            strokeWidth="1.8"
            strokeDasharray="10 8"
            strokeOpacity="0.7"
          />
          <ellipse
            cx="190"
            cy="170"
            rx="145"
            ry="48"
            transform="rotate(20 190 170)"
            stroke="#A78BFA"
            strokeWidth="1.2"
            strokeOpacity="0.45"
          />

          <path
            d="M95 148L32 108L56 154L22 174L72 192L95 178Z"
            fill="#22D3EE"
            fillOpacity="0.22"
            stroke="#22D3EE"
            strokeWidth="1.4"
          />
          <path
            d="M285 148L348 108L324 154L358 174L308 192L285 178Z"
            fill="#E879F9"
            fillOpacity="0.22"
            stroke="#E879F9"
            strokeWidth="1.4"
          />

          <polygon
            points="190,62 282,115 190,168 98,115"
            fill="url(#heroGlassTop)"
            stroke="#FFFFFF"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />
          <polygon
            points="98,115 190,168 190,274 98,221"
            fill="url(#heroGlassLeft)"
            stroke="#22D3EE"
            strokeOpacity="0.75"
            strokeWidth="1.5"
          />
          <polygon
            points="282,115 190,168 190,274 282,221"
            fill="url(#heroGlassRight)"
            stroke="#E879F9"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />

          <polygon
            points="190,104 238,132 190,160 142,132"
            fill="#B8FF29"
            fillOpacity="0.32"
            stroke="#B8FF29"
            strokeWidth="1.6"
          />
          <circle
            cx="190"
            cy="195"
            r="24"
            fill="#0B0D18"
            fillOpacity="0.75"
            stroke="#B8FF29"
            strokeWidth="2"
          />
          <circle
            cx="190"
            cy="195"
            r="13"
            fill="#B8FF29"
            fillOpacity="0.25"
            stroke="#22D3EE"
            strokeWidth="1.5"
          />
          <circle cx="190" cy="195" r="5" fill="#B8FF29" />

          <circle cx="190" cy="62" r="4.5" fill="#B8FF29" />
          <circle cx="282" cy="115" r="4" fill="#E879F9" />
          <circle cx="98" cy="115" r="4" fill="#22D3EE" />
          <circle cx="190" cy="274" r="4.5" fill="#B8FF29" />
          <circle cx="52" cy="112" r="3" fill="#B8FF29" />
          <circle cx="332" cy="126" r="3" fill="#22D3EE" />
        </svg>
      </div>
    </div>
  );
};

export const HolographicStoryBanner = () => (
  <div className="relative h-48 w-full overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-r from-[#22D3EE] via-[#8B5CF6] to-[#EC4899] shadow-[0_18px_60px_rgba(139,92,246,0.35)] sm:h-64">
    <div className="animate-shimmer pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_20%,rgba(255,255,255,0.28)_50%,transparent_80%)] bg-[length:200%_100%]" />
    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(8,9,16,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(8,9,16,0.12)_1px,transparent_1px)] bg-[length:32px_32px]" />

    <svg
      viewBox="0 0 900 260"
      className="relative z-10 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="bannerBody"
          x1="330"
          y1="30"
          x2="570"
          y2="230"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <radialGradient id="lensGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#B8FF29" />
          <stop offset="45%" stopColor="#22D3EE" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path d="M0 190 L260 140" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.5" />
      <path d="M900 70 L640 120" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.5" />
      <circle
        cx="450"
        cy="130"
        r="108"
        stroke="#FFFFFF"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="8 6"
      />
      <circle cx="450" cy="130" r="142" stroke="#080910" strokeOpacity="0.2" strokeWidth="2" />

      <path
        d="M270 112 L360 94 L350 154 L250 146 Z"
        fill="#0B0D18"
        fillOpacity="0.85"
        stroke="#B8FF29"
        strokeWidth="2"
      />
      <path
        d="M630 112 L540 94 L550 154 L650 146 Z"
        fill="#0B0D18"
        fillOpacity="0.85"
        stroke="#22D3EE"
        strokeWidth="2"
      />

      <rect
        x="360"
        y="66"
        width="180"
        height="128"
        rx="18"
        fill="url(#bannerBody)"
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="2.5"
      />
      <rect
        x="405"
        y="46"
        width="90"
        height="22"
        rx="6"
        fill="#0B0D18"
        stroke="#B8FF29"
        strokeWidth="2"
      />

      <circle cx="450" cy="130" r="48" fill="#06070D" stroke="#22D3EE" strokeWidth="3" />
      <circle cx="450" cy="130" r="34" fill="url(#lensGlow)" />
      <circle cx="450" cy="130" r="14" fill="#080910" stroke="#B8FF29" strokeWidth="2.5" />
      <circle cx="456" cy="124" r="4" fill="#FFFFFF" />

      <path d="M384 96 L150 220" stroke="#B8FF29" strokeOpacity="0.6" strokeWidth="2.5" />
      <path d="M516 96 L750 220" stroke="#22D3EE" strokeOpacity="0.6" strokeWidth="2.5" />
      <circle cx="384" cy="96" r="5" fill="#B8FF29" />
      <circle cx="516" cy="96" r="5" fill="#22D3EE" />
    </svg>

    <div className="absolute left-5 top-4 z-20 rounded-sm bg-[#080910]/70 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#B8FF29] backdrop-blur-md">
      GAMING • VR • SIMRACING • DRONES
    </div>
    <div className="absolute bottom-4 right-5 z-20 rounded-sm bg-[#080910]/70 px-3 py-1 font-display text-sm font-extrabold uppercase tracking-[0.18em] text-white backdrop-blur-md">
      PLAY • STREAM • CREATE // 2026
    </div>
  </div>
);

export const FeatureCube3D = () => (
  <div className="relative flex items-center justify-center py-4">
    <div className="pointer-events-none absolute h-44 w-44 rounded-full bg-violet-500/35 blur-[55px]" />
    <div className="animate-float relative flex items-center gap-2">
      <div className="flex flex-col items-end font-display font-extrabold leading-none">
        <span className="text-xl text-cyan-300/80">2X</span>
        <span className="text-3xl text-violet-300">3X</span>
        <span className="text-5xl text-[#B8FF29] drop-shadow-[0_0_16px_rgba(184,255,41,0.7)]">
          5X
        </span>
      </div>
      <svg
        viewBox="0 0 220 220"
        className="h-44 w-44 drop-shadow-[0_0_28px_rgba(139,92,246,0.65)] sm:h-52 sm:w-52"
        fill="none"
      >
        <defs>
          <linearGradient
            id="fCubeTop"
            x1="30"
            y1="20"
            x2="190"
            y2="110"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="50%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#F472B6" />
          </linearGradient>
          <linearGradient
            id="fCubeLeft"
            x1="40"
            y1="75"
            x2="115"
            y2="200"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#312E81" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient
            id="fCubeRight"
            x1="115"
            y1="75"
            x2="190"
            y2="200"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#C084FC" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#4C1D95" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <polygon
          points="110,22 188,68 110,114 32,68"
          fill="url(#fCubeTop)"
          fillOpacity="0.9"
          stroke="#FFFFFF"
          strokeOpacity="0.8"
          strokeWidth="1.5"
        />
        <polygon
          points="32,68 110,114 110,198 32,152"
          fill="url(#fCubeLeft)"
          stroke="#22D3EE"
          strokeWidth="1.5"
        />
        <polygon
          points="188,68 110,114 110,198 188,152"
          fill="url(#fCubeRight)"
          stroke="#F472B6"
          strokeWidth="1.5"
        />
        <line
          x1="110"
          y1="22"
          x2="110"
          y2="198"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeDasharray="4 4"
        />
        <polygon
          points="110,60 150,84 110,108 70,84"
          fill="#B8FF29"
          fillOpacity="0.35"
          stroke="#B8FF29"
          strokeWidth="1.4"
        />
        <polygon points="70,84 110,108 110,156 70,132" fill="#22D3EE" fillOpacity="0.25" />
        <polygon points="150,84 110,108 110,156 150,132" fill="#EC4899" fillOpacity="0.3" />
      </svg>
    </div>
  </div>
);

export const FeatureCrystalSphere3D = () => (
  <div className="relative flex items-center justify-center py-4">
    <div className="pointer-events-none absolute h-48 w-48 rounded-full bg-cyan-400/35 blur-[60px]" />
    <svg
      viewBox="0 0 240 240"
      className="animate-float-slow relative h-48 w-48 drop-shadow-[0_0_32px_rgba(34,211,238,0.6)] sm:h-56 sm:w-56"
      fill="none"
    >
      <defs>
        <radialGradient id="sphereBase" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="30%" stopColor="#67E8F9" />
          <stop offset="65%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </radialGradient>
      </defs>
      <circle
        cx="120"
        cy="120"
        r="82"
        fill="url(#sphereBase)"
        stroke="#E0F2FE"
        strokeOpacity="0.65"
        strokeWidth="1.5"
      />
      <polygon
        points="120,38 178,72 156,122 84,122 62,72"
        fill="#FFFFFF"
        fillOpacity="0.16"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <polygon
        points="84,122 156,122 174,172 120,202 66,172"
        fill="#312E81"
        fillOpacity="0.35"
        stroke="#67E8F9"
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <polygon
        points="120,38 156,122 120,202 84,122"
        fill="#E879F9"
        fillOpacity="0.22"
        stroke="#FFFFFF"
        strokeOpacity="0.5"
        strokeWidth="1"
      />
      <line
        x1="38"
        y1="120"
        x2="202"
        y2="120"
        stroke="#B8FF29"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <ellipse
        cx="120"
        cy="120"
        rx="106"
        ry="28"
        transform="rotate(-22 120 120)"
        stroke="#B8FF29"
        strokeOpacity="0.75"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      <circle cx="192" cy="86" r="5" fill="#B8FF29" />
    </svg>
  </div>
);

export const FeatureHexRing3D = () => (
  <div className="relative flex items-center justify-center py-4">
    <div className="pointer-events-none absolute h-44 w-44 rounded-full bg-fuchsia-500/35 blur-[55px]" />
    <svg
      viewBox="0 0 240 240"
      className="animate-float relative h-48 w-48 drop-shadow-[0_0_30px_rgba(232,121,249,0.55)] sm:h-56 sm:w-56"
      fill="none"
    >
      <defs>
        <linearGradient
          id="hexOuter"
          x1="30"
          y1="30"
          x2="210"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient
          id="hexInner"
          x1="60"
          y1="60"
          x2="180"
          y2="180"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0B0D18" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
      </defs>
      <polygon
        points="128,28 206,72 206,162 128,208 50,162 50,72"
        fill="#312E81"
        stroke="#67E8F9"
        strokeOpacity="0.6"
        strokeWidth="1.5"
      />
      <polygon
        points="114,34 192,78 192,168 114,214 36,168 36,78"
        fill="url(#hexOuter)"
        fillOpacity="0.92"
        stroke="#FFFFFF"
        strokeOpacity="0.8"
        strokeWidth="1.8"
      />
      <polygon
        points="114,72 158,98 158,150 114,176 70,150 70,98"
        fill="url(#hexInner)"
        stroke="#B8FF29"
        strokeWidth="2.2"
      />
      <polygon
        points="114,96 138,110 138,138 114,152 90,138 90,110"
        fill="#B8FF29"
        fillOpacity="0.2"
        stroke="#22D3EE"
        strokeWidth="1.2"
      />
      <circle cx="114" cy="124" r="6" fill="#B8FF29" />
    </svg>
  </div>
);

export const ParkAnalyticsChartVisual = ({
  availablePct = 0,
  rentedPct = 0,
  maintenancePct = 0,
  availableCount,
  rentedCount,
  maintenanceCount,
  totalCount,
}) => {
  const [hoveredKey, setHoveredKey] = useState(null);

  const hasCounts =
    typeof availableCount === 'number' &&
    typeof rentedCount === 'number' &&
    typeof maintenanceCount === 'number';

  const resolvedTotal = hasCounts
    ? typeof totalCount === 'number'
      ? totalCount
      : availableCount + rentedCount + maintenanceCount
    : 0;

  const baseSegments = [
    {
      key: 'AVAILABLE',
      label: 'Доступно',
      shortLabel: 'Доступно',
      pct: Math.max(0, Number(availablePct) || 0),
      count: hasCounts ? availableCount : null,
      rawValue: hasCounts ? Math.max(0, availableCount) : Math.max(0, Number(availablePct) || 0),
      color: '#B8FF29',
      glow: 'rgba(184, 255, 41, 0.45)',
      textClass: 'text-[#B8FF29]',
      barClass: 'bg-[#B8FF29]',
    },
    {
      key: 'RENTED',
      label: 'В оренді',
      shortLabel: 'В оренді',
      pct: Math.max(0, Number(rentedPct) || 0),
      count: hasCounts ? rentedCount : null,
      rawValue: hasCounts ? Math.max(0, rentedCount) : Math.max(0, Number(rentedPct) || 0),
      color: '#FBBF24',
      glow: 'rgba(251, 191, 36, 0.45)',
      textClass: 'text-amber-300',
      barClass: 'bg-amber-400',
    },
    {
      key: 'MAINTENANCE',
      label: 'На обслуговуванні',
      shortLabel: 'Сервіс',
      pct: Math.max(0, Number(maintenancePct) || 0),
      count: hasCounts ? maintenanceCount : null,
      rawValue: hasCounts
        ? Math.max(0, maintenanceCount)
        : Math.max(0, Number(maintenancePct) || 0),
      color: '#E879F9',
      glow: 'rgba(232, 121, 249, 0.45)',
      textClass: 'text-fuchsia-300',
      barClass: 'bg-fuchsia-400',
    },
  ];

  const totalWeight = baseSegments.reduce((sum, seg) => sum + seg.rawValue, 0);
  const isEmpty = totalWeight <= 0;
  const nonZeroSegments = baseSegments.filter((seg) => seg.rawValue > 0);

  const radius = 80;
  const circumference = 2 * Math.PI * radius;

  const minRawLen =
    nonZeroSegments.length > 0
      ? Math.min(...nonZeroSegments.map((seg) => (seg.rawValue / totalWeight) * circumference))
      : 0;
  const gapPx = nonZeroSegments.length > 1 ? Math.min(5, minRawLen * 0.35) : 0;

  const arcs = nonZeroSegments.reduce((acc, seg) => {
    const prevEnd = acc.length > 0 ? acc[acc.length - 1].rawEnd : 0;
    const rawLen = (seg.rawValue / totalWeight) * circumference;
    const dashLen = Math.max(0, rawLen - gapPx);
    const offset = -(prevEnd + gapPx / 2);

    acc.push({
      ...seg,
      rawEnd: prevEnd + rawLen,
      dashLen,
      offset,
    });
    return acc;
  }, []);

  const activeSegment = baseSegments.find((seg) => seg.key === hoveredKey) || baseSegments[0];

  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        <div className="space-y-2">
          <h3 className="font-display text-4xl font-extrabold uppercase leading-none tracking-wide text-white sm:text-5xl">
            Аналітика парку
          </h3>
          <p className="max-w-lg text-sm leading-relaxed text-slate-400">
            Актуальна доступність техніки для бронювання та пропорції девайсів за статусами.
          </p>
        </div>

        <div className="space-y-1.5" onMouseLeave={() => setHoveredKey(null)}>
          {baseSegments.map((seg) => {
            const isDimmed = hoveredKey !== null && hoveredKey !== seg.key;
            const isActive = hoveredKey === seg.key;
            const barWidth = totalWeight > 0 ? (seg.rawValue / totalWeight) * 100 : 0;

            return (
              <button
                key={seg.key}
                type="button"
                onMouseEnter={() => !isEmpty && setHoveredKey(seg.key)}
                onFocus={() => !isEmpty && setHoveredKey(seg.key)}
                onBlur={() => setHoveredKey(null)}
                className={`group -mx-3 block w-[calc(100%+1.5rem)] rounded-lg px-3 py-2.5 text-left transition duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/30 ${
                  isEmpty ? 'cursor-default' : 'cursor-pointer'
                } ${isActive ? 'bg-white/[0.04]' : !isEmpty ? 'hover:bg-white/[0.03]' : ''} ${
                  isDimmed ? 'opacity-45' : 'opacity-100'
                }`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span
                    className={`text-xs font-bold uppercase tracking-[0.16em] transition-colors ${
                      isActive ? seg.textClass : 'text-slate-200 group-hover:text-white'
                    }`}
                  >
                    {seg.label}
                  </span>

                  <div className="flex items-baseline gap-3 tabular-nums">
                    {seg.count !== null && (
                      <span className="text-xs font-medium text-slate-500">{seg.count} од.</span>
                    )}
                    <span
                      className={`font-display text-2xl font-extrabold leading-none ${seg.textClass}`}
                    >
                      {isEmpty ? '0' : seg.pct}%
                    </span>
                  </div>
                </div>

                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    style={{ width: `${barWidth}%` }}
                    className={`h-full rounded-full transition-all duration-700 ${seg.barClass}`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-center lg:col-span-5 lg:justify-end">
        <div
          className="relative h-52 w-52 shrink-0 sm:h-60 sm:w-60"
          onMouseLeave={() => setHoveredKey(null)}
        >
          <svg
            viewBox="0 0 220 220"
            className="h-full w-full -rotate-90 overflow-visible"
            fill="none"
            role="img"
            aria-label={
              isEmpty
                ? 'Парк порожній'
                : `Розподіл парку: доступно ${baseSegments[0].pct}%, в оренді ${baseSegments[1].pct}%, на обслуговуванні ${baseSegments[2].pct}%`
            }
          >
            <circle cx="110" cy="110" r="96" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <circle cx="110" cy="110" r={radius} stroke="rgba(255,255,255,0.06)" strokeWidth="12" />
            <circle cx="110" cy="110" r="64" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />

            {arcs.map((arc) => {
              const isDimmed = hoveredKey !== null && hoveredKey !== arc.key;
              const isActive = hoveredKey === arc.key;

              return (
                <circle
                  key={arc.key}
                  cx="110"
                  cy="110"
                  r={radius}
                  stroke={arc.color}
                  strokeWidth={isActive ? 16 : 12}
                  strokeLinecap="butt"
                  strokeDasharray={`${arc.dashLen} ${circumference}`}
                  strokeDashoffset={arc.offset}
                  onMouseEnter={() => setHoveredKey(arc.key)}
                  className="cursor-pointer"
                  style={{
                    opacity: isDimmed ? 0.25 : 1,
                    filter: isActive ? `drop-shadow(0 0 10px ${arc.glow})` : 'none',
                    transition:
                      'stroke-dasharray 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke-width 200ms ease, opacity 200ms ease, filter 200ms ease',
                  }}
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            {isEmpty ? (
              <>
                <span className="font-display text-5xl font-extrabold leading-none text-slate-500">
                  —
                </span>
                <span className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                  Немає даних
                </span>
              </>
            ) : (
              <>
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.2em] transition-colors duration-200 ${activeSegment.textClass}`}
                >
                  {activeSegment.shortLabel}
                </span>
                <span className="mt-1 font-display text-5xl font-extrabold leading-none tracking-tight text-white tabular-nums sm:text-[56px]">
                  {activeSegment.pct}%
                </span>
                {activeSegment.count !== null && (
                  <span className="mt-1.5 text-[11px] font-medium text-slate-400 tabular-nums">
                    {activeSegment.count} з {resolvedTotal} од.
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const resolveIconType = (name = '', categoryName = '') => {
  const text = `${name} ${categoryName}`.toLowerCase();

  if (
    /(консол|гейм|ігр|playstation|ps5|xbox|nintendo|steam|quest|vr|сімрейс|керм|moza|fanatec|logitech|hator|геймпад)/.test(
      text,
    )
  ) {
    return 'gamepad';
  }
  if (/(фото|відео|камер|об'єктив|дрон|fpv|стабілізатор|dji|insta|gopro|екшн)/.test(text)) {
    return 'camera';
  }
  if (/(енерг|заряд|станц|генератор|ecoflow|proove|павербанк|живлен|акумулятор)/.test(text)) {
    return 'zap';
  }
  if (/(стрім|світл|аудіо|мікрофон|led|aputure|ламп|звук|подкаст)/.test(text)) {
    return 'sparkles';
  }
  if (/(пк|комп|ноутбук|відеокарт|rtx|nvidia|монітор)/.test(text)) {
    return 'cpu';
  }
  return 'box';
};

export const EquipmentFallbackArt = ({ name, categoryName }) => {
  const iconType = resolveIconType(name, categoryName);

  const iconMap = {
    gamepad: (
      <Gamepad2 className="h-10 w-10 text-[#B8FF29] drop-shadow-[0_0_12px_rgba(184,255,41,0.8)]" />
    ),
    camera: (
      <Camera className="h-10 w-10 text-fuchsia-300 drop-shadow-[0_0_12px_rgba(232,121,249,0.8)]" />
    ),
    zap: <Zap className="h-10 w-10 text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)]" />,
    sparkles: (
      <Sparkles className="h-10 w-10 text-violet-300 drop-shadow-[0_0_12px_rgba(167,139,250,0.8)]" />
    ),
    cpu: <Cpu className="h-10 w-10 text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)]" />,
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0F1329] via-[#171235] to-[#1E102C]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.09)_1px,transparent_1px)] bg-[length:16px_16px]" />
      <div className="pointer-events-none absolute -left-8 -top-8 h-32 w-32 rounded-full bg-cyan-400/20 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-8 -right-8 h-32 w-32 rounded-full bg-fuchsia-500/25 blur-2xl" />
      <div className="relative flex flex-col items-center gap-2 transition-transform duration-500 group-hover:scale-110">
        <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] backdrop-blur-md">
          {iconMap[iconType] || <Box className="h-9 w-9 text-[#B8FF29]" />}
        </div>
        <span className="font-display text-xs font-bold uppercase tracking-[0.28em] text-white/45">
          RENTIFY GEAR
        </span>
      </div>
    </div>
  );
};

const BrandLogoSlot = ({ brand, isFailed, onFail }) => (
  <div title={brand.name} className="group flex shrink-0 items-center justify-center px-5 sm:px-8">
    <div className="flex h-10 w-32 items-center justify-center sm:h-12 sm:w-36">
      {!isFailed ? (
        <img
          src={brand.logo}
          alt={brand.name}
          decoding="async"
          draggable={false}
          onError={() => onFail(brand.name)}
          className="h-full w-full select-none object-contain object-center transition-transform duration-300 ease-out group-hover:scale-110"
        />
      ) : (
        <span className="select-none whitespace-nowrap font-display text-xl font-bold uppercase tracking-[0.2em] text-slate-200 transition-transform duration-300 ease-out group-hover:scale-110 sm:text-2xl">
          {brand.name}
        </span>
      )}
    </div>
  </div>
);

export const BrandMarquee = () => {
  const [failedLogos, setFailedLogos] = useState({});

  const handleLogoFail = (brandName) => {
    setFailedLogos((prev) => (prev[brandName] ? prev : { ...prev, [brandName]: true }));
  };

  const renderTrack = (trackKey, isDuplicate = false) => (
    <div aria-hidden={isDuplicate} className="animate-marquee flex shrink-0 items-center">
      {PARTNER_BRANDS.map((brand) => (
        <BrandLogoSlot
          key={`${trackKey}-${brand.name}`}
          brand={brand}
          isFailed={Boolean(failedLogos[brand.name])}
          onFail={handleLogoFail}
        />
      ))}
    </div>
  );

  return (
    <div className="marquee-wrapper relative flex overflow-hidden py-5">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#080910] to-transparent sm:w-28" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#080910] to-transparent sm:w-28" />

      {renderTrack('track-a', false)}
      {renderTrack('track-b', true)}
    </div>
  );
};
