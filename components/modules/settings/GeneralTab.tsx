'use client';

import React, { useState, useEffect } from 'react';
import {
  Building2,
  Globe,
  Scale,
  Mail,
  Save,
  Check,
  RefreshCw,
  AlertCircle,
  Clock,
  Image as ImageIcon,
  Upload,
  FileText,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Sun,
  Moon,
  RotateCcw,
} from 'lucide-react';

export interface GeneralSettings {
  // ERP Identity
  erpName: string;
  erpTagline: string;
  erpLogoUrl: string;
  loginBgLightUrl?: string;
  loginBgDarkUrl?: string;

  // Company Profile
  companyLegalName: string;
  tradeName: string;
  companyDescription: string;
  plantCode: string;
  unitName: string;

  // Addresses
  hqAddress: string;
  hqCity: string;
  hqCountry: string;
  factoryAddress: string;

  // Registrations & Compliance
  tradeLicenseNo: string;
  taxIdentificationNo: string;
  vatRegistrationNo: string;
  bgmeaRegNo: string;

  // Contact Info
  officialEmail: string;
  supportPhone: string;
  websiteUrl: string;

  // Operations & Regional Localization
  timezone: string;
  currency: string;
  dateFormat: string;
  fiscalYearStart: string;

  // Quality Tolerances
  aqlFabricInward: string;
  aqlSewingInline: string;
  aqlPackingFinal: string;
  astmMaxPoints: number;

  lastUpdatedAt?: string;
}

const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  erpName: 'Garments ERP',
  erpTagline: 'Precision Quality, Production & Global Compliance Suite',
  erpLogoUrl: '',
  loginBgLightUrl: '',
  loginBgDarkUrl: '',

  companyLegalName: 'Valiant Garments Manufacturing Ltd.',
  tradeName: 'Valiant Apparel Global',
  companyDescription:
    'Tier-1 export-oriented woven & knit apparel manufacturing group operating across Dhaka and Chittagong. Certified by ISO 9001:2026, WRAP, and OEKO-TEX Standard 100.',
  plantCode: 'FAC-BD-01',
  unitName: 'Unit 01 - Main Export Complex',

  hqAddress: 'Plot 42, Export Processing Zone, Sector 03',
  hqCity: 'Dhaka',
  hqCountry: 'Bangladesh',
  factoryAddress: 'Complex 14, Gazipur Industrial Area, Dhaka Division',

  tradeLicenseNo: 'TRAD/DNCC/2026/08912',
  taxIdentificationNo: 'TIN-48920194821',
  vatRegistrationNo: 'BIN-00291048201',
  bgmeaRegNo: 'BGMEA-REG-7721',

  officialEmail: 'qms.operations@valiantgarments.com',
  supportPhone: '+880 2 9845120',
  websiteUrl: 'https://valiantgarments.com',

  timezone: 'Asia/Dhaka (GMT+6)',
  currency: 'USD ($)',
  dateFormat: 'YYYY-MM-DD',
  fiscalYearStart: 'January',

  aqlFabricInward: '1.5',
  aqlSewingInline: '2.5',
  aqlPackingFinal: '1.5',
  astmMaxPoints: 28,
};

const LOGO_PRESETS = [
  {
    name: 'Industrial Shield (Blue)',
    url: 'https://images.unsplash.com/photo-1542744094-3a31f272c490?w=120&h=120&fit=crop&q=80',
  },
  {
    name: 'Textile Fabric Loom (Teal)',
    url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=120&h=120&fit=crop&q=80',
  },
  {
    name: 'Modern Geometric (Navy)',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&h=120&fit=crop&q=80',
  },
];

