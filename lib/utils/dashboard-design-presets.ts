import {
  DashboardCardStyle,
  DashboardChartStyle,
  DashboardTemplate,
} from '@/hooks/use-appearance';

export type KpiTone = 'blue' | 'emerald' | 'purple' | 'teal' | 'amber';

export interface KpiCardThemeClasses {
  card: string;
  iconBox: string;
  title: string;
  value: string;
  unit: string;
  subTile: string;
  subLabel: string;
  subValuePrimary: string;
  sparkStroke: string;
}

export interface DashboardDesignTheme {
  template: DashboardTemplate;
  cardStyle: DashboardCardStyle;
  chartStyle: DashboardChartStyle;
  isDarkSurface: boolean;
  canvasBg: string;
  radiusClass: string;
  panelClass: string;
  panelTitleClass: string;
  panelMutedClass: string;
  filterBarClass: string;
  filterInputClass: string;
  filterInactiveBtnClass: string;
  dividerClass: string;
  gridLineClass: string;
  heroBannerClass: string;
  heroTitleClass: string;
  heroSubtitleClass: string;
  quickActionBaseClass: string;
  // Hourly chart bar styling
  hourlyBarRadius: string;
  hourlyPrimaryBarClass: string;
  hourlySecondaryBarClass: string;
  hourlyShowSheen: boolean;
  hourlyShowStripes: boolean;
  hourlyBarMaxW: string;
  // Top 5 Defect horizontal bar styling
  defectTrackClass: string;
  defectBarRadius: string;
  defectShowStripes: boolean;
  getDefectBarGradient: (idx: number) => { badge: string; bar: string; glow: string };
  // Quality Trend SVG styling
  svgRftRadius: number;
  svgRejRadius: number;
  svgRftStopTop: string;
  svgRftStopBottom: string;
  svgRejStopTop: string;
  svgRejStopBottom: string;
  svgDhuStroke: string;
  svgDhuDash?: string;
  // Audit Donut styling
  donutTrackStroke: string;
  donutPassStroke: string;
  donutFailStroke: string;
  donutLinecap: 'round' | 'butt';
  getKpiCard: (tone: KpiTone) => KpiCardThemeClasses;
}

const DEFAULT_DEFECT_PALETTES = [
  {
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
    bar: 'from-rose-500 to-red-600',
    glow: 'shadow-rose-500/25',
  },
  {
    badge: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
    bar: 'from-orange-400 to-orange-600',
    glow: 'shadow-orange-500/25',
  },
  {
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
    bar: 'from-amber-400 to-amber-500',
    glow: 'shadow-amber-500/25',
  },
  {
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
    bar: 'from-blue-500 to-indigo-600',
    glow: 'shadow-blue-500/25',
  },
  {
    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
    bar: 'from-violet-500 to-purple-600',
    glow: 'shadow-violet-500/25',
  },
];

const NEON_DEFECT_PALETTES = [
  {
    badge: 'bg-rose-500/20 text-rose-400 border border-rose-500/30',
    bar: 'from-pink-500 via-rose-500 to-red-500',
    glow: 'shadow-[0_0_12px_rgba(244,63,94,0.65)]',
  },
  {
    badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    bar: 'from-amber-400 via-orange-500 to-orange-600',
    glow: 'shadow-[0_0_12px_rgba(249,115,22,0.6)]',
  },
  {
    badge: 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30',
    bar: 'from-yellow-400 to-amber-500',
    glow: 'shadow-[0_0_10px_rgba(250,204,21,0.55)]',
  },
  {
    badge: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30',
    bar: 'from-cyan-400 to-blue-500',
    glow: 'shadow-[0_0_12px_rgba(34,211,238,0.6)]',
  },
  {
    badge: 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30',
    bar: 'from-violet-400 to-fuchsia-500',
    glow: 'shadow-[0_0_12px_rgba(192,132,252,0.6)]',
  },
];

