'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type OverallUiStyle =
  | 'clean'
  | 'brutalist'
  | 'neumorphism'
  | 'blueprint'
  | 'glassmorphism'
  | 'midnight';

export type OverallUiSize =
  | 'ultra_compact'
  | 'compact'
  | 'cozy'
  | 'standard'
  | 'roomy'
  | 'large'
  | 'extra_large';
export type SidebarStyle = 'dark_slate' | 'clean_light' | 'frosted_glass' | 'vibrant_accent' | 'deep_indigo';
export type TopbarStyle = 'clean_white' | 'glassmorphic' | 'dark_contrast' | 'accent_tint';
export type CardStyle = 'bordered' | 'elevated' | 'glassmorphic' | 'flat' | 'crisp_pop';
export type ButtonStyle = 'rounded' | 'pill' | 'sharp' | 'elevated_3d' | 'radiant_glow';
export type AccentColor = 'blue' | 'indigo' | 'emerald' | 'violet' | 'rose' | 'amber' | 'cyan';
export type FontFamily =
  | 'inter'
  | 'jakarta'
  | 'poppins'
  | 'roboto'
  | 'outfit'
  | 'dm_sans'
  | 'space_grotesk'
  | 'hind_siliguri'
  | 'mono';

export type FontSizeOption = 'small' | 'medium' | 'large' | 'very_large';

export type DashboardTemplate =
  | 'classic_executive'
  | 'clean_saas'
  | 'aurora_vivid'
  | 'executive_dark'
  | 'soft_glass'
  | 'industrial_pro';

export type DashboardCardStyle =
  | 'pastel_tint'
  | 'white_top_accent'
  | 'white_left_stripe'
  | 'solid_gradient'
  | 'outline_minimal';

export type DashboardChartStyle =
  | 'gradient_rounded'
  | 'pill_capsule'
  | 'sharp_striped'
  | 'neon_glow'
  | 'minimal_monochrome';

export interface DashboardTemplatePresetMeta {
  id: DashboardTemplate;
  name: string;
  badge: string;
  description: string;
  recommendedCardStyle: DashboardCardStyle;
  recommendedChartStyle: DashboardChartStyle;
}

export const DASHBOARD_TEMPLATE_PRESETS: DashboardTemplatePresetMeta[] = [
  {
    id: 'classic_executive',
    name: 'Classic Executive',
    badge: 'Default',
    description: 'Classic 5-column KPI row, 9/3 hourly chart + alerts, 4-panel analytics grid & bottom banner',
    recommendedCardStyle: 'pastel_tint',
    recommendedChartStyle: 'gradient_rounded',
  },
  {
    id: 'clean_saas',
    name: 'Modern Bento Analytics',
    badge: 'Bento 8/4',
    description: 'Top command toolbar + asymmetric 8/4 Bento layout with featured hero KPIs & dedicated right ops rail',
    recommendedCardStyle: 'white_top_accent',
    recommendedChartStyle: 'minimal_monochrome',
  },
  {
    id: 'aurora_vivid',
    name: 'Executive Spotlight Hero',
    badge: 'Hero First',
    description: 'Full-width vivid gradient hero banner at the top with embedded glass KPIs & 7/5 spotlight analytics',
    recommendedCardStyle: 'solid_gradient',
    recommendedChartStyle: 'pill_capsule',
  },
  {
    id: 'executive_dark',
    name: 'Command Center Cockpit',
    badge: 'Dark NOC',
    description: 'Live telemetry ticker header, front-and-center 8-col chart + 2×2 glowing KPI command pad & 4/4/4 deck',
    recommendedCardStyle: 'outline_minimal',
    recommendedChartStyle: 'neon_glow',
  },
  {
    id: 'soft_glass',
    name: 'Spatial Glass Workspace',
    badge: 'Left Rail 3/9',
    description: 'Dedicated left 3-col frosted KPI & action sidebar paired with a 9-col glassmorphic analytics canvas',
    recommendedCardStyle: 'pastel_tint',
    recommendedChartStyle: 'pill_capsule',
  },
  {
    id: 'industrial_pro',
    name: 'Floor Andon SCADA Board',
    badge: 'Floor Board',
    description: 'Dark Andon status header, unified 5-col bordered SCADA KPI ledger strip & 7/5 production/audit wall',
    recommendedCardStyle: 'white_left_stripe',
    recommendedChartStyle: 'sharp_striped',
  },
];

