'use client';

import React from 'react';
import type { SettingsTabId } from '@/components/views/SettingsView';

export type SettingsCategoryGroup = 'core' | 'security' | 'system';

export interface SettingsCardMeta {
  group: SettingsCategoryGroup;
  accentBg: string;
  accentBorder: string;
  badgeClasses: string;
  hoverRing: string;
  highlights: string[];
  protectedByPassword?: boolean;
}

export const SETTINGS_CARD_META: Record<SettingsTabId, SettingsCardMeta> = {
  overview: {
    group: 'core',
    accentBg: 'from-blue-50 via-indigo-50/70 to-sky-50/40 dark:from-blue-950/50 dark:via-indigo-950/30 dark:to-slate-900',
    accentBorder: 'border-blue-200/80 dark:border-blue-900/60',
    badgeClasses: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
    hoverRing: 'hover:border-blue-400 hover:shadow-blue-500/10',
    highlights: ['Live Status', 'Milestones', 'Quick Launch'],
  },
  general: {
    group: 'core',
    accentBg: 'from-emerald-50 via-teal-50/70 to-cyan-50/40 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900',
    accentBorder: 'border-emerald-200/80 dark:border-emerald-900/60',
    badgeClasses: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
    hoverRing: 'hover:border-emerald-400 hover:shadow-emerald-500/10',
    highlights: ['ERP Brand', 'Company Info', 'AQL Rules'],
  },
  appearance: {
    group: 'core',
    accentBg: 'from-violet-50 via-fuchsia-50/70 to-pink-50/40 dark:from-violet-950/50 dark:via-fuchsia-950/30 dark:to-slate-900',
    accentBorder: 'border-violet-200/80 dark:border-violet-900/60',
    badgeClasses: 'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-800',
    hoverRing: 'hover:border-violet-400 hover:shadow-violet-500/10',
    highlights: ['Themes', 'Sidebar UI', 'Accents'],
  },
  export_templates: {
    group: 'core',
    accentBg: 'from-amber-50 via-orange-50/70 to-yellow-50/40 dark:from-amber-950/50 dark:via-orange-950/30 dark:to-slate-900',
    accentBorder: 'border-amber-200/80 dark:border-amber-900/60',
    badgeClasses: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    hoverRing: 'hover:border-amber-400 hover:shadow-amber-500/10',
    highlights: ['PDF Header', 'Signatures', 'Print Layout'],
  },
  notification: {
    group: 'core',
    accentBg: 'from-rose-50 via-pink-50/70 to-orange-50/40 dark:from-rose-950/50 dark:via-pink-950/30 dark:to-slate-900',
    accentBorder: 'border-rose-200/80 dark:border-rose-900/60',
    badgeClasses: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
    hoverRing: 'hover:border-rose-400 hover:shadow-rose-500/10',
    highlights: ['QMS Alerts', 'Quiet Hours', 'Channels'],
  },
  user_profile: {
    group: 'security',
    accentBg: 'from-sky-50 via-blue-50/70 to-cyan-50/40 dark:from-sky-950/50 dark:via-blue-950/30 dark:to-slate-900',
    accentBorder: 'border-sky-200/80 dark:border-sky-900/60',
    badgeClasses: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
    hoverRing: 'hover:border-sky-400 hover:shadow-sky-500/10',
    highlights: ['My Identity', 'Avatar', 'Password'],
  },
  users_rbac: {
    group: 'security',
    accentBg: 'from-indigo-50 via-blue-50/70 to-violet-50/40 dark:from-indigo-950/50 dark:via-blue-950/30 dark:to-slate-900',
    accentBorder: 'border-indigo-200/80 dark:border-indigo-900/60',
    badgeClasses: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
    hoverRing: 'hover:border-indigo-400 hover:shadow-indigo-500/10',
    highlights: ['Accounts', 'Role Matrix', 'Permissions'],
  },
  security_privacy: {
    group: 'security',
    accentBg: 'from-red-50 via-rose-50/70 to-amber-50/40 dark:from-red-950/50 dark:via-rose-950/30 dark:to-slate-900',
    accentBorder: 'border-red-200/80 dark:border-red-900/60',
    badgeClasses: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800',
    hoverRing: 'hover:border-red-400 hover:shadow-red-500/10',
    highlights: ['2FA TOTP', 'Password Policy', 'IP Whitelist'],
  },
  audit_trails: {
    group: 'security',
    accentBg: 'from-slate-100 via-zinc-50/80 to-blue-50/40 dark:from-slate-800/80 dark:via-slate-900 dark:to-blue-950/30',
    accentBorder: 'border-slate-300/80 dark:border-slate-700',
    badgeClasses: 'bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    hoverRing: 'hover:border-slate-400 hover:shadow-slate-500/10',
    highlights: ['Event Logs', 'Forensics', 'CSV Export'],
  },
  database_backup: {
    group: 'system',
    accentBg: 'from-rose-50 via-indigo-50/60 to-blue-50/50 dark:from-rose-950/40 dark:via-indigo-950/40 dark:to-slate-900',
    accentBorder: 'border-indigo-200/80 dark:border-indigo-900/60',
    badgeClasses: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
    hoverRing: 'hover:border-rose-400 hover:shadow-rose-500/10',
    highlights: ['MySQL Setup', 'Snapshots', 'Setup Wizard'],
    protectedByPassword: true,
  },
  system_status: {
    group: 'system',
    accentBg: 'from-teal-50 via-emerald-50/70 to-cyan-50/40 dark:from-teal-950/50 dark:via-emerald-950/30 dark:to-slate-900',
    accentBorder: 'border-teal-200/80 dark:border-teal-900/60',
    badgeClasses: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/70 dark:text-teal-300 dark:border-teal-800',
    hoverRing: 'hover:border-teal-400 hover:shadow-teal-500/10',
    highlights: ['CPU & RAM', 'MySQL Ping', 'LAN URLs'],
  },
  cloud_integration: {
    group: 'system',
    accentBg: 'from-cyan-50 via-sky-50/70 to-indigo-50/40 dark:from-cyan-950/50 dark:via-sky-950/30 dark:to-slate-900',
    accentBorder: 'border-cyan-200/80 dark:border-cyan-900/60',
    badgeClasses: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/70 dark:text-cyan-300 dark:border-cyan-800',
    hoverRing: 'hover:border-cyan-400 hover:shadow-cyan-500/10',
    highlights: ['S3 / R2', 'Webhooks', 'API Sync'],
  },
};