const MONO_DEFECT_PALETTES = [
  {
    badge: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
    bar: 'from-slate-800 to-slate-700 dark:from-blue-400 dark:to-blue-500',
    glow: 'shadow-none',
  },
  {
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    bar: 'from-blue-600 to-blue-500',
    glow: 'shadow-none',
  },
  {
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    bar: 'from-blue-500 to-sky-500',
    glow: 'shadow-none',
  },
  {
    badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    bar: 'from-slate-500 to-slate-400',
    glow: 'shadow-none',
  },
  {
    badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    bar: 'from-slate-400 to-slate-300',
    glow: 'shadow-none',
  },
];

export const STRIPE_OVERLAY_STYLE: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(-45deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 4px, transparent 4px, transparent 9px)',
};

export function getDashboardDesignTheme(
  template: DashboardTemplate = 'classic_executive',
  cardStyle: DashboardCardStyle = 'pastel_tint',
  chartStyle: DashboardChartStyle = 'gradient_rounded'
): DashboardDesignTheme {
  const isDarkSurface = template === 'executive_dark';
  const isGlass = template === 'soft_glass';
  const isIndustrial = template === 'industrial_pro';
  const isCleanSaas = template === 'clean_saas';
  const isAurora = template === 'aurora_vivid';

  const radiusClass = isIndustrial ? 'rounded-lg' : isGlass || isAurora ? 'rounded-2xl' : 'rounded-xl';

  // Canvas Background
  let canvasBg = 'bg-[#eff4fb] dark:bg-slate-950/70';
  if (isDarkSurface) {
    canvasBg = 'bg-[#090e1a] text-slate-100 p-2 sm:p-2.5';
  } else if (isGlass) {
    canvasBg =
      'bg-gradient-to-br from-sky-100/80 via-indigo-50/70 to-emerald-50/70 dark:from-slate-950 dark:via-indigo-950/60 dark:to-slate-950 p-1.5';
  } else if (isCleanSaas) {
    canvasBg = 'bg-[#f8fafc] dark:bg-slate-950';
  } else if (isIndustrial) {
    canvasBg = 'bg-[#eef1f5] dark:bg-slate-950';
  } else if (isAurora) {
    canvasBg = 'bg-gradient-to-br from-slate-100 via-blue-50/50 to-violet-50/50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/50';
  }

  // Main Panel Surface
  let panelClass = `bg-white dark:bg-slate-900 ${radiusClass} border border-slate-200/80 dark:border-slate-800 shadow-xs`;
  if (isDarkSurface) {
    panelClass = `bg-[#111827] ${radiusClass} border border-slate-800/90 shadow-lg shadow-black/30`;
  } else if (isGlass) {
    panelClass = `bg-white/75 dark:bg-slate-900/70 backdrop-blur-xl ${radiusClass} border border-white/80 dark:border-slate-700/60 shadow-md shadow-indigo-950/5`;
  } else if (isCleanSaas) {
    panelClass = `bg-white dark:bg-slate-900 ${radiusClass} border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)]`;
  } else if (isIndustrial) {
    panelClass = `bg-white dark:bg-slate-900 ${radiusClass} border-2 border-slate-300/90 dark:border-slate-700 shadow-none`;
  } else if (isAurora) {
    panelClass = `bg-white/95 dark:bg-slate-900/95 ${radiusClass} border border-indigo-100 dark:border-slate-800 shadow-md shadow-indigo-500/5`;
  }

  const panelTitleClass = isDarkSurface ? 'text-white' : 'text-slate-900 dark:text-white';
  const panelMutedClass = isDarkSurface ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400';

  const filterBarClass = isDarkSurface
    ? `shrink-0 bg-[#111827] ${radiusClass} border border-slate-800 shadow-md px-2.5 py-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar`
    : isGlass
      ? `shrink-0 bg-white/75 dark:bg-slate-900/70 backdrop-blur-xl ${radiusClass} border border-white/80 dark:border-slate-700/60 shadow-sm px-2.5 py-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar`
      : isIndustrial
        ? `shrink-0 bg-white dark:bg-slate-900 ${radiusClass} border-2 border-slate-300/90 dark:border-slate-700 px-2.5 py-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar`
        : `shrink-0 bg-white dark:bg-slate-900 ${radiusClass} border border-slate-200/80 dark:border-slate-800 shadow-2xs px-2.5 py-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar`;

  const filterInputClass = isDarkSurface
    ? 'px-2 py-0.5 text-[11px] font-mono font-semibold rounded-lg bg-slate-900 border border-slate-700 text-slate-200 outline-hidden focus:border-cyan-400 cursor-pointer'
    : 'px-2 py-0.5 text-[11px] font-mono font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-hidden focus:border-blue-500 cursor-pointer';

  const filterInactiveBtnClass = isDarkSurface
    ? 'text-slate-300 hover:bg-slate-800'
    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';

  const dividerClass = isDarkSurface ? 'divide-slate-800 border-slate-800' : 'divide-slate-100 dark:divide-slate-800 border-slate-100 dark:border-slate-800';
  const gridLineClass = isDarkSurface
    ? 'w-full border-t border-dashed border-slate-800'
    : isIndustrial
      ? 'w-full border-t border-slate-200 dark:border-slate-800'
      : 'w-full border-t border-dashed border-slate-200/80 dark:border-slate-800/80';

  // Bottom Hero Banner Style
  let heroBannerClass = `lg:col-span-5 relative overflow-hidden ${radiusClass} bg-gradient-to-r from-[#0b1f5c] via-[#173996] to-[#2563eb] text-white shadow-sm min-h-[68px] flex items-center`;
  let heroTitleClass = 'text-sm font-extrabold text-amber-300 tracking-tight leading-tight';
  let heroSubtitleClass = 'text-[10.5px] text-blue-100/90 font-medium mt-0.5 leading-tight truncate';

  if (isDarkSurface) {
    heroBannerClass = `lg:col-span-5 relative overflow-hidden ${radiusClass} bg-gradient-to-r from-[#0f172a] via-[#111c38] to-[#0e7490] text-white border border-cyan-500/30 shadow-lg shadow-cyan-950/50 min-h-[68px] flex items-center`;
    heroTitleClass = 'text-sm font-extrabold text-cyan-300 tracking-tight leading-tight';
    heroSubtitleClass = 'text-[10.5px] text-slate-200/90 font-medium mt-0.5 leading-tight truncate';
  } else if (isCleanSaas) {
    heroBannerClass = `lg:col-span-5 relative overflow-hidden ${radiusClass} bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border border-slate-700 shadow-xs min-h-[68px] flex items-center`;
    heroTitleClass = 'text-sm font-extrabold text-white tracking-tight leading-tight';
    heroSubtitleClass = 'text-[10.5px] text-slate-300 font-medium mt-0.5 leading-tight truncate';
  } else if (isAurora) {
    heroBannerClass = `lg:col-span-5 relative overflow-hidden ${radiusClass} bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-500/25 min-h-[68px] flex items-center`;
    heroTitleClass = 'text-sm font-extrabold text-amber-200 tracking-tight leading-tight';
    heroSubtitleClass = 'text-[10.5px] text-white/90 font-medium mt-0.5 leading-tight truncate';
  } else if (isIndustrial) {
    heroBannerClass = `lg:col-span-5 relative overflow-hidden ${radiusClass} bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 text-white border-2 border-slate-700 min-h-[68px] flex items-center`;
    heroTitleClass = 'text-sm font-extrabold font-mono text-amber-400 tracking-tight leading-tight uppercase';
    heroSubtitleClass = 'text-[10.5px] text-slate-300 font-mono mt-0.5 leading-tight truncate';
  }

  const quickActionBaseClass = isIndustrial
    ? 'w-full px-2.5 py-1.5 rounded-md'
    : isGlass || chartStyle === 'pill_capsule'
      ? 'w-full px-3 py-1.5 rounded-full'
      : 'w-full px-2.5 py-1.5 rounded-lg';

  // Chart & Bar Styles
  let hourlyBarRadius = 'rounded-t-md';
  let hourlyPrimaryBarClass = 'bg-gradient-to-b from-[#258eff] to-[#1565d8] shadow-xs shadow-blue-600/15';
  let hourlySecondaryBarClass = 'bg-gradient-to-b from-[#2bd473] to-[#16a34a] shadow-xs shadow-emerald-600/15';
  let hourlyShowSheen = true;
  let hourlyShowStripes = false;
  let hourlyBarMaxW = 'max-w-[38px]';

  let defectTrackClass = isDarkSurface
    ? 'w-full h-2 rounded-full bg-slate-800 overflow-hidden'
    : 'w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden';
  let defectBarRadius = 'rounded-full';
  let defectShowStripes = false;
  let defectPaletteList = DEFAULT_DEFECT_PALETTES;

  let svgRftRadius = 4;
  let svgRejRadius = 3;
  let svgRftStopTop = '#3b82f6';
  let svgRftStopBottom = '#1d4ed8';
  let svgRejStopTop = '#fb7185';
  let svgRejStopBottom = '#e11d48';
  let svgDhuStroke = '#f59e0b';
  let svgDhuDash: string | undefined = undefined;

  let donutTrackStroke = isDarkSurface ? '#1e293b' : '#e2e8f0';
  let donutPassStroke = '#16a34a';
  let donutFailStroke = '#f59e0b';
  let donutLinecap: 'round' | 'butt' = 'round';

  if (chartStyle === 'pill_capsule') {
    hourlyBarRadius = 'rounded-full';
    hourlyPrimaryBarClass = 'bg-gradient-to-b from-sky-400 via-blue-500 to-indigo-600 shadow-md shadow-blue-500/30';
    hourlySecondaryBarClass = 'bg-gradient-to-b from-teal-400 via-emerald-500 to-green-600 shadow-md shadow-emerald-500/30';
    hourlyShowSheen = true;
    hourlyBarMaxW = 'max-w-[26px]';
    defectTrackClass = isDarkSurface
      ? 'w-full h-2.5 rounded-full bg-slate-800/90 p-[1px] overflow-hidden'
      : 'w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 p-[1px] overflow-hidden';
    defectBarRadius = 'rounded-full';
    svgRftRadius = 8;
    svgRejRadius = 5;
    svgRftStopTop = '#38bdf8';
    svgRftStopBottom = '#4f46e5';
    donutPassStroke = '#10b981';
  } else if (chartStyle === 'sharp_striped') {
    hourlyBarRadius = 'rounded-none border border-b-0 border-black/15';
    hourlyPrimaryBarClass = 'bg-blue-600';
    hourlySecondaryBarClass = 'bg-emerald-600';
    hourlyShowSheen = false;
    hourlyShowStripes = true;
    hourlyBarMaxW = 'max-w-[40px]';
    defectTrackClass = isDarkSurface
      ? 'w-full h-2.5 rounded-xs bg-slate-800 border border-slate-700 overflow-hidden'
      : 'w-full h-2.5 rounded-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden';
    defectBarRadius = 'rounded-none';
    defectShowStripes = true;
    svgRftRadius = 0;
    svgRejRadius = 0;
    svgRftStopTop = '#1d4ed8';
    svgRftStopBottom = '#1e3a8a';
    svgDhuDash = '4 3';
    donutLinecap = 'butt';
  } else if (chartStyle === 'neon_glow') {
    hourlyBarRadius = 'rounded-t-lg';
    hourlyPrimaryBarClass =
      'bg-gradient-to-b from-cyan-400 via-sky-500 to-blue-600 shadow-[0_0_16px_rgba(56,189,248,0.55)]';
    hourlySecondaryBarClass =
      'bg-gradient-to-b from-emerald-300 via-emerald-500 to-teal-600 shadow-[0_0_16px_rgba(52,211,153,0.55)]';
    hourlyShowSheen = true;
    hourlyBarMaxW = 'max-w-[34px]';
    defectTrackClass = isDarkSurface
      ? 'w-full h-2 rounded-full bg-slate-900 border border-slate-700/80 overflow-hidden'
      : 'w-full h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden';
    defectPaletteList = NEON_DEFECT_PALETTES;
    svgRftRadius = 5;
    svgRejRadius = 4;
    svgRftStopTop = '#22d3ee';
    svgRftStopBottom = '#2563eb';
    svgRejStopTop = '#f472b6';
    svgRejStopBottom = '#e11d48';
    svgDhuStroke = '#facc15';
    donutPassStroke = '#22d3ee';
    donutFailStroke = '#f43f5e';
  } else if (chartStyle === 'minimal_monochrome') {
    hourlyBarRadius = 'rounded-t-sm';
    hourlyPrimaryBarClass = isDarkSurface
      ? 'bg-slate-200 shadow-none'
      : 'bg-slate-800 dark:bg-slate-200 shadow-none';
    hourlySecondaryBarClass = 'bg-blue-500/80 dark:bg-blue-400/85 shadow-none';
    hourlyShowSheen = false;
    hourlyBarMaxW = 'max-w-[30px]';
    defectTrackClass = isDarkSurface
      ? 'w-full h-1.5 rounded-full bg-slate-800 overflow-hidden'
      : 'w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden';
    defectPaletteList = MONO_DEFECT_PALETTES;
    svgRftRadius = 2;
    svgRejRadius = 2;
    svgRftStopTop = '#334155';
    svgRftStopBottom = '#0f172a';
    svgRejStopTop = '#94a3b8';
    svgRejStopBottom = '#64748b';
    svgDhuStroke = '#2563eb';
    donutPassStroke = '#2563eb';
    donutFailStroke = '#94a3b8';
  }

  // KPI Card Styling Matrix
  const getKpiCard = (tone: KpiTone): KpiCardThemeClasses => {
    const toneTokens: Record<
      KpiTone,
      {
        pastelBg: string;
        pastelBorder: string;
        iconBg: string;
        topBorder: string;
        leftBorder: string;
        solidGrad: string;
        subBorder: string;
        accentText: string;
        darkAccentText: string;
        spark: string;
      }
    > = {
      blue: {
        pastelBg: 'bg-gradient-to-br from-[#e7f1ff] via-[#eef6ff] to-[#f8fbff] dark:from-blue-950/50 dark:via-slate-900 dark:to-slate-900',
        pastelBorder: 'border border-blue-200/70 dark:border-blue-900/50',
        iconBg: 'bg-blue-600 text-white shadow-sm shadow-blue-600/30',
        topBorder: 'border-t-[3px] border-t-blue-600',
        leftBorder: 'border-l-4 border-l-blue-600',
        solidGrad: 'bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-700 border border-blue-500/40 shadow-md shadow-blue-600/25',
        subBorder: 'border-blue-200/70 dark:border-blue-900/50',
        accentText: 'text-blue-700 dark:text-blue-300',
        darkAccentText: 'text-cyan-300',
        spark: '#2563eb',
      },
      emerald: {
        pastelBg: 'bg-gradient-to-br from-[#e3faee] via-[#eefcf4] to-[#f8fefb] dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900',
        pastelBorder: 'border border-emerald-200/70 dark:border-emerald-900/50',
        iconBg: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30',
        topBorder: 'border-t-[3px] border-t-emerald-600',
        leftBorder: 'border-l-4 border-l-emerald-600',
        solidGrad: 'bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 border border-emerald-500/40 shadow-md shadow-emerald-600/25',
        subBorder: 'border-emerald-200/70 dark:border-emerald-900/50',
        accentText: 'text-emerald-700 dark:text-emerald-300',
        darkAccentText: 'text-emerald-300',
        spark: '#059669',
      },
      purple: {
        pastelBg: 'bg-gradient-to-br from-[#f2ebff] via-[#f7f2ff] to-[#fcfaff] dark:from-purple-950/40 dark:via-slate-900 dark:to-slate-900',
        pastelBorder: 'border border-purple-200/70 dark:border-purple-900/50',
        iconBg: 'bg-purple-600 text-white shadow-sm shadow-purple-600/30',
        topBorder: 'border-t-[3px] border-t-purple-600',
        leftBorder: 'border-l-4 border-l-purple-600',
        solidGrad: 'bg-gradient-to-br from-purple-600 via-violet-600 to-indigo-700 border border-purple-500/40 shadow-md shadow-purple-600/25',
        subBorder: 'border-purple-200/70 dark:border-purple-900/50',
        accentText: 'text-purple-700 dark:text-purple-300',
        darkAccentText: 'text-violet-300',
        spark: '#7c3aed',
      },
      teal: {
        pastelBg: 'bg-gradient-to-br from-[#e2f8f5] via-[#eefcf9] to-[#f8fefd] dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900',
        pastelBorder: 'border border-teal-200/70 dark:border-teal-900/50',
        iconBg: 'bg-teal-600 text-white shadow-sm shadow-teal-600/30',
        topBorder: 'border-t-[3px] border-t-teal-600',
        leftBorder: 'border-l-4 border-l-teal-600',
        solidGrad: 'bg-gradient-to-br from-teal-600 via-cyan-600 to-sky-700 border border-teal-500/40 shadow-md shadow-teal-600/25',
        subBorder: 'border-teal-200/70 dark:border-teal-900/50',
        accentText: 'text-teal-700 dark:text-teal-300',
        darkAccentText: 'text-teal-300',
        spark: '#0d9488',
      },
      amber: {
        pastelBg: 'bg-gradient-to-br from-[#fff2e0] via-[#fff7eb] to-[#fffcf7] dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900',
        pastelBorder: 'border border-amber-200/70 dark:border-amber-900/50',
        iconBg: 'bg-amber-500 text-white shadow-sm shadow-amber-500/30',
        topBorder: 'border-t-[3px] border-t-amber-500',
        leftBorder: 'border-l-4 border-l-amber-500',
        solidGrad: 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 border border-amber-400/40 shadow-md shadow-orange-500/25',
        subBorder: 'border-amber-200/70 dark:border-amber-900/50',
        accentText: 'text-amber-700 dark:text-amber-300',
        darkAccentText: 'text-amber-300',
        spark: '#f59e0b',
      },
    };

    const t = toneTokens[tone];

    if (cardStyle === 'solid_gradient') {
      return {
        card: `text-left ${radiusClass} p-2.5 lg:p-3 ${t.solidGrad} hover:brightness-105 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer`,
        iconBox: 'w-9 h-9 rounded-lg bg-white/20 backdrop-blur-xs text-white border border-white/25 flex items-center justify-center shrink-0',
        title: 'text-[11px] font-bold text-white/85 truncate',
        value: 'text-lg font-extrabold text-white tracking-tight leading-tight',
        unit: 'text-[11px] font-bold text-white/75',
        subTile: 'bg-white/15 backdrop-blur-xs border border-white/20',
        subLabel: 'text-white/80',
        subValuePrimary: 'text-white',
        sparkStroke: '#ffffff',
      };
    }

    if (isDarkSurface) {
      const darkStripe =
        cardStyle === 'white_top_accent'
          ? t.topBorder
          : cardStyle === 'white_left_stripe'
            ? t.leftBorder
            : '';
      return {
        card: `text-left ${radiusClass} p-2.5 lg:p-3 bg-[#111827] border border-slate-800 ${darkStripe} shadow-lg shadow-black/25 hover:border-slate-700 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer`,
        iconBox: `w-9 h-9 rounded-lg ${t.iconBg} flex items-center justify-center shrink-0`,
        title: 'text-[11px] font-bold text-slate-400 truncate',
        value: 'text-lg font-extrabold text-white tracking-tight leading-tight',
        unit: 'text-[11px] font-bold text-slate-400',
        subTile: 'bg-slate-900/90 border border-slate-800',
        subLabel: 'text-slate-400',
        subValuePrimary: t.darkAccentText,
        sparkStroke: t.spark,
      };
    }

    if (cardStyle === 'white_top_accent') {
      return {
        card: `text-left ${radiusClass} p-2.5 lg:p-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 ${t.topBorder} shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer`,
        iconBox: `w-9 h-9 rounded-lg ${t.iconBg} flex items-center justify-center shrink-0`,
        title: 'text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate',
        value: 'text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight',
        unit: 'text-[11px] font-bold text-slate-500 dark:text-slate-400',
        subTile: 'bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70',
        subLabel: 'text-slate-500 dark:text-slate-400',
        subValuePrimary: t.accentText,
        sparkStroke: t.spark,
      };
    }

    if (cardStyle === 'white_left_stripe') {
      return {
        card: `text-left ${radiusClass} p-2.5 lg:p-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 ${t.leftBorder} shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer`,
        iconBox: `w-9 h-9 rounded-md ${t.iconBg} flex items-center justify-center shrink-0`,
        title: 'text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-tight truncate',
        value: 'text-lg font-extrabold font-mono text-slate-900 dark:text-white tracking-tight leading-tight',
        unit: 'text-[11px] font-bold text-slate-500 dark:text-slate-400',
        subTile: 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700',
        subLabel: 'text-slate-500 dark:text-slate-400',
        subValuePrimary: t.accentText,
        sparkStroke: t.spark,
      };
    }

    if (cardStyle === 'outline_minimal') {
      return {
        card: `text-left ${radiusClass} p-2.5 lg:p-3 ${
          isGlass
            ? 'bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border border-white/80 dark:border-slate-700/60'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
        } shadow-none hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between gap-2 cursor-pointer`,
        iconBox: `w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 ${t.accentText} border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0`,
        title: 'text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate',
        value: 'text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight',
        unit: 'text-[11px] font-bold text-slate-500 dark:text-slate-400',
        subTile: 'bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800',
        subLabel: 'text-slate-500 dark:text-slate-400',
        subValuePrimary: t.accentText,
        sparkStroke: t.spark,
      };
    }

    // Default: pastel_tint (100% identical to original Classic Executive look)
    return {
      card: `text-left ${radiusClass} p-2.5 lg:p-3 ${
        isGlass ? 'backdrop-blur-xl bg-white/65 dark:bg-slate-900/65 border border-white/75 dark:border-slate-700/60' : `${t.pastelBg} ${t.pastelBorder}`
      } shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer`,
      iconBox: `w-9 h-9 rounded-lg ${t.iconBg} flex items-center justify-center shrink-0`,
      title: 'text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate',
      value: 'text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight',
      unit: 'text-[11px] font-bold text-slate-600 dark:text-slate-400',
      subTile: `bg-white/80 dark:bg-slate-800/70 border ${t.subBorder}`,
      subLabel: 'text-slate-500 dark:text-slate-400',
      subValuePrimary: t.accentText,
      sparkStroke: t.spark,
    };
  };

  return {
    template,
    cardStyle,
    chartStyle,
    isDarkSurface,
    canvasBg,
    radiusClass,
    panelClass,
    panelTitleClass,
    panelMutedClass,
    filterBarClass,
    filterInputClass,
    filterInactiveBtnClass,
    dividerClass,
    gridLineClass,
    heroBannerClass,
    heroTitleClass,
    heroSubtitleClass,
    quickActionBaseClass,
    hourlyBarRadius,
    hourlyPrimaryBarClass,
    hourlySecondaryBarClass,
    hourlyShowSheen,
    hourlyShowStripes,
    hourlyBarMaxW,
    defectTrackClass,
    defectBarRadius,
    defectShowStripes,
    getDefectBarGradient: (idx: number) =>
      defectPaletteList[idx] || {
        badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
        bar: 'from-slate-500 to-slate-600',
        glow: 'shadow-slate-500/20',
      },
    svgRftRadius,
    svgRejRadius,
    svgRftStopTop,
    svgRftStopBottom,
    svgRejStopTop,
    svgRejStopBottom,
    svgDhuStroke,
    svgDhuDash,
    donutTrackStroke,
    donutPassStroke,
    donutFailStroke,
    donutLinecap,
    getKpiCard,
  };
}