export const VALID_DASHBOARD_TEMPLATES = new Set<DashboardTemplate>(
  DASHBOARD_TEMPLATE_PRESETS.map((p) => p.id)
);
export const VALID_DASHBOARD_CARD_STYLES = new Set<DashboardCardStyle>([
  'pastel_tint',
  'white_top_accent',
  'white_left_stripe',
  'solid_gradient',
  'outline_minimal',
]);
export const VALID_DASHBOARD_CHART_STYLES = new Set<DashboardChartStyle>([
  'gradient_rounded',
  'pill_capsule',
  'sharp_striped',
  'neon_glow',
  'minimal_monochrome',
]);

export const FONT_SIZE_PRESETS: Record<
  FontSizeOption,
  { label: string; scale: number; percent: number; previewPx: number; description: string }
> = {
  small: {
    label: 'Small',
    scale: 0.9,
    percent: 90,
    previewPx: 12,
    description: 'Compact text for higher data density',
  },
  medium: {
    label: 'Medium',
    scale: 1.0,
    percent: 100,
    previewPx: 14,
    description: 'Balanced default reading size',
  },
  large: {
    label: 'Large',
    scale: 1.12,
    percent: 112,
    previewPx: 17,
    description: 'Comfortable larger text across all pages',
  },
  very_large: {
    label: 'Very Large',
    scale: 1.24,
    percent: 124,
    previewPx: 20,
    description: 'Maximum readability for wide screens & touch',
  },
};

export const UI_SIZE_PRESETS: Record<OverallUiSize, { percent: number; ratio: number; densityGap: number; fontSizePx: number }> = {
  ultra_compact: { percent: 85, ratio: 0.85, densityGap: 0.78, fontSizePx: 13.6 },
  compact: { percent: 92, ratio: 0.92, densityGap: 0.88, fontSizePx: 14.72 },
  cozy: { percent: 96, ratio: 0.96, densityGap: 0.94, fontSizePx: 15.36 },
  standard: { percent: 100, ratio: 1.0, densityGap: 1.0, fontSizePx: 16.0 },
  roomy: { percent: 108, ratio: 1.08, densityGap: 1.08, fontSizePx: 17.28 },
  large: { percent: 116, ratio: 1.16, densityGap: 1.16, fontSizePx: 18.56 },
  extra_large: { percent: 124, ratio: 1.24, densityGap: 1.24, fontSizePx: 19.84 },
};

export const FONT_FAMILY_STACKS: Record<FontFamily, string> = {
  inter: "var(--font-inter), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  jakarta: "var(--font-jakarta), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  poppins: "var(--font-poppins), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  roboto: "var(--font-roboto), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  outfit: "var(--font-outfit), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  dm_sans: "var(--font-dm-sans), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  space_grotesk: "var(--font-space-grotesk), var(--font-hind-siliguri), system-ui, -apple-system, sans-serif",
  hind_siliguri: "var(--font-hind-siliguri), var(--font-inter), system-ui, -apple-system, sans-serif",
  mono: "var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, 'Courier New', monospace",
};

export interface BackgroundSwatchPreset {
  id: string;
  name: string;
  value: string; // '' = Style Default, hex '#RRGGBB', or CSS linear-gradient(...)
  previewBg: string;
  isDark?: boolean;
}