interface SettingsCardArtworkProps {
  tabId: SettingsTabId;
  compact?: boolean;
}

export function SettingsCardArtwork({ tabId, compact = false }: SettingsCardArtworkProps) {
  const sizeCls = compact ? 'w-11 h-11' : 'w-full h-24';

  const renderSvg = () => {
    switch (tabId) {
      case 'overview':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="16" y="14" width="66" height="30" rx="8" fill="#2563EB" fillOpacity="0.16" stroke="#2563EB" strokeWidth="1.5" />
            <rect x="24" y="22" width="22" height="5" rx="2.5" fill="#2563EB" />
            <rect x="24" y="31" width="42" height="4" rx="2" fill="#60A5FA" />
            <rect x="92" y="14" width="72" height="30" rx="8" fill="#4F46E5" fillOpacity="0.14" stroke="#4F46E5" strokeWidth="1.5" />
            <circle cx="106" cy="29" r="7" fill="#4F46E5" fillOpacity="0.25" stroke="#4F46E5" strokeWidth="1.5" />
            <path d="M103 29l2 2 4-4" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="119" y="24" width="34" height="4" rx="2" fill="#4F46E5" />
            <rect x="119" y="31" width="24" height="3.5" rx="1.75" fill="#818CF8" />
            <rect x="16" y="52" width="148" height="30" rx="8" fill="#FFFFFF" fillOpacity="0.8" stroke="#93C5FD" strokeWidth="1.5" />
            <rect x="26" y="61" width="32" height="12" rx="4" fill="#DBEAFE" />
            <rect x="64" y="61" width="46" height="12" rx="4" fill="#E0E7FF" />
            <rect x="116" y="61" width="38" height="12" rx="4" fill="#2563EB" />
          </svg>
        );
      case 'general':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="26" y="34" width="46" height="48" rx="6" fill="#10B981" fillOpacity="0.15" stroke="#059669" strokeWidth="1.6" />
            <rect x="34" y="44" width="8" height="8" rx="2" fill="#10B981" />
            <rect x="46" y="44" width="8" height="8" rx="2" fill="#10B981" />
            <rect x="58" y="44" width="8" height="8" rx="2" fill="#34D399" />
            <rect x="34" y="57" width="8" height="8" rx="2" fill="#34D399" />
            <rect x="46" y="57" width="8" height="8" rx="2" fill="#10B981" />
            <rect x="58" y="57" width="8" height="8" rx="2" fill="#10B981" />
            <path d="M72 82V42l22-12v12l22-12v52H72Z" fill="#0D9488" fillOpacity="0.16" stroke="#0D9488" strokeWidth="1.6" strokeLinejoin="round" />
            <rect x="124" y="18" width="36" height="36" rx="10" fill="#059669" />
            <path d="M135 36l5 5 10-10" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="124" y="62" width="36" height="6" rx="3" fill="#6EE7B7" />
            <rect x="124" y="72" width="24" height="5" rx="2.5" fill="#A7F3D0" />
          </svg>
        );
      case 'appearance':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="18" y="14" width="144" height="68" rx="12" fill="#FFFFFF" fillOpacity="0.85" stroke="#C4B5FD" strokeWidth="1.6" />
            <rect x="24" y="20" width="30" height="56" rx="7" fill="#7C3AED" fillOpacity="0.18" />
            <rect x="30" y="28" width="18" height="4" rx="2" fill="#7C3AED" />
            <rect x="30" y="37" width="14" height="3.5" rx="1.75" fill="#A78BFA" />
            <rect x="30" y="45" width="16" height="3.5" rx="1.75" fill="#A78BFA" />
            <circle cx="78" cy="36" r="10" fill="#7C3AED" />
            <circle cx="104" cy="36" r="10" fill="#EC4899" />
            <circle cx="130" cy="36" r="10" fill="#0EA5E9" />
            <rect x="66" y="56" width="84" height="14" rx="7" fill="#F5F3FF" stroke="#DDD6FE" strokeWidth="1.3" />
            <circle cx="76" cy="63" r="4" fill="#7C3AED" />
            <rect x="86" y="61" width="44" height="4" rx="2" fill="#8B5CF6" />
          </svg>
        );
      case 'notification':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <circle cx="76" cy="48" r="26" fill="#F43F5E" fillOpacity="0.12" />
            <path d="M76 28c-9 0-15 6.5-15 15v9l-4 5h38l-4-5v-9c0-8.5-6-15-15-15Z" fill="#FB7185" fillOpacity="0.3" stroke="#E11D48" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M71 62a5 5 0 0 0 10 0" stroke="#E11D48" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="92" cy="30" r="7" fill="#E11D48" />
            <text x="92" y="33.5" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800">3</text>
            <rect x="112" y="24" width="52" height="14" rx="7" fill="#FFFFFF" stroke="#FDA4AF" strokeWidth="1.3" />
            <circle cx="121" cy="31" r="3" fill="#F43F5E" />
            <rect x="128" y="29" width="28" height="4" rx="2" fill="#FDA4AF" />
            <rect x="112" y="45" width="52" height="14" rx="7" fill="#FFFFFF" stroke="#FDBA74" strokeWidth="1.3" />
            <circle cx="121" cy="52" r="3" fill="#F97316" />
            <rect x="128" y="50" width="24" height="4" rx="2" fill="#FDBA74" />
            <rect x="112" y="66" width="42" height="10" rx="5" fill="#FFE4E6" />
          </svg>
        );
      case 'users_rbac':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <circle cx="90" cy="24" r="10" fill="#4F46E5" fillOpacity="0.22" stroke="#4F46E5" strokeWidth="1.8" />
            <path d="M90 34v12M90 46H46v10M90 46v10M90 46h44v10" stroke="#818CF8" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="28" y="56" width="36" height="24" rx="7" fill="#FFFFFF" stroke="#6366F1" strokeWidth="1.5" />
            <circle cx="46" cy="65" r="4" fill="#6366F1" />
            <rect x="37" y="72" width="18" height="3.5" rx="1.75" fill="#A5B4FC" />
            <rect x="72" y="56" width="36" height="24" rx="7" fill="#4F46E5" />
            <circle cx="90" cy="65" r="4" fill="#FFFFFF" />
            <rect x="81" y="72" width="18" height="3.5" rx="1.75" fill="#C7D2FE" />
            <rect x="116" y="56" width="36" height="24" rx="7" fill="#FFFFFF" stroke="#6366F1" strokeWidth="1.5" />
            <circle cx="134" cy="65" r="4" fill="#6366F1" />
            <rect x="125" y="72" width="18" height="3.5" rx="1.75" fill="#A5B4FC" />
          </svg>
        );
      case 'system_status':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="16" y="16" width="148" height="64" rx="12" fill="#0F172A" fillOpacity="0.06" stroke="#14B8A6" strokeWidth="1.5" />
            <path d="M24 54h26l10-20 12 32 12-24 10 12h62" stroke="#0D9488" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="146" cy="28" r="5" fill="#10B981" />
            <rect x="26" y="24" width="38" height="5" rx="2.5" fill="#0D9488" fillOpacity="0.6" />
            <rect x="26" y="68" width="28" height="4" rx="2" fill="#5EEAD4" />
            <rect x="62" y="68" width="36" height="4" rx="2" fill="#2DD4BF" />
          </svg>
        );
      case 'database_backup':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <ellipse cx="64" cy="26" rx="28" ry="9" fill="#4F46E5" fillOpacity="0.22" stroke="#4F46E5" strokeWidth="1.7" />
            <path d="M36 26v42c0 5 12.5 9 28 9s28-4 28-9V26" stroke="#4F46E5" strokeWidth="1.7" />
            <path d="M36 47c0 5 12.5 9 28 9s28-4 28-9" stroke="#6366F1" strokeWidth="1.5" />
            <circle cx="128" cy="48" r="22" fill="#FFFFFF" stroke="#E11D48" strokeWidth="1.8" />
            <rect x="120" y="45" width="16" height="13" rx="3" fill="#E11D48" />
            <path d="M123 45v-4a5 5 0 0 1 10 0v4" stroke="#E11D48" strokeWidth="2" strokeLinecap="round" />
            <circle cx="128" cy="51.5" r="1.8" fill="#FFFFFF" />
          </svg>
        );
      case 'export_templates':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="44" y="12" width="92" height="72" rx="9" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.7" />
            <rect x="52" y="20" width="76" height="16" rx="4" fill="#FEF3C7" stroke="#FBBF24" strokeWidth="1.2" />
            <rect x="58" y="25" width="12" height="6" rx="2" fill="#D97706" />
            <rect x="75" y="25" width="38" height="3" rx="1.5" fill="#B45309" />
            <rect x="75" y="30" width="26" height="2.5" rx="1.25" fill="#F59E0B" />
            <rect x="52" y="43" width="76" height="4" rx="2" fill="#E2E8F0" />
            <rect x="52" y="51" width="60" height="4" rx="2" fill="#E2E8F0" />
            <rect x="52" y="59" width="68" height="4" rx="2" fill="#E2E8F0" />
            <path d="M54 74h22M104 74h22" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        );
      case 'audit_trails':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <path d="M44 20v56" stroke="#94A3B8" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="44" cy="24" r="6" fill="#2563EB" />
            <rect x="58" y="17" width="98" height="14" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
            <rect x="66" y="22" width="48" height="4" rx="2" fill="#334155" />
            <circle cx="44" cy="48" r="6" fill="#10B981" />
            <rect x="58" y="41" width="98" height="14" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
            <rect x="66" y="46" width="62" height="4" rx="2" fill="#334155" />
            <circle cx="44" cy="72" r="6" fill="#F59E0B" />
            <rect x="58" y="65" width="98" height="14" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
            <rect x="66" y="70" width="40" height="4" rx="2" fill="#334155" />
          </svg>
        );
      case 'security_privacy':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <path d="M90 14l32 12v22c0 17-12.5 29-32 36-19.5-7-32-19-32-36V26l32-12Z" fill="#EF4444" fillOpacity="0.14" stroke="#DC2626" strokeWidth="1.9" strokeLinejoin="round" />
            <rect x="80" y="44" width="20" height="16" rx="4" fill="#DC2626" />
            <path d="M84 44v-5a6 6 0 0 1 12 0v5" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="90" cy="52" r="2.2" fill="#FFFFFF" />
            <rect x="20" y="34" width="26" height="10" rx="5" fill="#FEE2E2" stroke="#FCA5A5" strokeWidth="1.2" />
            <rect x="134" y="50" width="26" height="10" rx="5" fill="#FEE2E2" stroke="#FCA5A5" strokeWidth="1.2" />
          </svg>
        );
      case 'user_profile':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="24" y="16" width="132" height="64" rx="14" fill="#FFFFFF" fillOpacity="0.9" stroke="#7DD3FC" strokeWidth="1.6" />
            <circle cx="58" cy="48" r="18" fill="#0284C7" fillOpacity="0.16" stroke="#0284C7" strokeWidth="1.7" />
            <circle cx="58" cy="43" r="6" fill="#0284C7" />
            <path d="M46 58c2.5-5 7-7 12-7s9.5 2 12 7" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
            <rect x="88" y="32" width="52" height="6" rx="3" fill="#0369A1" />
            <rect x="88" y="44" width="38" height="4.5" rx="2.25" fill="#38BDF8" />
            <rect x="88" y="55" width="46" height="10" rx="5" fill="#E0F2FE" />
          </svg>
        );
      case 'cloud_integration':
        return (
          <svg viewBox="0 0 180 96" className="w-full h-full" fill="none" aria-hidden="true">
            <path d="M56 64h68a14 14 0 0 0 2-27.8A22 22 0 0 0 84 24a20 20 0 0 0-19.2 14.6A13 13 0 0 0 56 64Z" fill="#06B6D4" fillOpacity="0.18" stroke="#0891B2" strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M82 54V40m0 0l-5 5m5-5l5 5" stroke="#0891B2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M102 42v14m0 0l-5-5m5 5l5-5" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="48" cy="76" r="4" fill="#06B6D4" />
            <circle cx="90" cy="76" r="4" fill="#2563EB" />
            <circle cx="132" cy="76" r="4" fill="#6366F1" />
            <path d="M52 76h34M94 76h34" stroke="#94A3B8" strokeWidth="1.4" strokeDasharray="3 2" />
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={`${sizeCls} rounded-xl bg-gradient-to-br ${SETTINGS_CARD_META[tabId].accentBg} border ${SETTINGS_CARD_META[tabId].accentBorder} flex items-center justify-center overflow-hidden transition-transform duration-300 group-hover:scale-[1.03]`}
    >
      <div className="w-full h-full transition-transform duration-300 group-hover:-translate-y-0.5">
        {renderSvg()}
      </div>
    </div>
  );
}
