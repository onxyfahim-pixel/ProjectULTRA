'use client';

import React, { useState } from 'react';
import {
  Palette,
  Sun,
  Moon,
  Monitor,
  LayoutGrid,
  Check,
  Sparkles,
  Type,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Layers,
  Square,
  CircleDot,
  RotateCcw,
  ChevronDown,
  Sliders,
} from 'lucide-react';
import {
  useAppearance,
  OverallUiStyle,
  OverallUiSize,
  SidebarStyle,
  TopbarStyle,
  CardStyle,
  ButtonStyle,
  AccentColor,
  FontFamily,
  FontSizeOption,
  ThemeMode,
  UI_SIZE_PRESETS,
  FONT_FAMILY_STACKS,
  FONT_SIZE_PRESETS,
  SIDEBAR_BG_PRESETS,
  TOPBAR_BG_PRESETS,
  PAGE_BG_PRESETS,
  isDarkBackgroundColor,
} from '@/hooks/use-appearance';

type AppearanceSectionId =
  | 'theme_colors'
  | 'backgrounds'
  | 'ui_style'
  | 'size_zoom'
  | 'cards_buttons'
  | 'typography';

export function AppearanceTab() {
  const { appearance, updateAppearance, resetAppearance } = useAppearance();
  const [openSection, setOpenSection] = useState<AppearanceSectionId | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [lastAction, setLastAction] = useState<string>('');

  const toggleSection = (id: AppearanceSectionId) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  const triggerChange = (updates: any, actionName: string) => {
    updateAppearance(updates);
    setLastAction(actionName);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const accents: { id: AccentColor; name: string; bg: string; hex: string }[] = [
    { id: 'blue', name: 'Electric Blue', bg: 'bg-blue-600', hex: '#2563eb' },
    { id: 'indigo', name: 'Royal Indigo', bg: 'bg-indigo-600', hex: '#4f46e5' },
    { id: 'emerald', name: 'Eco Emerald', bg: 'bg-emerald-600', hex: '#059669' },
    { id: 'violet', name: 'Deep Violet', bg: 'bg-violet-600', hex: '#7c3aed' },
    { id: 'rose', name: 'Vibrant Rose', bg: 'bg-rose-600', hex: '#e11d48' },
    { id: 'amber', name: 'Warm Amber', bg: 'bg-amber-600', hex: '#d97706' },
    { id: 'cyan', name: 'Precision Cyan', bg: 'bg-cyan-600', hex: '#0891b2' },
  ];

  const overallStyles: {
    id: OverallUiStyle;
    name: string;
    description: string;
    previewClass: string;
    badge: string;
  }[] = [
    {
      id: 'clean',
      name: 'Clean Minimalist',
      description: 'Clean slate surfaces, refined 1px borders, and crisp readable typography',
      previewClass: 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800',
      badge: 'Balanced',
    },
    {
      id: 'brutalist',
      name: 'Brutalist Bold',
      description: 'Stark 2.5px solid borders, hard drop shadows, and punchy contrast',
      previewClass: 'bg-white dark:bg-slate-950 border-2 border-black dark:border-white shadow-[3px_3px_0px_#000]',
      badge: 'High Contrast',
    },
    {
      id: 'neumorphism',
      name: 'Neumorphism (Soft UI)',
      description: 'Dual-light soft extruded shadows and tactile embossed controls',
      previewClass: 'bg-slate-200 dark:bg-slate-900 shadow-[4px_4px_8px_#cbd5e1,-4px_-4px_8px_#ffffff] border-none',
      badge: 'Soft UI',
    },
    {
      id: 'blueprint',
      name: 'Technical Blueprint',
      description: 'Precision CAD coordinate grid, glowing cyan accents, and technical look',
      previewClass: 'bg-[#071322] border border-sky-500 text-sky-400 font-mono',
      badge: 'CAD Tech',
    },
    {
      id: 'glassmorphism',
      name: 'Frosted Glassmorphism',
      description: 'Translucent glass surfaces with backdrop blur and soft reflections',
      previewClass: 'bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-white/40',
      badge: 'Glass',
    },
    {
      id: 'midnight',
      name: 'Midnight Cyber Dark',
      description: 'Deep OLED cosmic black surfaces for low-light factory control rooms',
      previewClass: 'bg-black border border-slate-800 text-slate-100',
      badge: 'OLED Dark',
    },
  ];

  const uiSizes: {
    id: OverallUiSize;
    name: string;
    scale: string;
    description: string;
    isDefault?: boolean;
  }[] = [
    { id: 'ultra_compact', name: 'Ultra Compact', scale: '85%', description: 'Maximum table density for widescreen grids' },
    { id: 'compact', name: 'Compact', scale: '92%', description: 'More rows on screen for multi-line dashboards' },
    { id: 'cozy', name: 'Cozy Crisp', scale: '96%', description: 'Slightly tightened spacing for 14"–15" laptops' },
    { id: 'standard', name: 'Standard', scale: '100%', description: 'Classic 1:1 desktop scale' },
    { id: 'roomy', name: 'Roomy Touch', scale: '108%', isDefault: true, description: 'Default ergonomic size for desktops & tablets' },
    { id: 'large', name: 'High-Legibility', scale: '116%', description: 'Large crisp typography for QC desks' },
    { id: 'extra_large', name: 'TV / Kiosk', scale: '124%', description: 'Extra-large display scaling for factory monitors' },
  ];

  const sidebarStyles: { id: SidebarStyle; name: string; badge: string; preview: string }[] = [
    { id: 'clean_light', name: 'Clean Light', badge: 'Light', preview: 'bg-white border border-slate-200 text-slate-800' },
    { id: 'dark_slate', name: 'Dark Slate', badge: 'Dark', preview: 'bg-slate-900 border border-slate-800 text-slate-100' },
    { id: 'frosted_glass', name: 'Frosted Glass', badge: 'Blur', preview: 'bg-white/80 backdrop-blur-md border border-slate-200 text-slate-800' },
    { id: 'vibrant_accent', name: 'Brand Gradient', badge: 'Gradient', preview: 'bg-gradient-to-b from-blue-950 via-slate-900 to-indigo-950 text-white' },
    { id: 'deep_indigo', name: 'Deep Indigo', badge: 'Executive', preview: 'bg-indigo-950 text-indigo-100' },
  ];

  const topbarStyles: { id: TopbarStyle; name: string; description: string }[] = [
    { id: 'clean_white', name: 'Clean Sticky', description: 'Crisp topbar with subtle border' },
    { id: 'glassmorphic', name: 'Glassmorphic', description: 'Translucent blur over scrolling content' },
    { id: 'dark_contrast', name: 'High Contrast Dark', description: 'Sleek dark slate header' },
    { id: 'accent_tint', name: 'Accent Tinted', description: 'Softly tinted with brand color' },
  ];

  const cardStyles: { id: CardStyle; name: string; description: string }[] = [
    { id: 'bordered', name: 'Modern Bordered', description: 'Standard 1px subtle borders' },
    { id: 'elevated', name: 'Soft Elevated Shadow', description: 'Ambient shadow with lift on hover' },
    { id: 'glassmorphic', name: 'Frosted Glass Blur', description: 'Translucent surface with backdrop blur' },
    { id: 'flat', name: 'Flat Clean Surfaces', description: 'Border-free solid tiles' },
    { id: 'crisp_pop', name: 'Neo-Brutalist Crisp', description: 'Solid 2px border with tactile shadow pop' },
  ];

  const buttonStyles: { id: ButtonStyle; name: string; previewStyle: string; description: string }[] = [
    { id: 'rounded', name: 'Standard Rounded', previewStyle: 'rounded-xl', description: 'Modern rounded corners' },
    { id: 'pill', name: 'Soft Pill Capsule', previewStyle: 'rounded-full', description: 'Full curved pill shape' },
    { id: 'sharp', name: 'Sharp Industrial', previewStyle: 'rounded-xs', description: 'Crisp technical corners' },
    { id: 'elevated_3d', name: 'Tactile 3D Bevel', previewStyle: 'rounded-xl border-b-4 border-black/30', description: '3D bottom bevel press feel' },
    { id: 'radiant_glow', name: 'Radiant Glow', previewStyle: 'rounded-xl shadow-lg shadow-blue-500/40', description: 'Luminous ambient glow' },
  ];

  const fontOptions: { id: FontFamily; name: string; sample: string; specimen: string; badge?: string }[] = [
    { id: 'inter', name: 'Inter (Default)', sample: 'Clean modern neo-grotesque sans-serif', specimen: 'Style #HM-992 • 84.5%', badge: 'Default' },
    { id: 'jakarta', name: 'Plus Jakarta Sans', sample: 'Sharp modern enterprise SaaS clarity', specimen: 'AQL 1.5 Passed • QC Line 04' },
    { id: 'poppins', name: 'Poppins Geometric', sample: 'Bold circular geometric headings & cards', specimen: 'QMS ERP • Shipment Ready' },
    { id: 'roboto', name: 'Roboto Corporate', sample: 'Classic high-density industrial legibility', specimen: 'PO #48210 • 12,500 Pcs' },
    { id: 'outfit', name: 'Outfit Modern', sample: 'Friendly rounded geometric precision', specimen: 'Buyer Order • Target 98%' },
    { id: 'dm_sans', name: 'DM Sans Crisp', sample: 'Low-contrast minimalist editorial sans', specimen: 'GSM 180 • Ring Spun Cotton' },
    { id: 'space_grotesk', name: 'Space Grotesk Tech', sample: 'Distinctive industrial technical telemetry', specimen: 'EFFICIENCY 91.4% • 08 HR' },
    { id: 'hind_siliguri', name: 'Hind Siliguri (বাংলা + EN)', sample: 'Optimized for English & বাংলা labels', specimen: 'উৎপাদন লাইন ০৪ • Passed', badge: 'বাংলা Ready' },
    { id: 'mono', name: 'JetBrains Mono', sample: 'Tabular monospace for barcodes & lots', specimen: 'LOT-2026-0918 [OK]' },
  ];

  // Live summary labels for collapsed cards
  const activeAccentName = accents.find((a) => a.id === appearance.accentColor)?.name || 'Blue';
  const activeStyleName = overallStyles.find((s) => s.id === appearance.overallStyle)?.name || 'Clean';
  const activeScalePct = appearance.customScalePercent ?? UI_SIZE_PRESETS[appearance.overallSize]?.percent ?? 108;
  const activeSizeName = uiSizes.find((u) => u.id === appearance.overallSize)?.name || 'Roomy';
  const activeCardName = cardStyles.find((c) => c.id === appearance.cardStyle)?.name || 'Bordered';
  const activeBtnName = buttonStyles.find((b) => b.id === appearance.buttonStyle)?.name || 'Rounded';
  const activeFontName = fontOptions.find((f) => f.id === appearance.fontFamily)?.name || 'Inter';

  const customBgCount = [
    appearance.sidebarBgColor,
    appearance.topbarBgColor,
    appearance.pageBgColor,
  ].filter(Boolean).length;

  const SectionShell = ({
    id,
    icon: Icon,
    iconBg,
    title,
    subtitle,
    summaryPill,
    children,
  }: {
    id: AppearanceSectionId;
    icon: React.ElementType;
    iconBg: string;
    title: string;
    subtitle: string;
    summaryPill: string;
    children: React.ReactNode;
  }) => {
    const isOpen = openSection === id;
    return (
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all overflow-hidden ${
          isOpen
            ? 'border-blue-400 dark:border-blue-600 shadow-md ring-2 ring-blue-500/10'
            : 'border-slate-200 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleSection(id)}
          aria-expanded={isOpen}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{title}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300">
              {summaryPill}
            </span>
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                isOpen
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              />
            </div>
          </div>
        </button>

        {isOpen && (
          <div className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-5 animate-in fade-in duration-150">
            {children}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
              Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any category below to open and customize its options.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold animate-in fade-in">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{lastAction}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              resetAppearance();
              setLastAction('Reset to Default');
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </div>
      </div>

      {/* 6 ORGANIZED COLLAPSIBLE APPEARANCE CATEGORIES */}
      <div className="space-y-3">
        {/* 1. THEME & BRAND COLORS */}
        <SectionShell
          id="theme_colors"
          icon={Sun}
          iconBg="bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400"
          title="Theme & Brand Colors"
          subtitle="Switch Light / Dark / System mode and primary accent color"
          summaryPill={`${appearance.theme.charAt(0).toUpperCase() + appearance.theme.slice(1)} • ${activeAccentName}`}
        >
          {/* Theme Mode */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              Theme Mode
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'light', label: 'Light Mode', icon: Sun },
                  { id: 'dark', label: 'Dark Mode', icon: Moon },
                  { id: 'system', label: 'System Auto', icon: Monitor },
                ] as { id: ThemeMode; label: string; icon: React.ElementType }[]
              ).map((m) => {
                const Icon = m.icon;
                const active = appearance.theme === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => triggerChange({ theme: m.id }, m.label)}
                    className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brand Accent Color */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              Primary Accent Color
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {accents.map((acc) => {
                const active = appearance.accentColor === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => triggerChange({ accentColor: acc.id }, acc.name)}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full ${acc.bg} flex items-center justify-center text-white shadow-xs`}
                    >
                      {active && <Check className="w-4 h-4 stroke-[3]" />}
                    </span>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate w-full text-center">
                      {acc.name.split(' ')[1] || acc.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </SectionShell>

        {/* 2. BACKGROUNDS (SIDEBAR, TOPBAR & ALL MODULE PAGES) */}
        <SectionShell
          id="backgrounds"
          icon={Palette}
          iconBg="bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
          title="Backgrounds (Sidebar, Topbar & Pages)"
          subtitle="Customize Sidebar, Topbar, and all module page canvas backgrounds"
          summaryPill={customBgCount > 0 ? `${customBgCount} Custom Active` : 'Style Default'}
        >
          {/* 2A: Sidebar & Topbar side-by-side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Sidebar */}
            <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                  Sidebar Style &amp; Background
                </span>
                {appearance.sidebarBgColor && (
                  <button
                    type="button"
                    onClick={() => triggerChange({ sidebarBgColor: '' }, 'Sidebar Default')}
                    className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {sidebarStyles.map((sb) => {
                  const active = appearance.sidebarStyle === sb.id && !appearance.sidebarBgColor;
                  return (
                    <button
                      key={sb.id}
                      type="button"
                      onClick={() => triggerChange({ sidebarStyle: sb.id, sidebarBgColor: '' }, `Sidebar: ${sb.name}`)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      {sb.name}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {SIDEBAR_BG_PRESETS.map((swatch) => {
                  const isSelected = (appearance.sidebarBgColor || '') === swatch.value;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.name}
                      onClick={() => triggerChange({ sidebarBgColor: swatch.value }, `Sidebar: ${swatch.name}`)}
                      className={`h-8 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        isSelected
                          ? 'ring-2 ring-indigo-600 ring-offset-2 dark:ring-offset-slate-900 border-indigo-600 scale-105'
                          : 'border-slate-300/80 dark:border-slate-700 hover:scale-105'
                      }`}
                      style={{ background: swatch.previewBg }}
                    >
                      {isSelected && (
                        <Check className={`w-3.5 h-3.5 stroke-[3] ${swatch.isDark ? 'text-white' : 'text-indigo-600'}`} />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Custom Sidebar Background Color"
                    value={appearance.sidebarBgColor?.startsWith('#') ? appearance.sidebarBgColor : '#0f172a'}
                    onChange={(e) => triggerChange({ sidebarBgColor: e.target.value }, `Sidebar (${e.target.value})`)}
                    className="w-6 h-6 rounded border border-slate-300 cursor-pointer bg-transparent p-0"
                  />
                  <span>Custom Color</span>
                </label>
                <span className="text-[10px] font-mono font-bold text-slate-500">
                  {appearance.sidebarBgColor
                    ? appearance.sidebarBgColor.startsWith('linear-gradient')
                      ? 'Gradient'
                      : appearance.sidebarBgColor.toUpperCase()
                    : 'Default'}
                </span>
              </div>
            </div>

            {/* Topbar */}
            <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Square className="w-3.5 h-3.5 text-teal-600" />
                  Topbar Style &amp; Background
                </span>
                {appearance.topbarBgColor && (
                  <button
                    type="button"
                    onClick={() => triggerChange({ topbarBgColor: '' }, 'Topbar Default')}
                    className="text-[10px] font-bold text-teal-600 hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {topbarStyles.map((tb) => {
                  const active = appearance.topbarStyle === tb.id && !appearance.topbarBgColor;
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => triggerChange({ topbarStyle: tb.id, topbarBgColor: '' }, `Topbar: ${tb.name}`)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                      }`}
                    >
                      {tb.name}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {TOPBAR_BG_PRESETS.map((swatch) => {
                  const isSelected = (appearance.topbarBgColor || '') === swatch.value;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.name}
                      onClick={() => triggerChange({ topbarBgColor: swatch.value }, `Topbar: ${swatch.name}`)}
                      className={`h-8 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        isSelected
                          ? 'ring-2 ring-teal-600 ring-offset-2 dark:ring-offset-slate-900 border-teal-600 scale-105'
                          : 'border-slate-300/80 dark:border-slate-700 hover:scale-105'
                      }`}
                      style={{ background: swatch.previewBg }}
                    >
                      {isSelected && (
                        <Check className={`w-3.5 h-3.5 stroke-[3] ${swatch.isDark ? 'text-white' : 'text-teal-600'}`} />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Custom Topbar Background Color"
                    value={appearance.topbarBgColor?.startsWith('#') ? appearance.topbarBgColor : '#ffffff'}
                    onChange={(e) => triggerChange({ topbarBgColor: e.target.value }, `Topbar (${e.target.value})`)}
                    className="w-6 h-6 rounded border border-slate-300 cursor-pointer bg-transparent p-0"
                  />
                  <span>Custom Color</span>
                </label>
                <span className="text-[10px] font-mono font-bold text-slate-500">
                  {appearance.topbarBgColor
                    ? appearance.topbarBgColor.startsWith('linear-gradient')
                      ? 'Gradient'
                      : `${appearance.topbarBgColor.toUpperCase()} (${isDarkBackgroundColor(appearance.topbarBgColor) ? 'Light Text' : 'Dark Text'})`
                    : 'Default'}
                </span>
              </div>
            </div>
          </div>

          {/* 2B: Module & All Pages Background */}
          <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                Module &amp; All Pages Background
              </span>
              {appearance.pageBgColor && (
                <button
                  type="button"
                  onClick={() => triggerChange({ pageBgColor: '' }, 'Page Default Background')}
                  className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Reset to Default
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {PAGE_BG_PRESETS.map((swatch) => {
                const isSelected = (appearance.pageBgColor || '') === swatch.value;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.name}
                    onClick={() => triggerChange({ pageBgColor: swatch.value }, `Page: ${swatch.name}`)}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className="w-full h-8 rounded-lg border border-slate-300/80 dark:border-slate-700 flex items-center justify-center"
                      style={{ background: swatch.previewBg }}
                    >
                      {isSelected && (
                        <Check className={`w-3.5 h-3.5 stroke-[3] ${swatch.isDark ? 'text-white' : 'text-blue-600'}`} />
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 truncate w-full text-center">
                      {swatch.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="color"
                  aria-label="Custom Module Page Background Color"
                  value={appearance.pageBgColor?.startsWith('#') ? appearance.pageBgColor : '#eff4fb'}
                  onChange={(e) => triggerChange({ pageBgColor: e.target.value }, `Page (${e.target.value})`)}
                  className="w-6 h-6 rounded border border-slate-300 cursor-pointer bg-transparent p-0"
                />
                <span>Pick Any Custom Page Background Color</span>
              </label>
              <span className="text-[10px] font-mono font-bold text-slate-500">
                {appearance.pageBgColor
                  ? appearance.pageBgColor.startsWith('linear-gradient')
                    ? 'Gradient'
                    : appearance.pageBgColor.toUpperCase()
                  : 'Theme Default'}
              </span>
            </div>
          </div>
        </SectionShell>

        {/* 3. OVERALL UI STYLE */}
        <SectionShell
          id="ui_style"
          icon={Sparkles}
          iconBg="bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400"
          title="Overall UI Style"
          subtitle="Choose global design language (Clean, Brutalist, Glassmorphism, Blueprint, OLED)"
          summaryPill={activeStyleName}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {overallStyles.map((st) => {
              const isSelected = appearance.overallStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => triggerChange({ overallStyle: st.id }, st.name)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isSelected
                      ? 'border-purple-600 bg-purple-50/50 dark:bg-purple-950/30 ring-2 ring-purple-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-slate-50/50 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 ${st.previewClass}`}>
                        Aa
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{st.name}</div>
                        <span className="text-[10px] text-slate-500">{st.badge}</span>
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{st.description}</p>
                </button>
              );
            })}
          </div>
        </SectionShell>

        {/* 4. DISPLAY SIZE & ZOOM */}
        <SectionShell
          id="size_zoom"
          icon={Maximize2}
          iconBg="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
          title="Display Size & Zoom"
          subtitle="Adjust interface scaling density from Ultra Compact (85%) to Kiosk (124%)"
          summaryPill={`${activeSizeName} • ${activeScalePct}%`}
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {uiSizes.map((sz) => {
              const isSelected = appearance.overallSize === sz.id && appearance.customScalePercent === null;
              return (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => triggerChange({ overallSize: sz.id, customScalePercent: null }, `${sz.name} (${sz.scale})`)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-slate-50/50 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">{sz.scale}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">{sz.name}</div>
                </button>
              );
            })}
          </div>

          {/* Custom Zoom Slider */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Custom Zoom Scale (80% – 130%)
            </div>
            <div className="flex items-center gap-3 sm:w-80">
              <Minimize2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="range"
                min={80}
                max={130}
                step={1}
                aria-label="Custom UI Scale Percentage"
                value={activeScalePct}
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  triggerChange({ customScalePercent: pct }, `Zoom ${pct}%`);
                }}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <span className="font-mono text-xs font-black text-emerald-600 w-10 text-right shrink-0">
                {activeScalePct}%
              </span>
              {appearance.customScalePercent !== null && (
                <button
                  type="button"
                  onClick={() => triggerChange({ overallSize: 'roomy', customScalePercent: null }, 'Default Zoom')}
                  className="px-2 py-1 text-[10px] font-bold rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </SectionShell>

        {/* 5. CARDS & BUTTONS */}
        <SectionShell
          id="cards_buttons"
          icon={Sliders}
          iconBg="bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
          title="Cards & Buttons"
          subtitle="Customize card elevation, borders, and button shape feedback"
          summaryPill={`${activeCardName.split(' ')[0]} • ${activeBtnName.split(' ')[0]}`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Cards */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                Card Style
              </label>
              <div className="space-y-2">
                {cardStyles.map((cd) => {
                  const active = appearance.cardStyle === cd.id;
                  return (
                    <button
                      key={cd.id}
                      type="button"
                      onClick={() => triggerChange({ cardStyle: cd.id }, cd.name)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{cd.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{cd.description}</div>
                      </div>
                      {active && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Buttons */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <CircleDot className="w-3.5 h-3.5 text-rose-600" />
                Button Style
              </label>
              <div className="space-y-2">
                {buttonStyles.map((bt) => {
                  const active = appearance.buttonStyle === bt.id;
                  return (
                    <button
                      key={bt.id}
                      type="button"
                      onClick={() => triggerChange({ buttonStyle: bt.id }, bt.name)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        active
                          ? 'border-rose-600 bg-rose-50/50 dark:bg-rose-950/30 ring-2 ring-rose-500/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`px-2.5 py-1 bg-blue-600 text-white text-[10px] font-bold shrink-0 ${bt.previewStyle}`}>
                          Btn
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{bt.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">{bt.description}</div>
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SectionShell>

        {/* 6. TYPOGRAPHY & ACCESSIBILITY */}
        <SectionShell
          id="typography"
          icon={Type}
          iconBg="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400"
          title="Typography & Accessibility"
          subtitle="Adjust global font size, font family (English & বাংলা), animations, and contrast"
          summaryPill={`${activeFontName.split(' (')[0]} • ${(FONT_SIZE_PRESETS[appearance.fontSize] || FONT_SIZE_PRESETS.medium).label}`}
        >
          {/* Font Size Selector (Small, Medium, Large, Very Large) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-indigo-600" />
                Global Font Size
              </label>
              <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {(FONT_SIZE_PRESETS[appearance.fontSize] || FONT_SIZE_PRESETS.medium).label} ({(FONT_SIZE_PRESETS[appearance.fontSize] || FONT_SIZE_PRESETS.medium).percent}%)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                ['small', 'medium', 'large', 'very_large'] as FontSizeOption[]
              ).map((sizeKey) => {
                const preset = FONT_SIZE_PRESETS[sizeKey];
                const active = appearance.fontSize === sizeKey;
                return (
                  <button
                    key={sizeKey}
                    type="button"
                    onClick={() => triggerChange({ fontSize: sizeKey }, `Font Size: ${preset.label}`)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-extrabold text-slate-900 dark:text-white leading-none"
                        style={{ fontSize: `${preset.previewPx}px` }}
                      >
                        Aa
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                          {preset.percent}%
                        </span>
                        {active && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {preset.label}
                      </div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        {preset.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Family Selector */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              Font Family (English &amp; বাংলা)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {fontOptions.map((font) => {
              const active = appearance.fontFamily === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => triggerChange({ fontFamily: font.id }, font.name)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{font.name}</span>
                    {active && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </div>
                  <div
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate"
                    style={{ fontFamily: FONT_FAMILY_STACKS[font.id] }}
                  >
                    {font.specimen}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{font.sample}</div>
                </button>
              );
            })}
            </div>
          </div>

          {/* Animations & High Contrast */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                triggerChange(
                  { enableAnimations: !appearance.enableAnimations },
                  !appearance.enableAnimations ? 'Animations Enabled' : 'Animations Reduced'
                )
              }
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
            >
              <div className="text-left">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Smooth UI Animations</div>
                <div className="text-[11px] text-slate-500">Transitions &amp; micro-interactions</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  appearance.enableAnimations
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {appearance.enableAnimations ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerChange(
                  { highContrast: !appearance.highContrast },
                  !appearance.highContrast ? 'High Contrast ON' : 'High Contrast OFF'
                )
              }
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
            >
              <div className="text-left">
                <div className="text-xs font-bold text-slate-900 dark:text-white">High Contrast Mode</div>
                <div className="text-[11px] text-slate-500">Sharper borders for bright factory floors</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  appearance.highContrast
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {appearance.highContrast ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </SectionShell>
      </div>
    </div>
  );
}