export const SIDEBAR_BG_PRESETS: BackgroundSwatchPreset[] = [
  { id: 'default', name: 'Style Default', value: '', previewBg: 'linear-gradient(135deg, #ffffff 50%, #e2e8f0 50%)', isDark: false },
  { id: 'pure_white', name: 'Pure White', value: '#ffffff', previewBg: '#ffffff', isDark: false },
  { id: 'ice_mist', name: 'Ice Mist', value: '#eef4fb', previewBg: '#eef4fb', isDark: false },
  { id: 'soft_slate', name: 'Soft Slate', value: '#f1f5f9', previewBg: '#f1f5f9', isDark: false },
  { id: 'sky_tint', name: 'Sky Tint', value: '#e0f2fe', previewBg: '#e0f2fe', isDark: false },
  { id: 'mint_light', name: 'Mint Light', value: '#ecfdf5', previewBg: '#ecfdf5', isDark: false },
  { id: 'midnight_navy', name: 'Midnight Navy', value: '#0f172a', previewBg: '#0f172a', isDark: true },
  { id: 'deep_indigo', name: 'Deep Indigo', value: '#1e1b4b', previewBg: '#1e1b4b', isDark: true },
  { id: 'ocean_blue', name: 'Ocean Blue', value: '#0c4a6e', previewBg: '#0c4a6e', isDark: true },
  { id: 'forest_emerald', name: 'Forest Emerald', value: '#064e3b', previewBg: '#064e3b', isDark: true },
  { id: 'carbon_dark', name: 'Carbon Dark', value: '#111827', previewBg: '#111827', isDark: true },
  { id: 'royal_gradient', name: 'Royal Navy Gradient', value: 'linear-gradient(180deg, #0f172a 0%, #1e3a8a 100%)', previewBg: 'linear-gradient(180deg, #0f172a 0%, #1e3a8a 100%)', isDark: true },
  { id: 'indigo_glow', name: 'Indigo Executive', value: 'linear-gradient(180deg, #1e1b4b 0%, #312e81 100%)', previewBg: 'linear-gradient(180deg, #1e1b4b 0%, #312e81 100%)', isDark: true },
  { id: 'emerald_slate', name: 'Emerald Slate', value: 'linear-gradient(180deg, #0f172a 0%, #065f46 100%)', previewBg: 'linear-gradient(180deg, #0f172a 0%, #065f46 100%)', isDark: true },
];

export const TOPBAR_BG_PRESETS: BackgroundSwatchPreset[] = [
  { id: 'default', name: 'Style Default', value: '', previewBg: 'linear-gradient(135deg, #ffffff 50%, #e2e8f0 50%)', isDark: false },
  { id: 'pure_white', name: 'Pure White', value: '#ffffff', previewBg: '#ffffff', isDark: false },
  { id: 'ice_blue', name: 'Ice Blue', value: '#eef5ff', previewBg: '#eef5ff', isDark: false },
  { id: 'soft_slate', name: 'Soft Slate', value: '#f1f5f9', previewBg: '#f1f5f9', isDark: false },
  { id: 'sky_header', name: 'Sky Gradient', value: 'linear-gradient(90deg, #e0f2fe 0%, #eff6ff 55%, #f0f9ff 100%)', previewBg: 'linear-gradient(90deg, #e0f2fe 0%, #eff6ff 55%, #f0f9ff 100%)', isDark: false },
  { id: 'warm_cream', name: 'Warm Cream', value: '#faf8f5', previewBg: '#faf8f5', isDark: false },
  { id: 'midnight_navy', name: 'Midnight Navy', value: '#0f172a', previewBg: '#0f172a', isDark: true },
  { id: 'deep_indigo', name: 'Deep Indigo', value: '#1e1b4b', previewBg: '#1e1b4b', isDark: true },
  { id: 'ocean_blue', name: 'Ocean Blue', value: '#0c4a6e', previewBg: '#0c4a6e', isDark: true },
  { id: 'forest_emerald', name: 'Forest Emerald', value: '#064e3b', previewBg: '#064e3b', isDark: true },
  { id: 'carbon_dark', name: 'Carbon Dark', value: '#111827', previewBg: '#111827', isDark: true },
  { id: 'royal_gradient', name: 'Royal Blue Bar', value: 'linear-gradient(90deg, #0f172a 0%, #1d4ed8 100%)', previewBg: 'linear-gradient(90deg, #0f172a 0%, #1d4ed8 100%)', isDark: true },
  { id: 'indigo_bar', name: 'Indigo Horizon', value: 'linear-gradient(90deg, #1e1b4b 0%, #4338ca 100%)', previewBg: 'linear-gradient(90deg, #1e1b4b 0%, #4338ca 100%)', isDark: true },
  { id: 'teal_bar', name: 'Teal Executive', value: 'linear-gradient(90deg, #0f172a 0%, #0f766e 100%)', previewBg: 'linear-gradient(90deg, #0f172a 0%, #0f766e 100%)', isDark: true },
];