export function GeneralTab() {
  const [form, setForm] = useState<GeneralSettings>(DEFAULT_GENERAL_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const logoFileInputRef = React.useRef<HTMLInputElement>(null);
  const loginBgLightInputRef = React.useRef<HTMLInputElement>(null);
  const loginBgDarkInputRef = React.useRef<HTMLInputElement>(null);
  const [compressingBg, setCompressingBg] = useState<'light' | 'dark' | null>(null);

  const compressLoginBackground = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.onload = (ev) => {
        const src = ev.target?.result as string;
        if (!src) return reject(new Error('Empty image data.'));
        const img = new window.Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const maxW = 1920;
          const maxH = 1080;
          let targetW = img.naturalWidth || img.width;
          let targetH = img.naturalHeight || img.height;
          if (targetW > maxW) {
            targetH = Math.round((targetH * maxW) / targetW);
            targetW = maxW;
          }
          if (targetH > maxH) {
            targetW = Math.round((targetW * maxH) / targetH);
            targetH = maxH;
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, targetW);
          canvas.height = Math.max(1, targetH);
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(src);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          try {
            const optimized = canvas.toDataURL('image/jpeg', 0.84);
            resolve(optimized);
          } catch {
            resolve(src);
          }
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    });

  const handleLoginBgUpload = async (
    variant: 'light' | 'dark',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select an image file (JPG, PNG, or WebP).' });
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Source wallpaper must be smaller than 12MB.' });
      return;
    }

    setCompressingBg(variant);
    try {
      const optimizedDataUrl = await compressLoginBackground(file);
      const fieldKey = variant === 'light' ? 'loginBgLightUrl' : 'loginBgDarkUrl';
      setForm((prev) => ({ ...prev, [fieldKey]: optimizedDataUrl }));
      setStatusMessage({
        type: 'success',
        text: `${variant === 'light' ? 'Light / Main' : 'Dark Mode'} login wallpaper optimized to HD! Click "Save Settings" to apply globally for all users.`,
      });
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to process background image.' });
    } finally {
      setCompressingBg(null);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select an image file (PNG, JPG, SVG, WebP).' });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Logo image must be smaller than 2MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        setForm((prev) => ({ ...prev, erpLogoUrl: dataUrl }));
        // Immediately sync to PDF header settings in localStorage so PDF Export tab updates
        try {
          const existingPdf = localStorage.getItem('garments_erp_pdf_header_settings');
          if (existingPdf) {
            const parsed = JSON.parse(existingPdf);
            parsed.logoUrl = dataUrl;
            parsed.showLogo = true;
            localStorage.setItem('garments_erp_pdf_header_settings', JSON.stringify(parsed));
          }
        } catch {}
        window.dispatchEvent(
          new CustomEvent('erp_general_settings_updated', {
            detail: { ...form, erpLogoUrl: dataUrl },
          })
        );
        setStatusMessage({
          type: 'success',
          text: 'Company logo uploaded and synchronized with PDF Export Settings! Click "Save Settings" to persist.',
        });
        setTimeout(() => setStatusMessage(null), 4000);
      }
    };
    reader.onerror = () => {
      setStatusMessage({ type: 'error', text: 'Failed to read the logo file.' });
    };
    reader.readAsDataURL(file);
  };

  // Load from real backend API or localStorage fallback
  useEffect(() => {
    let isMounted = true;
    async function loadSettings() {
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('garments_erp_general_settings') : null;
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            if (isMounted) setForm((prev) => ({ ...prev, ...parsed }));
          } catch {
            // fallback
          }
        }

        const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
        const res = await fetch('/api/modules/system_settings', {
          headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
        });
        if (res.ok) {
          const json = await res.json();
          if (isMounted && json.data && typeof json.data === 'object') {
            setForm((prev) => ({ ...prev, ...json.data }));
          }
        }
      } catch (err) {
        console.warn('Failed loading general settings, using defaults:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    const payload = {
      ...form,
      lastUpdatedAt: new Date().toISOString(),
    };

    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('garments_erp_general_settings', JSON.stringify(payload));
        // Also sync company identity & logo into PDF Header settings
        try {
          const existingPdf = localStorage.getItem('garments_erp_pdf_header_settings');
          if (existingPdf) {
            const parsed = JSON.parse(existingPdf);
            if (parsed.autoSyncWithGeneral !== false) {
              if (payload.erpLogoUrl) {
                parsed.logoUrl = payload.erpLogoUrl;
                parsed.showLogo = true;
              }
              parsed.companyName = payload.companyLegalName || payload.tradeName || parsed.companyName;
              parsed.companySubtitle = payload.erpTagline || parsed.companySubtitle;
              parsed.factoryAddress = payload.factoryAddress || payload.hqAddress || parsed.factoryAddress;
              parsed.phone = payload.supportPhone || parsed.phone;
              parsed.email = payload.officialEmail || parsed.email;
              parsed.website = payload.websiteUrl || parsed.website;
              localStorage.setItem('garments_erp_pdf_header_settings', JSON.stringify(parsed));
            }
          }
        } catch {}
        window.dispatchEvent(new CustomEvent('erp_general_settings_updated', { detail: payload }));
      }

      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      const res = await fetch('/api/modules/system_settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify({ data: payload }),
      });

      if (res.ok) {
        setForm(payload);
        setStatusMessage({
          type: 'success',
          text: 'General ERP settings and organization profile saved and synchronized across all modules and PDF headers!',
        });
      } else {
        const errJson = await res.json();
        setStatusMessage({ type: 'error', text: errJson.error || 'Failed to save settings to server.' });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Network error saving settings.' });
    } finally {
      setSaving(false);
      setTimeout(() => setStatusMessage(null), 4000);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-blue-600/10 via-indigo-600/10 to-transparent border border-blue-200/60 dark:border-blue-900/40">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-blue-600 text-white shadow-md shadow-blue-500/20">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              General System Settings &amp; Company Profile
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure ERP branding, company identity, factory addresses, compliance licenses, and quality thresholds.
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/25 transition-all disabled:opacity-50 cursor-pointer"
        >
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving Changes...' : 'Save Settings'}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs font-semibold border animate-in fade-in ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <Check className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* 1. ERP BRANDING & LOGO */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <ImageIcon className="w-4 h-4 text-blue-600" />
          ERP Branding &amp; System Logo
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Logo Preview & Uploader (4 cols) */}
          <div className="lg:col-span-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Company &amp; System Logo
              </label>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Auto-syncs to PDF
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 flex items-center justify-center overflow-hidden shadow-xs shrink-0 p-1">
                {form.erpLogoUrl ? (
                  <img
                    src={form.erpLogoUrl}
                    alt="ERP Logo"
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1542744094-3a31f272c490?w=120&h=120&fit=crop&q=80';
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 text-center p-2">
                    <Building2 className="w-8 h-8 text-blue-600 mb-1" />
                    <span className="text-[9px] font-bold">No Logo</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 min-w-0 flex-1">
                <input
                  ref={logoFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
                <button
                  type="button"
                  onClick={() => logoFileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo File</span>
                </button>
                {form.erpLogoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, erpLogoUrl: '' }));
                      try {
                        const existingPdf = localStorage.getItem('garments_erp_pdf_header_settings');
                        if (existingPdf) {
                          const parsed = JSON.parse(existingPdf);
                          parsed.logoUrl = '';
                          localStorage.setItem('garments_erp_pdf_header_settings', JSON.stringify(parsed));
                        }
                      } catch {}
                    }}
                    className="w-full text-center text-[10px] text-rose-600 hover:text-rose-700 font-bold underline cursor-pointer"
                  >
                    Remove Logo
                  </button>
                )}
                <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                  PNG, JPG, SVG or WebP (max 2MB)
                </div>
              </div>
            </div>

            {/* Logo Presets Selection */}
            <div className="pt-1">
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Or choose standard preset:</div>
              <div className="flex items-center gap-2">
                {LOGO_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setForm({ ...form, erpLogoUrl: preset.url })}
                    className={`w-9 h-9 rounded-xl border-2 overflow-hidden transition-all cursor-pointer p-0.5 bg-white ${
                      form.erpLogoUrl === preset.url
                        ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                    title={preset.name}
                  >
                    <img src={preset.url} alt={preset.name} className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ERP Name & Tagline Inputs (8 cols) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                ERP System Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.erpName}
                onChange={(e) => setForm({ ...form, erpName: e.target.value })}
                placeholder="e.g. Project ULTRA Garments QMS ERP"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-medium"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                ERP System Tagline / Subtitle
              </label>
              <input
                type="text"
                value={form.erpTagline}
                onChange={(e) => setForm({ ...form, erpTagline: e.target.value })}
                placeholder="e.g. Precision Quality, Production & Global Compliance Suite"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-medium"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Logo Image URL
              </label>
              <input
                type="url"
                value={form.erpLogoUrl}
                onChange={(e) => setForm({ ...form, erpLogoUrl: e.target.value })}
                placeholder="https://your-domain.com/assets/logo.png"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-mono text-[11px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1B. GLOBAL LOGIN PAGE BACKGROUND (APPLIED TO ALL USERS) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-indigo-600 dark:text-sky-400" />
            Global Login Page Background
          </h3>
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 self-start sm:self-auto">
            <Globe className="w-3 h-3" /> Applies Globally to All Users
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Customize the panoramic factory wallpaper shown on the Login screen for every PC and mobile user. Uploaded photos are automatically optimized to 1920×1080 HD for fast loading.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Light / Main Background Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Light Mode / Main Wallpaper
                </span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {form.loginBgLightUrl ? 'Custom Photo' : 'Built-in Factory Daylight'}
              </span>
            </div>

            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-900 shadow-inner">
              <img
                src={form.loginBgLightUrl || '/images/login-factory-light.jpg'}
                alt="Light Login Background Preview"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/login-factory-light.jpg';
                }}
              />
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-950/85 text-[10px] font-bold text-slate-800 dark:text-slate-200 border border-white/80 dark:border-slate-700">
                {form.loginBgLightUrl ? 'Custom Active' : 'Default Daylight'}
              </div>
            </div>

            <input
              ref={loginBgLightInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleLoginBgUpload('light', e)}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={compressingBg === 'light'}
                onClick={() => loginBgLightInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {compressingBg === 'light' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{compressingBg === 'light' ? 'Optimizing...' : 'Upload Background'}</span>
              </button>

              {form.loginBgLightUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, loginBgLightUrl: '' }))}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
                  title="Reset to built-in daylight factory background"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Default</span>
                </button>
              )}
            </div>

            <input
              type="text"
              value={form.loginBgLightUrl?.startsWith('data:') ? '' : form.loginBgLightUrl || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, loginBgLightUrl: e.target.value }))}
              placeholder={
                form.loginBgLightUrl?.startsWith('data:')
                  ? 'Uploaded custom image stored (paste URL to replace)'
                  : 'Or paste image URL (https://...)'
              }
              className="w-full px-3 py-1.5 text-[11px] font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-hidden"
            />
          </div>

          {/* Dark Mode Background Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-sky-500" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Dark Mode Wallpaper <span className="font-normal text-slate-400">(Optional)</span>
                </span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {form.loginBgDarkUrl
                  ? 'Custom Dark Photo'
                  : form.loginBgLightUrl
                    ? 'Inherits Main Custom'
                    : 'Built-in Factory Night'}
              </span>
            </div>

            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 shadow-inner">
              <img
                src={form.loginBgDarkUrl || form.loginBgLightUrl || '/images/login-factory-dark.jpg'}
                alt="Dark Login Background Preview"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/login-factory-dark.jpg';
                }}
              />
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/85 text-[10px] font-bold text-sky-200 border border-slate-700">
                {form.loginBgDarkUrl
                  ? 'Custom Dark Active'
                  : form.loginBgLightUrl
                    ? 'Uses Main Custom + Dark Veil'
                    : 'Default Night-Shift'}
              </div>
            </div>

            <input
              ref={loginBgDarkInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleLoginBgUpload('dark', e)}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={compressingBg === 'dark'}
                onClick={() => loginBgDarkInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 dark:bg-sky-600 dark:hover:bg-sky-500 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {compressingBg === 'dark' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{compressingBg === 'dark' ? 'Optimizing...' : 'Upload Dark Background'}</span>
              </button>

              {form.loginBgDarkUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, loginBgDarkUrl: '' }))}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
                  title="Reset Dark Mode background to default"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Default</span>
                </button>
              )}
            </div>

            <input
              type="text"
              value={form.loginBgDarkUrl?.startsWith('data:') ? '' : form.loginBgDarkUrl || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, loginBgDarkUrl: e.target.value }))}
              placeholder={
                form.loginBgDarkUrl?.startsWith('data:')
                  ? 'Uploaded custom dark image stored (paste URL to replace)'
                  : 'Optional dark image URL (or leave empty)'
              }
              className="w-full px-3 py-1.5 text-[11px] font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* 2. COMPANY PROFILE & DESCRIPTION */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Building2 className="w-4 h-4 text-emerald-600" />
          Company Profile &amp; Description
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Company Legal Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.companyLegalName}
              onChange={(e) => setForm({ ...form, companyLegalName: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Brand / Commercial Trade Name
            </label>
            <input
              type="text"
              value={form.tradeName}
              onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Company Description &amp; Operations Overview
            </label>
            <textarea
              rows={3}
              value={form.companyDescription}
              onChange={(e) => setForm({ ...form, companyDescription: e.target.value })}
              placeholder="Detailed company profile, manufacturing specialties, export destinations, and international compliance overview..."
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden resize-none leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Plant / Facility Code
            </label>
            <input
              type="text"
              value={form.plantCode}
              onChange={(e) => setForm({ ...form, plantCode: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden font-mono"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Manufacturing Unit / Division
            </label>
            <input
              type="text"
              value={form.unitName}
              onChange={(e) => setForm({ ...form, unitName: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden"
              required
            />
          </div>
        </div>
      </div>

      {/* 3. HEADQUARTERS & FACTORY ADDRESSES */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <MapPin className="w-4 h-4 text-rose-600" />
          Headquarters &amp; Manufacturing Plant Addresses
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Headquarters Corporate Street Address
            </label>
            <input
              type="text"
              value={form.hqAddress}
              onChange={(e) => setForm({ ...form, hqAddress: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              City &amp; Country
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={form.hqCity}
                onChange={(e) => setForm({ ...form, hqCity: e.target.value })}
                placeholder="City"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 outline-hidden"
              />
              <input
                type="text"
                value={form.hqCountry}
                onChange={(e) => setForm({ ...form, hqCountry: e.target.value })}
                placeholder="Country"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 outline-hidden"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Manufacturing Complex / Factory Floor Physical Location
            </label>
            <input
              type="text"
              value={form.factoryAddress}
              onChange={(e) => setForm({ ...form, factoryAddress: e.target.value })}
              placeholder="e.g. Complex 14, Gazipur Industrial Area, Dhaka Division"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* 4. BUSINESS REGISTRATION & CONTACT INFORMATION */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <FileText className="w-4 h-4 text-indigo-600" />
          Legal Registrations &amp; Communication Channels
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Trade License Number
            </label>
            <input
              type="text"
              value={form.tradeLicenseNo}
              onChange={(e) => setForm({ ...form, tradeLicenseNo: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px] outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Tax ID / TIN Number
            </label>
            <input
              type="text"
              value={form.taxIdentificationNo}
              onChange={(e) => setForm({ ...form, taxIdentificationNo: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px] outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              VAT / BIN Registration
            </label>
            <input
              type="text"
              value={form.vatRegistrationNo}
              onChange={(e) => setForm({ ...form, vatRegistrationNo: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px] outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              BGMEA / Association Reg. No.
            </label>
            <input
              type="text"
              value={form.bgmeaRegNo}
              onChange={(e) => setForm({ ...form, bgmeaRegNo: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px] outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Official QMS Alert Email
            </label>
            <input
              type="email"
              value={form.officialEmail}
              onChange={(e) => setForm({ ...form, officialEmail: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Plant Support Telephone
            </label>
            <input
              type="tel"
              value={form.supportPhone}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Official Corporate Website URL
            </label>
            <input
              type="url"
              value={form.websiteUrl}
              onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* 5. OPERATIONS, LOCALIZATION & QUALITY STANDARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Localization */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Globe className="w-4 h-4 text-blue-600" />
            Operations &amp; Regional Localization
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Timezone</label>
              <select
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                <option value="Asia/Dhaka (GMT+6)">Asia/Dhaka (GMT+6)</option>
                <option value="Asia/Kolkata (GMT+5:30)">Asia/Kolkata (GMT+5:30)</option>
                <option value="Asia/Ho_Chi_Minh (GMT+7)">Asia/Ho_Chi_Minh (GMT+7)</option>
                <option value="UTC">UTC (Universal Time)</option>
                <option value="Europe/London (GMT)">Europe/London (GMT)</option>
                <option value="America/New_York (EST)">America/New_York (EST)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                <option value="USD ($)">USD ($) - US Dollar</option>
                <option value="BDT (৳)">BDT (৳) - Bangladeshi Taka</option>
                <option value="EUR (€)">EUR (€) - Euro</option>
                <option value="GBP (£)">GBP (£) - British Pound</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Date Format</label>
              <select
                value={form.dateFormat}
                onChange={(e) => setForm({ ...form, dateFormat: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (UK/BD)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Fiscal Year Start</label>
              <select
                value={form.fiscalYearStart}
                onChange={(e) => setForm({ ...form, fiscalYearStart: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                <option value="January">January</option>
                <option value="July">July (Bangladesh Standard)</option>
                <option value="April">April (UK / India)</option>
                <option value="October">October (US Federal)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Quality Standards */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Scale className="w-4 h-4 text-emerald-600" />
            Factory AQL Quality Thresholds
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Fabric Inward AQL Level
              </label>
              <select
                value={form.aqlFabricInward}
                onChange={(e) => setForm({ ...form, aqlFabricInward: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden"
              >
                <option value="1.0">AQL 1.0 (Strict)</option>
                <option value="1.5">AQL 1.5 (Standard Export)</option>
                <option value="2.5">AQL 2.5 (Commercial)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Sewing Inline AQL Level
              </label>
              <select
                value={form.aqlSewingInline}
                onChange={(e) => setForm({ ...form, aqlSewingInline: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden"
              >
                <option value="1.5">AQL 1.5 (High Spec)</option>
                <option value="2.5">AQL 2.5 (Standard Floor)</option>
                <option value="4.0">AQL 4.0 (Basic Workwear)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Pre-Shipment FRI AQL Level
              </label>
              <select
                value={form.aqlPackingFinal}
                onChange={(e) => setForm({ ...form, aqlPackingFinal: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden"
              >
                <option value="1.0">AQL 1.0 (Japan / High Luxury)</option>
                <option value="1.5">AQL 1.5 (EU / US Retailers)</option>
                <option value="2.5">AQL 2.5 (Standard Commercial)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                ASTM 4-Point Max Points/100yd²
              </label>
              <input
                type="number"
                min={10}
                max={50}
                value={form.astmMaxPoints}
                onChange={(e) => setForm({ ...form, astmMaxPoints: Number(e.target.value) || 28 })}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-hidden font-bold"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