export const PAGE_BG_PRESETS: BackgroundSwatchPreset[] = [
  { id: 'default', name: 'Theme Default', value: '', previewBg: 'linear-gradient(135deg, #f8fafc 50%, #e2e8f0 50%)', isDark: false },
  { id: 'ice_blue', name: 'Ice Blue', value: '#eff4fb', previewBg: '#eff4fb', isDark: false },
  { id: 'pure_white', name: 'Pure White', value: '#ffffff', previewBg: '#ffffff', isDark: false },
  { id: 'soft_slate', name: 'Soft Slate', value: '#f1f5f9', previewBg: '#f1f5f9', isDark: false },
  { id: 'warm_ivory', name: 'Warm Ivory', value: '#faf8f5', previewBg: '#faf8f5', isDark: false },
  { id: 'mint_breeze', name: 'Mint Breeze', value: '#f0fdf4', previewBg: '#f0fdf4', isDark: false },
  { id: 'lavender_mist', name: 'Lavender Mist', value: '#f5f3ff', previewBg: '#f5f3ff', isDark: false },
  { id: 'sky_horizon', name: 'Sky Horizon', value: 'linear-gradient(135deg, #eff6ff 0%, #f0f9ff 50%, #eef2ff 100%)', previewBg: 'linear-gradient(135deg, #eff6ff 0%, #f0f9ff 50%, #eef2ff 100%)', isDark: false },
  { id: 'pearl_satin', name: 'Pearl Satin', value: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)', previewBg: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)', isDark: false },
  { id: 'aqua_glass', name: 'Aqua Glass', value: 'linear-gradient(135deg, #ecfeff 0%, #eff6ff 50%, #f0fdf4 100%)', previewBg: 'linear-gradient(135deg, #ecfeff 0%, #eff6ff 50%, #f0fdf4 100%)', isDark: false },
  { id: 'midnight_slate', name: 'Midnight Slate', value: '#0b1120', previewBg: '#0b1120', isDark: true },
  { id: 'deep_charcoal', name: 'Deep Charcoal', value: '#111827', previewBg: '#111827', isDark: true },
  { id: 'cosmos_navy', name: 'Cosmos Navy', value: 'linear-gradient(135deg, #090d1a 0%, #172554 100%)', previewBg: 'linear-gradient(135deg, #090d1a 0%, #172554 100%)', isDark: true },
  { id: 'obsidian_emerald', name: 'Obsidian Emerald', value: 'linear-gradient(135deg, #090d16 0%, #064e3b 100%)', previewBg: 'linear-gradient(135deg, #090d16 0%, #064e3b 100%)', isDark: true },
];

/**
 * Determines whether a hex color or CSS gradient is visually dark so text & icons
 * automatically maintain high legibility on custom Topbar / Sidebar backgrounds.
 */
export function isDarkBackgroundColor(color?: string): boolean {
  if (!color || !color.trim()) return false;
  const trimmed = color.trim().toLowerCase();

  // Check preset list first
  const presetMatch = [...SIDEBAR_BG_PRESETS, ...TOPBAR_BG_PRESETS, ...PAGE_BG_PRESETS].find(
    (p) => p.value && p.value.toLowerCase() === trimmed
  );
  if (presetMatch && typeof presetMatch.isDark === 'boolean') {
    return presetMatch.isDark;
  }

  // Extract hex colors from solid hex or gradient strings
  const hexMatches = trimmed.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/gi);
  if (!hexMatches || hexMatches.length === 0) return false;

  let totalLuminance = 0;
  for (const rawHex of hexMatches) {
    let hex = rawHex.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    // Relative perceived brightness (YIQ / sRGB weighted)
    totalLuminance += (r * 299 + g * 587 + b * 114) / 1000;
  }
  const avgLuminance = totalLuminance / hexMatches.length;
  return avgLuminance < 145;
}

export interface AppearanceSettings {
  theme: ThemeMode;
  overallStyle: OverallUiStyle;
  overallSize: OverallUiSize;
  customScalePercent: number | null;
  sidebarStyle: SidebarStyle;
  topbarStyle: TopbarStyle;
  sidebarBgColor: string;
  topbarBgColor: string;
  pageBgColor: string;
  cardStyle: CardStyle;
  buttonStyle: ButtonStyle;
  accentColor: AccentColor;
  fontFamily: FontFamily;
  fontSize: FontSizeOption;
  dashboardTemplate: DashboardTemplate;
  dashboardCardStyle: DashboardCardStyle;
  dashboardChartStyle: DashboardChartStyle;
  enableAnimations: boolean;
  highContrast: boolean;
}

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'light',
  overallStyle: 'clean',
  overallSize: 'roomy',
  customScalePercent: null,
  sidebarStyle: 'clean_light',
  topbarStyle: 'clean_white',
  sidebarBgColor: '',
  topbarBgColor: '',
  pageBgColor: '',
  cardStyle: 'bordered',
  buttonStyle: 'rounded',
  accentColor: 'blue',
  fontFamily: 'inter',
  fontSize: 'medium',
  dashboardTemplate: 'classic_executive',
  dashboardCardStyle: 'pastel_tint',
  dashboardChartStyle: 'gradient_rounded',
  enableAnimations: true,
  highContrast: false,
};

interface AppearanceContextType {
  appearance: AppearanceSettings;
  updateAppearance: (updates: Partial<AppearanceSettings>) => void;
  resetAppearance: () => void;
  isDark: boolean;
  sidebarClasses: string;
  topbarClasses: string;
  cardClasses: string;
  buttonClasses: string;
  primaryButtonClasses: string;
}

const AppearanceContext = createContext<AppearanceContextType | undefined>(undefined);

const STORAGE_KEY = 'garments_qms_ultra_appearance_v5';
const LEGACY_STORAGE_KEY_V4 = 'garments_qms_ultra_appearance_v4';

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);

  // Load saved appearance on mount (and upgrade legacy v4 default 'standard' -> 'roomy')
  useEffect(() => {
    try {
      const storedV5 = localStorage.getItem(STORAGE_KEY);
      if (storedV5) {
        const parsed = JSON.parse(storedV5);
        const merged: AppearanceSettings = {
          ...DEFAULT_APPEARANCE,
          ...parsed,
          overallSize: UI_SIZE_PRESETS[parsed?.overallSize as OverallUiSize] ? parsed.overallSize : DEFAULT_APPEARANCE.overallSize,
          fontFamily: FONT_FAMILY_STACKS[parsed?.fontFamily as FontFamily] ? parsed.fontFamily : DEFAULT_APPEARANCE.fontFamily,
          fontSize: FONT_SIZE_PRESETS[parsed?.fontSize as FontSizeOption] ? parsed.fontSize : DEFAULT_APPEARANCE.fontSize,
          dashboardTemplate: VALID_DASHBOARD_TEMPLATES.has(parsed?.dashboardTemplate)
            ? parsed.dashboardTemplate
            : DEFAULT_APPEARANCE.dashboardTemplate,
          dashboardCardStyle: VALID_DASHBOARD_CARD_STYLES.has(parsed?.dashboardCardStyle)
            ? parsed.dashboardCardStyle
            : DEFAULT_APPEARANCE.dashboardCardStyle,
          dashboardChartStyle: VALID_DASHBOARD_CHART_STYLES.has(parsed?.dashboardChartStyle)
            ? parsed.dashboardChartStyle
            : DEFAULT_APPEARANCE.dashboardChartStyle,
        };
        setAppearance(merged);
        applyGlobalStyles(merged);
      } else {
        const legacyV4 = localStorage.getItem(LEGACY_STORAGE_KEY_V4);
        if (legacyV4) {
          const parsed = JSON.parse(legacyV4);
          const upgradedSize: OverallUiSize =
            !parsed?.overallSize || parsed.overallSize === 'standard' || !UI_SIZE_PRESETS[parsed.overallSize as OverallUiSize]
              ? 'roomy'
              : parsed.overallSize;
          const migrated: AppearanceSettings = {
            ...DEFAULT_APPEARANCE,
            ...parsed,
            overallSize: upgradedSize,
            fontFamily: FONT_FAMILY_STACKS[parsed?.fontFamily as FontFamily] ? parsed.fontFamily : DEFAULT_APPEARANCE.fontFamily,
            fontSize: FONT_SIZE_PRESETS[parsed?.fontSize as FontSizeOption] ? parsed.fontSize : DEFAULT_APPEARANCE.fontSize,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          setAppearance(migrated);
          applyGlobalStyles(migrated);
        } else {
          applyGlobalStyles(DEFAULT_APPEARANCE);
        }
      }
    } catch {
      applyGlobalStyles(DEFAULT_APPEARANCE);
    }
    setMounted(true);
  }, []);

  const applyGlobalStyles = (cfg: AppearanceSettings) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;

    // 1. Theme (Dark / Light / System)
    let darkModeActive = cfg.theme === 'dark';
    if (cfg.theme === 'system') {
      darkModeActive = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    setIsDark(darkModeActive);

    if (darkModeActive) {
      root.classList.add('dark');
      root.dataset.theme = 'dark';
    } else {
      root.classList.remove('dark');
      root.dataset.theme = 'light';
    }

    // 2. Data Attributes on root for global CSS selector hook
    root.dataset.uiStyle = cfg.overallStyle;
    root.dataset.uiSize = cfg.overallSize;
    root.dataset.sidebarStyle = cfg.sidebarStyle;
    root.dataset.topbarStyle = cfg.topbarStyle;
    root.dataset.sidebarCustomBg = cfg.sidebarBgColor ? 'true' : 'false';
    root.dataset.topbarCustomBg = cfg.topbarBgColor ? 'true' : 'false';
    root.dataset.pageCustomBg = cfg.pageBgColor ? 'true' : 'false';
    root.dataset.cardStyle = cfg.cardStyle;
    root.dataset.buttonStyle = cfg.buttonStyle;
    root.dataset.accent = cfg.accentColor;
    root.dataset.font = cfg.fontFamily;
    root.dataset.dashboardTemplate = cfg.dashboardTemplate;
    root.dataset.dashboardCardStyle = cfg.dashboardCardStyle;
    root.dataset.dashboardChartStyle = cfg.dashboardChartStyle;

    if (cfg.sidebarBgColor) {
      root.style.setProperty('--erp-sidebar-bg', cfg.sidebarBgColor);
    } else {
      root.style.removeProperty('--erp-sidebar-bg');
    }
    if (cfg.topbarBgColor) {
      root.style.setProperty('--erp-topbar-bg', cfg.topbarBgColor);
    } else {
      root.style.removeProperty('--erp-topbar-bg');
    }
    if (cfg.pageBgColor) {
      root.style.setProperty('--erp-page-bg', cfg.pageBgColor);
    } else {
      root.style.removeProperty('--erp-page-bg');
    }

    // 3. UI Size, Density & Font Size Scaling (Preset tiers + optional custom percentage slider 80%-130% + Font Size)
    const preset = UI_SIZE_PRESETS[cfg.overallSize] || UI_SIZE_PRESETS.roomy;
    const fontSizePreset = FONT_SIZE_PRESETS[cfg.fontSize] || FONT_SIZE_PRESETS.medium;
    const clampedCustom =
      typeof cfg.customScalePercent === 'number' && !Number.isNaN(cfg.customScalePercent)
        ? Math.min(130, Math.max(80, Math.round(cfg.customScalePercent)))
        : null;
    const effectiveRatio = clampedCustom !== null ? clampedCustom / 100 : preset.ratio;
    const effectiveFontPx = Number(
      Math.min(24, Math.max(12, 16 * effectiveRatio * fontSizePreset.scale)).toFixed(2)
    );
    const effectiveDensityGap = clampedCustom !== null ? Number(effectiveRatio.toFixed(2)) : preset.densityGap;

    root.style.fontSize = `${effectiveFontPx}px`;
    root.dataset.fontSize = cfg.fontSize;
    root.style.setProperty('--erp-font-size-scale', String(fontSizePreset.scale));
    root.style.setProperty('--erp-scale-ratio', effectiveRatio.toFixed(2));
    root.style.setProperty('--erp-density-gap', String(effectiveDensityGap));
    root.dataset.uiDensity =
      effectiveRatio <= 0.92 ? 'compact' : effectiveRatio >= 1.07 ? 'touch' : 'balanced';

    // 4. Functional Application Typography Family (sets CSS custom properties + Tailwind --font-sans + body)
    // Lazy-load optional Google Fonts only when selected so initial boot stays ultra-fast
    const OPTIONAL_FONT_URLS: Partial<Record<FontFamily, string>> = {
      jakarta: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
      poppins: 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap',
      roboto: 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap',
      outfit: 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap',
      dm_sans: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap',
      space_grotesk: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap',
    };
    const optFontUrl = OPTIONAL_FONT_URLS[cfg.fontFamily];
    if (optFontUrl && typeof document !== 'undefined') {
      const linkId = `erp-font-${cfg.fontFamily}`;
      if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href = optFontUrl;
        document.head.appendChild(link);
      }
    }

    const activeFontStack = FONT_FAMILY_STACKS[cfg.fontFamily] || FONT_FAMILY_STACKS.inter;
    root.style.setProperty('--erp-font-family', activeFontStack);
    root.style.setProperty('--font-sans', activeFontStack);
    root.style.fontFamily = activeFontStack;
    body.style.fontFamily = activeFontStack;

    // 5. Accent Color Hex mappings
    const accentColorsHex: Record<AccentColor, { primary: string; hover: string; light: string; ring: string }> = {
      blue: { primary: '#2563eb', hover: '#1d4ed8', light: '#eff6ff', ring: 'rgba(37, 99, 235, 0.3)' },
      indigo: { primary: '#4f46e5', hover: '#4338ca', light: '#eef2ff', ring: 'rgba(79, 70, 229, 0.3)' },
      emerald: { primary: '#059669', hover: '#047857', light: '#ecfdf5', ring: 'rgba(5, 150, 105, 0.3)' },
      violet: { primary: '#7c3aed', hover: '#6d28d9', light: '#f5f3ff', ring: 'rgba(124, 58, 237, 0.3)' },
      rose: { primary: '#e11d48', hover: '#be123c', light: '#fff1f2', ring: 'rgba(225, 29, 72, 0.3)' },
      amber: { primary: '#d97706', hover: '#b45309', light: '#fffbeb', ring: 'rgba(217, 119, 6, 0.3)' },
      cyan: { primary: '#0891b2', hover: '#0e7490', light: '#ecfeff', ring: 'rgba(8, 145, 178, 0.3)' },
    };

    const cur = accentColorsHex[cfg.accentColor] || accentColorsHex.blue;
    root.style.setProperty('--erp-accent', cur.primary);
    root.style.setProperty('--erp-accent-hover', cur.hover);
    root.style.setProperty('--erp-accent-light', cur.light);
    root.style.setProperty('--erp-accent-ring', cur.ring);
  };

  const updateAppearance = (updates: Partial<AppearanceSettings>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      applyGlobalStyles(next);
      return next;
    });
  };

  const resetAppearance = () => {
    setAppearance(DEFAULT_APPEARANCE);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_APPEARANCE));
    } catch {
      // ignore
    }
    applyGlobalStyles(DEFAULT_APPEARANCE);
  };

  // Compute reactive sidebar styles
  let sidebarClasses = 'bg-white text-slate-700 border-r border-slate-200/80';
  if (appearance.sidebarStyle === 'dark_slate') {
    sidebarClasses = 'bg-slate-900 text-slate-200 border-r border-slate-800 shadow-xl';
  } else if (appearance.sidebarStyle === 'frosted_glass') {
    sidebarClasses = 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl text-slate-800 dark:text-slate-200 border-r border-white/30 dark:border-slate-800/60 shadow-lg';
  } else if (appearance.sidebarStyle === 'vibrant_accent') {
    sidebarClasses = 'bg-gradient-to-b from-blue-950 via-slate-900 to-indigo-950 text-white border-r border-blue-900/40 shadow-2xl';
  } else if (appearance.sidebarStyle === 'deep_indigo') {
    sidebarClasses = 'bg-indigo-950 text-indigo-100 border-r border-indigo-900/60 shadow-2xl';
  }

  // Compute reactive topbar styles
  let topbarClasses = 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-b border-slate-200/80 dark:border-slate-800';
  if (appearance.topbarStyle === 'glassmorphic') {
    topbarClasses = 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl text-slate-800 dark:text-slate-100 border-b border-white/40 dark:border-slate-800/60 shadow-sm';
  } else if (appearance.topbarStyle === 'dark_contrast') {
    topbarClasses = 'bg-slate-950 text-white border-b border-slate-800 shadow-md';
  } else if (appearance.topbarStyle === 'accent_tint') {
    topbarClasses = 'bg-blue-50/90 dark:bg-blue-950/70 backdrop-blur-md text-slate-900 dark:text-white border-b border-blue-200/80 dark:border-blue-900/60';
  }

  // Compute reactive card styles
  let cardClasses = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs';
  if (appearance.cardStyle === 'elevated') {
    cardClasses = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-slate-950/70 hover:shadow-2xl transition-shadow';
  } else if (appearance.cardStyle === 'glassmorphic') {
    cardClasses = 'bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/50 dark:border-slate-700/50 shadow-lg shadow-black/5';
  } else if (appearance.cardStyle === 'flat') {
    cardClasses = 'bg-slate-100/80 dark:bg-slate-800/70 rounded-2xl border-none shadow-none';
  } else if (appearance.cardStyle === 'crisp_pop') {
    cardClasses = 'bg-white dark:bg-slate-900 rounded-xl border-2 border-slate-900 dark:border-slate-100 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)]';
  }

  // Compute reactive button styles
  let buttonClasses = 'rounded-xl transition-all cursor-pointer font-bold';
  let primaryButtonClasses = 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20';

  if (appearance.buttonStyle === 'pill') {
    buttonClasses = 'rounded-full transition-all cursor-pointer font-bold';
  } else if (appearance.buttonStyle === 'sharp') {
    buttonClasses = 'rounded-md transition-all cursor-pointer font-bold';
  } else if (appearance.buttonStyle === 'elevated_3d') {
    buttonClasses = 'rounded-xl transition-all cursor-pointer font-bold border-b-4 border-black/25 active:border-b-0 active:translate-y-1 shadow-md';
  } else if (appearance.buttonStyle === 'radiant_glow') {
    buttonClasses = 'rounded-xl transition-all cursor-pointer font-bold shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:scale-[1.02]';
  }

  return (
    <AppearanceContext.Provider
      value={{
        appearance,
        updateAppearance,
        resetAppearance,
        isDark,
        sidebarClasses,
        topbarClasses,
        cardClasses,
        buttonClasses,
        primaryButtonClasses,
      }}
    >
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) {
    return {
      appearance: DEFAULT_APPEARANCE,
      updateAppearance: () => {},
      resetAppearance: () => {},
      isDark: false,
      sidebarClasses: 'bg-white text-slate-700 border-r border-slate-200/80',
      topbarClasses: 'bg-white text-slate-800 border-b border-slate-200/80',
      cardClasses: 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs',
      buttonClasses: 'rounded-xl transition-all cursor-pointer font-bold',
      primaryButtonClasses: 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20',
    };
  }
  return context;
}
