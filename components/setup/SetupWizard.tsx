'use client';

import React, { useMemo, useRef, useState } from 'react';
import { sanitizePreviewHtml } from '@/lib/utils/html-sanitize';
import {
  ShieldCheck,
  Sparkles,
  Rocket,
  UserCheck,
  Palette,
  Building2,
  FileDown,
  Lock,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Upload,
  Sun,
  Moon,
  Monitor,
  Plus,
  Trash2,
  RefreshCw,
  Database,
  Layers,
} from 'lucide-react';
import {
  useAppearance,
  AccentColor,
  FontFamily,
  OverallUiSize,
  OverallUiStyle,
  SidebarStyle,
  ThemeMode,
  TopbarStyle,
} from '@/hooks/use-appearance';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { clearBrowserErpDataCaches } from '@/lib/db/client-reset-utils';
import {
  DEFAULT_PDF_HEADER_SETTINGS,
  DEFAULT_PDF_SIGNATURE_SETTINGS,
  PdfHeaderSettings,
  PdfSignatureMode,
  renderPdfHeaderHtml,
} from '@/lib/pdf/pdf-header-store';

export interface SetupWizardProps {
  onSetupComplete: (result: {
    mode: 'demo' | 'production';
    companyName?: string;
    erpName?: string;
    erpTagline?: string;
    erpLogoUrl?: string;
  }) => void;
}

const WIZARD_STEPS = [
  { id: 1, label: 'Super Admin', icon: UserCheck },
  { id: 2, label: 'Appearance', icon: Palette },
  { id: 3, label: 'General Info', icon: Building2 },
  { id: 4, label: 'PDF Export', icon: FileDown },
  { id: 5, label: 'Security & Start', icon: Lock },
] as const;

const ACCENT_OPTIONS: { id: AccentColor; name: string; swatch: string }[] = [
  { id: 'blue', name: 'Blue', swatch: 'bg-blue-600' },
  { id: 'indigo', name: 'Indigo', swatch: 'bg-indigo-600' },
  { id: 'emerald', name: 'Emerald', swatch: 'bg-emerald-600' },
  { id: 'violet', name: 'Violet', swatch: 'bg-violet-600' },
  { id: 'rose', name: 'Rose', swatch: 'bg-rose-600' },
  { id: 'amber', name: 'Amber', swatch: 'bg-amber-600' },
  { id: 'cyan', name: 'Cyan', swatch: 'bg-cyan-600' },
];

const UI_STYLE_OPTIONS: { id: OverallUiStyle; name: string; desc: string }[] = [
  { id: 'clean', name: 'Clean Minimalist', desc: 'Crisp borders & balanced light/dark contrast' },
  { id: 'glassmorphism', name: 'Glassmorphism', desc: 'Translucent surfaces with backdrop blur' },
  { id: 'neumorphism', name: 'Soft Neumorphism', desc: 'Tactile extruded panel depth' },
  { id: 'brutalist', name: 'Brutalist Bold', desc: 'Sharp high-contrast industrial outlines' },
  { id: 'blueprint', name: 'Technical Blueprint', desc: 'CAD grid aesthetic for engineering teams' },
  { id: 'midnight', name: 'Midnight Studio', desc: 'Deep slate focus for control rooms' },
];

const FONT_OPTIONS: { id: FontFamily; name: string }[] = [
  { id: 'inter', name: 'Inter' },
  { id: 'jakarta', name: 'Plus Jakarta Sans' },
  { id: 'poppins', name: 'Poppins' },
  { id: 'roboto', name: 'Roboto' },
  { id: 'outfit', name: 'Outfit' },
  { id: 'dm_sans', name: 'DM Sans' },
  { id: 'space_grotesk', name: 'Space Grotesk' },
  { id: 'hind_siliguri', name: 'Hind Siliguri (EN/BN)' },
  { id: 'mono', name: 'JetBrains Mono' },
];

const UI_SIZE_OPTIONS: { id: OverallUiSize; name: string }[] = [
  { id: 'compact', name: 'Compact (92%)' },
  { id: 'cozy', name: 'Cozy (96%)' },
  { id: 'standard', name: 'Standard (100%)' },
  { id: 'roomy', name: 'Roomy (108%)' },
  { id: 'large', name: 'Large (116%)' },
];

const PDF_COLOR_PRESETS = [
  { name: 'Navy Blue', hex: '#1e3a8a', secondary: '#3b82f6' },
  { name: 'Classic Slate', hex: '#0f172a', secondary: '#475569' },
  { name: 'Emerald Forest', hex: '#065f46', secondary: '#10b981' },
  { name: 'Royal Sapphire', hex: '#1d4ed8', secondary: '#60a5fa' },
  { name: 'Deep Burgundy', hex: '#831843', secondary: '#ec4899' },
];

const PDF_LAYOUT_OPTIONS: { id: PdfHeaderSettings['layoutStyle']; name: string; desc: string }[] = [
  { id: 'swiss_minimal', name: 'Swiss Minimalist', desc: 'Ultra-clean hairline typography with zero clutter' },
  { id: 'iso_control_grid', name: 'ISO Control Grid', desc: 'Structured ISO 9001 3-column controlled doc table' },
  { id: 'buyer_dossier_clean', name: 'Buyer Audit Dossier', desc: 'Soft tint card + crisp white metadata block' },
  { id: 'left_accent_stripe', name: 'Minimal Left Accent', desc: 'Pure white with 4px left brand stripe & pill' },
  { id: 'editorial_letterhead', name: 'Editorial Letterhead', desc: 'Boardroom double-rule serif letterhead' },
  { id: 'monochrome_ink_saver', name: 'Monochrome Ink-Saver', desc: 'Pure B&W laser-print friendly zero-fill layout' },
  { id: 'modern_split', name: 'Modern Split', desc: 'Logo & factory info left, doc code & QR right' },
  { id: 'classic_bordered', name: 'Classic Framed', desc: 'Formal bordered factory inspection header' },
  { id: 'executive_centered', name: 'Executive Centered', desc: 'Centered header crest for buyer reports' },
  { id: 'ribbon_accent', name: 'Accent Ribbon', desc: 'High-contrast top color ribbon banner' },
  { id: 'compact_clean', name: 'Compact Floor', desc: 'Minimal height for multi-page floor sheets' },
];

export function SetupWizard({ onSetupComplete }: SetupWizardProps) {
  const { appearance, updateAppearance } = useAppearance();
  const { completeSessionLogin, token } = useErpAuth();

  const [phase, setPhase] = useState<'choose' | 'wizard'>('choose');
  const [step, setStep] = useState<number>(1);
  const [submittingMode, setSubmittingMode] = useState<'demo' | 'production' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Super Admin Profile
  const [adminForm, setAdminForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    designation: 'Director of Quality & Operations',
    department: 'Executive Operations & QMS',
    factoryUnit: 'Unit 01 - Main Plant',
    avatarUrl: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Step 3: General Info (zero legacy mock company names)
  const [generalForm, setGeneralForm] = useState({
    erpName: 'Garments QMS ERP',
    erpTagline: 'Precision Quality, Production & Global Compliance Suite',
    erpLogoUrl: '',
    companyLegalName: '',
    tradeName: '',
    plantCode: 'FAC-01',
    unitName: 'Unit 01 - Main Plant',
    factoryAddress: '',
    hqAddress: '',
    hqCity: '',
    hqCountry: 'Bangladesh',
    officialEmail: '',
    supportPhone: '',
    websiteUrl: '',
    tradeLicenseNo: '',
    taxIdentificationNo: '',
    vatRegistrationNo: '',
    bgmeaRegNo: '',
    timezone: 'Asia/Dhaka (GMT+6)',
    currency: 'USD ($)',
    dateFormat: 'YYYY-MM-DD',
    fiscalYearStart: 'January',
    aqlFabricInward: '1.5',
    aqlSewingInline: '2.5',
    aqlPackingFinal: '1.5',
    astmMaxPoints: 28,
  });
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Step 4: PDF Export Settings
  const [pdfForm, setPdfForm] = useState({
    autoSyncWithGeneral: true,
    layoutStyle: 'modern_split' as PdfHeaderSettings['layoutStyle'],
    accentColor: '#1e3a8a',
    secondaryColor: '#3b82f6',
    headerBgColor: 'white' as PdfHeaderSettings['headerBgColor'],
    fontFamily: 'inter' as PdfHeaderSettings['fontFamily'],
    defaultOrientation: 'landscape' as 'portrait' | 'landscape',
    showIsoCertification: true,
    isoStandardBadge: 'ISO 9001:2026 • AQL Quality Certified',
    docCodePrefix: 'QMS',
    showQrVerificationCode: true,
    showConfidentialNotice: true,
    signatureMode: 'dual' as PdfSignatureMode,
    slot1Title: DEFAULT_PDF_SIGNATURE_SETTINGS.slot1.title,
    slot1Designation: DEFAULT_PDF_SIGNATURE_SETTINGS.slot1.designation,
    slot2Title: DEFAULT_PDF_SIGNATURE_SETTINGS.slot2.title,
    slot2Designation: DEFAULT_PDF_SIGNATURE_SETTINGS.slot2.designation,
  });

  // Step 5: Security Settings
  const [securityForm, setSecurityForm] = useState({
    jwtExpiry: '8',
    inactivityTimeout: '30',
    minPasswordLength: '8',
    requireNumbers: true,
    requireSpecialChar: true,
    maxFailedAttempts: '5',
    enforceIpWhitelist: false,
    ipList: [
      '192.168.1.0/24 (Factory Floor LAN)',
      '10.0.4.0/24 (Management Wi-Fi)',
      '127.0.0.1 (Localhost Direct)',
    ],
  });
  const [newIpEntry, setNewIpEntry] = useState('');

  const handleImageUpload = (
    file: File | undefined,
    onLoad: (dataUrl: string) => void
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a valid image file (PNG, JPG, SVG, or WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Uploaded image must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl === 'string') {
        setErrorMsg(null);
        onLoad(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  // Validate Step 1 password against Step 5 security policy
  const passwordPolicyCheck = useMemo(() => {
    const pw = adminForm.password;
    const minLen = Math.max(4, Math.min(64, parseInt(securityForm.minPasswordLength, 10) || 8));
    if (!pw || pw.length < minLen) {
      return {
        valid: false,
        message: `Password must be at least ${minLen} characters (currently ${pw.length}).`,
      };
    }
    if (securityForm.requireNumbers && !/\d/.test(pw)) {
      return {
        valid: false,
        message: 'Password must contain at least one numeric digit (0-9).',
      };
    }
    if (
      securityForm.requireSpecialChar &&
      !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(pw)
    ) {
      return {
        valid: false,
        message: 'Password must contain at least one special symbol (!@#$%^&*).',
      };
    }
    return { valid: true, message: 'Meets configured security policy.' };
  }, [adminForm.password, securityForm]);

  const previewPdfSettings = useMemo<PdfHeaderSettings>(() => {
    const companyName =
      generalForm.companyLegalName.trim() ||
      generalForm.tradeName.trim() ||
      'Your Garments Factory Ltd.';
    return {
      ...DEFAULT_PDF_HEADER_SETTINGS,
      autoSyncWithGeneral: pdfForm.autoSyncWithGeneral,
      companyName,
      companySubtitle: generalForm.erpTagline || 'Garments Quality Management System',
      logoUrl: generalForm.erpLogoUrl,
      showLogo: Boolean(generalForm.erpLogoUrl),
      factoryAddress:
        generalForm.factoryAddress ||
        generalForm.hqAddress ||
        'Factory Industrial Complex Address',
      phone: generalForm.supportPhone || adminForm.phone || '+880 0000-000000',
      email: generalForm.officialEmail || adminForm.email || 'qms@company.com',
      website: generalForm.websiteUrl || '',
      taxRegistrationNumber: [generalForm.vatRegistrationNo, generalForm.bgmeaRegNo]
        .filter(Boolean)
        .join(' / '),
      layoutStyle: pdfForm.layoutStyle,
      accentColor: pdfForm.accentColor,
      secondaryColor: pdfForm.secondaryColor,
      headerBgColor: pdfForm.headerBgColor,
      fontFamily: pdfForm.fontFamily,
      defaultOrientation: pdfForm.defaultOrientation,
      showIsoCertification: pdfForm.showIsoCertification,
      isoStandardBadge: pdfForm.isoStandardBadge,
      docCodePrefix: pdfForm.docCodePrefix || 'QMS',
      showQrVerificationCode: pdfForm.showQrVerificationCode,
      showConfidentialNotice: pdfForm.showConfidentialNotice,
      signatureSettings: {
        ...DEFAULT_PDF_SIGNATURE_SETTINGS,
        enabled: pdfForm.signatureMode !== 'none',
        mode: pdfForm.signatureMode,
        slot1: {
          ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot1,
          title: pdfForm.slot1Title,
          designation: pdfForm.slot1Designation,
        },
        slot2: {
          ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot2,
          title: pdfForm.slot2Title,
          designation: pdfForm.slot2Designation,
        },
      },
    };
  }, [generalForm, adminForm.email, adminForm.phone, pdfForm]);

  const previewPdfHtml = useMemo(() => {
    return renderPdfHeaderHtml(
      previewPdfSettings,
      'AQL Final Quality Inspection Report',
      `${previewPdfSettings.docCodePrefix || 'QMS'}-INSP-001`
    );
  }, [previewPdfSettings]);

  const validateCurrentStep = (targetStep: number): boolean => {
    setErrorMsg(null);
    if (targetStep === 1) {
      if (!adminForm.name.trim()) {
        setErrorMsg('Please enter the Super Admin full name.');
        return false;
      }
      const cleanUser = adminForm.username.trim();
      if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanUser)) {
        setErrorMsg(
          'Username must be 3–32 characters using only letters, numbers, dots, underscores, or hyphens.'
        );
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminForm.email.trim())) {
        setErrorMsg('Please enter a valid Super Admin email address.');
        return false;
      }
      if (adminForm.password.length < 4) {
        setErrorMsg('Please enter a Super Admin password (minimum 4 characters).');
        return false;
      }
      if (adminForm.password !== adminForm.confirmPassword) {
        setErrorMsg('Password and Confirm Password do not match.');
        return false;
      }
    }
    if (targetStep === 3) {
      if (!generalForm.companyLegalName.trim() && !generalForm.tradeName.trim()) {
        setErrorMsg('Please enter your Company / Factory Name.');
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (!validateCurrentStep(step)) return;
    if (step === 1) {
      setGeneralForm((prev) => ({
        ...prev,
        officialEmail: prev.officialEmail || adminForm.email.trim(),
        supportPhone: prev.supportPhone || adminForm.phone.trim(),
        unitName: prev.unitName || adminForm.factoryUnit.trim(),
      }));
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleLaunchDemoState = async () => {
    setErrorMsg(null);
    setSubmittingMode('demo');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const authToken = token || (typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null);
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const res = await fetch('/api/setup/complete', {
        method: 'POST',
        headers,
        body: JSON.stringify({ mode: 'demo' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token || !data.user) {
        setErrorMsg(data.error || 'Failed to launch Demo State.');
        setSubmittingMode(null);
        return;
      }

      clearBrowserErpDataCaches('defaults');
      localStorage.removeItem('erp_zero_state');
      localStorage.setItem('erp_setup_mode', 'demo');
      completeSessionLogin(data.user, data.token);
      onSetupComplete({
        mode: 'demo',
        companyName: data.setupState?.companyName || 'Garments QMS ERP (Demo)',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while initializing Demo State.');
      setSubmittingMode(null);
    }
  };

  const handleCompleteNewSetup = async () => {
    if (!validateCurrentStep(1) || !validateCurrentStep(3)) return;
    if (!passwordPolicyCheck.valid) {
      setErrorMsg(passwordPolicyCheck.message);
      return;
    }

    setErrorMsg(null);
    setSubmittingMode('production');

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const authToken = token || (typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null);
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const payload = {
        mode: 'production' as const,
        admin: {
          name: adminForm.name.trim(),
          username: adminForm.username.trim().toLowerCase(),
          email: adminForm.email.trim().toLowerCase(),
          password: adminForm.password,
          phone: adminForm.phone.trim(),
          designation: adminForm.designation.trim(),
          department: adminForm.department.trim(),
          factoryUnit: adminForm.factoryUnit.trim(),
          avatarUrl: adminForm.avatarUrl,
          timezone: generalForm.timezone,
        },
        appearance,
        general: {
          ...generalForm,
          companyLegalName:
            generalForm.companyLegalName.trim() || generalForm.tradeName.trim(),
          tradeName:
            generalForm.tradeName.trim() || generalForm.companyLegalName.trim(),
        },
        pdfHeader: {
          autoSyncWithGeneral: pdfForm.autoSyncWithGeneral,
          layoutStyle: pdfForm.layoutStyle,
          accentColor: pdfForm.accentColor,
          secondaryColor: pdfForm.secondaryColor,
          headerBgColor: pdfForm.headerBgColor,
          fontFamily: pdfForm.fontFamily,
          defaultOrientation: pdfForm.defaultOrientation,
          showIsoCertification: pdfForm.showIsoCertification,
          isoStandardBadge: pdfForm.isoStandardBadge,
          docCodePrefix: pdfForm.docCodePrefix,
          showQrVerificationCode: pdfForm.showQrVerificationCode,
          showConfidentialNotice: pdfForm.showConfidentialNotice,
          signatureSettings: {
            ...DEFAULT_PDF_SIGNATURE_SETTINGS,
            enabled: pdfForm.signatureMode !== 'none',
            mode: pdfForm.signatureMode,
            slot1: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot1,
              title: pdfForm.slot1Title,
              designation: pdfForm.slot1Designation,
            },
            slot2: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot2,
              title: pdfForm.slot2Title,
              designation: pdfForm.slot2Designation,
            },
          },
        },
        security: {
          jwtExpiry: securityForm.jwtExpiry,
          inactivityTimeout: securityForm.inactivityTimeout,
          minPasswordLength: securityForm.minPasswordLength,
          requireNumbers: securityForm.requireNumbers,
          requireSpecialChar: securityForm.requireSpecialChar,
          maxFailedAttempts: securityForm.maxFailedAttempts,
          enforceIpWhitelist: securityForm.enforceIpWhitelist,
          ipList: securityForm.ipList,
        },
      };

      const res = await fetch('/api/setup/complete', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token || !data.user) {
        setErrorMsg(data.error || 'Failed to save setup configuration.');
        setSubmittingMode(null);
        return;
      }

      clearBrowserErpDataCaches('blank');
      localStorage.setItem('erp_setup_mode', 'production');
      localStorage.setItem('garments_qms_ultra_appearance_v5', JSON.stringify(appearance));

      if (data.generalSettings) {
        localStorage.setItem(
          'garments_erp_general_settings',
          JSON.stringify(data.generalSettings)
        );
        window.dispatchEvent(
          new CustomEvent('erp_general_settings_updated', { detail: data.generalSettings })
        );
      }
      if (data.pdfHeaderSettings) {
        localStorage.setItem(
          'garments_erp_pdf_header_settings',
          JSON.stringify(data.pdfHeaderSettings)
        );
        window.dispatchEvent(
          new CustomEvent('erp_pdf_header_updated', { detail: data.pdfHeaderSettings })
        );
      }
      if (data.securitySettings) {
        localStorage.setItem(
          'garments_erp_security_settings',
          JSON.stringify(data.securitySettings)
        );
        window.dispatchEvent(
          new CustomEvent('erp_security_settings_updated', { detail: data.securitySettings })
        );
      }

      window.dispatchEvent(new CustomEvent('erp_system_reset_blank'));
      completeSessionLogin(data.user, data.token);

      onSetupComplete({
        mode: 'production',
        companyName: data.generalSettings?.companyLegalName || generalForm.companyLegalName,
        erpName: data.generalSettings?.erpName || generalForm.erpName,
        erpTagline: data.generalSettings?.erpTagline || generalForm.erpTagline,
        erpLogoUrl: data.generalSettings?.erpLogoUrl || generalForm.erpLogoUrl,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while completing initial setup.');
      setSubmittingMode(null);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#EBF1F8] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-3 sm:p-6 lg:p-8 overflow-y-auto transition-colors">
      <div className="w-full max-w-5xl my-auto">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/25 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                Garments QMS ERP <span className="text-blue-600">Setup Wizard</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                First-time deployment initialization • Choose Demo exploration or a Clean Production setup
              </p>
            </div>
          </div>

          {phase === 'wizard' && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setPhase('choose');
              }}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change Mode</span>
            </button>
          )}
        </div>

        {/* Global Error Banner */}
        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* PHASE 1: MODE SELECTION */}
        {phase === 'choose' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Option A: Demo State */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-blue-400 dark:hover:border-blue-600 transition-all">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    Evaluation &amp; Demo
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Demo State (Quick Role Access)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Launch immediately with a clean 0-record ERP workspace and pre-configured multi-role demo accounts for instant testing.
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Clean 0-record workspace (zero mock data)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>1-click demo role login (Admin, QC Manager, Inspector, Buyer)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Can switch to New Production Setup anytime in Settings</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                disabled={submittingMode !== null}
                onClick={handleLaunchDemoState}
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-60"
              >
                {submittingMode === 'demo' ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Loading Demo State...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Launch Demo State</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {/* Option B: New Setup (Clean Production Start) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-blue-500/80 dark:border-blue-600 shadow-xl p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25">
                    <Rocket className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    Recommended for Live Plant
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    New Setup (Clean Production Start)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Configure your own Super Admin credentials, UI appearance, company general info, PDF export headers, and security policies—then launch with 0 mock records.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>1. Super Admin Account</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>2. Appearance &amp; Theme</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>3. General Company Info</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileDown className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>4. PDF Export Headers</span>
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <Lock className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>5. Security Policy &amp; 0-Record Clean Launch</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={submittingMode !== null}
                onClick={() => {
                  setErrorMsg(null);
                  setStep(1);
                  setPhase('wizard');
                }}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-60"
              >
                <Rocket className="w-4 h-4" />
                <span>Start New Setup</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* PHASE 2: 5-STEP PRODUCTION SETUP WIZARD */}
        {phase === 'wizard' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            {/* Step Progress Header */}
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 px-4 sm:px-6 py-4">
              <div className="grid grid-cols-5 gap-2">
                {WIZARD_STEPS.map((s) => {
                  const Icon = s.icon;
                  const isActive = step === s.id;
                  const isDone = step > s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        if (s.id < step) {
                          setErrorMsg(null);
                          setStep(s.id);
                        }
                      }}
                      className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 p-2 rounded-xl border text-left transition-all ${
                        isActive
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : isDone
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 cursor-pointer hover:bg-emerald-100/70'
                            : 'bg-white dark:bg-slate-800/60 text-slate-400 border-slate-200 dark:border-slate-800 cursor-default'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-[10px] sm:text-xs font-bold truncate max-w-full">
                        {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step Body */}
            <div className="p-5 sm:p-7 space-y-6">
              {/* STEP 1: SUPER ADMIN PROFILE */}
              {step === 1 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Step 1: Super Admin Profile &amp; Credentials
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Create the primary root administrator account. Default demo accounts will be removed on launch.
                    </p>
                  </div>

                  {/* Avatar Row */}
                  <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center overflow-hidden border border-blue-200 dark:border-blue-800 shrink-0 font-bold text-lg">
                      {adminForm.avatarUrl ? (
                        <img
                          src={adminForm.avatarUrl}
                          alt="Admin Avatar"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (adminForm.name.trim()[0] || 'A').toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-[200px]">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Profile Avatar (Optional)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        PNG, JPG, or WebP up to 2 MB.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageUpload(e.target.files?.[0], (dataUrl) =>
                            setAdminForm((p) => ({ ...p, avatarUrl: dataUrl }))
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Photo</span>
                      </button>
                      {adminForm.avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAdminForm((p) => ({ ...p, avatarUrl: '' }))}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={adminForm.name}
                        onChange={(e) => setAdminForm((p) => ({ ...p, name: e.target.value }))}
                        placeholder="e.g. Tariqul Islam"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Login Username <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={adminForm.username}
                        onChange={(e) => setAdminForm((p) => ({ ...p, username: e.target.value }))}
                        placeholder="e.g. tariq.admin"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Official Email <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={adminForm.email}
                        onChange={(e) => setAdminForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="e.g. admin@yourfactory.com"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={adminForm.phone}
                        onChange={(e) => setAdminForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="e.g. +880 1700-000000"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={adminForm.designation}
                        onChange={(e) => setAdminForm((p) => ({ ...p, designation: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        value={adminForm.department}
                        onChange={(e) => setAdminForm((p) => ({ ...p, department: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={adminForm.password}
                          onChange={(e) => setAdminForm((p) => ({ ...p, password: e.target.value }))}
                          placeholder="Create strong password"
                          className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Confirm Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={adminForm.confirmPassword}
                          onChange={(e) =>
                            setAdminForm((p) => ({ ...p, confirmPassword: e.target.value }))
                          }
                          placeholder="Re-enter password"
                          className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {adminForm.password && (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                        passwordPolicyCheck.valid
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{passwordPolicyCheck.message}</span>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: APPEARANCE SETTINGS */}
              {step === 2 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Step 2: Appearance &amp; Workspace UI Engine
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Changes preview live right here and apply across the entire ERP workspace.
                    </p>
                  </div>

                  {/* Theme Mode */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Theme Mode
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {(
                        [
                          { id: 'light', label: 'Light', Icon: Sun },
                          { id: 'dark', label: 'Dark', Icon: Moon },
                          { id: 'system', label: 'System', Icon: Monitor },
                        ] as { id: ThemeMode; label: string; Icon: any }[]
                      ).map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateAppearance({ theme: id })}
                          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            appearance.theme === id
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Accent Color */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Brand Accent Color
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_OPTIONS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => updateAppearance({ accentColor: a.id })}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                            appearance.accentColor === a.id
                              ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full ${a.swatch}`} />
                          <span>{a.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Overall UI Style */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Overall UI Surface Style
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {UI_STYLE_OPTIONS.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => updateAppearance({ overallStyle: st.id })}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            appearance.overallStyle === st.id
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {st.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {st.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font, Size, Sidebar, Topbar */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Typography Font
                      </label>
                      <select
                        value={appearance.fontFamily}
                        onChange={(e) =>
                          updateAppearance({ fontFamily: e.target.value as FontFamily })
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        UI Scale &amp; Density
                      </label>
                      <select
                        value={appearance.overallSize}
                        onChange={(e) =>
                          updateAppearance({ overallSize: e.target.value as OverallUiSize })
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        {UI_SIZE_OPTIONS.map((sz) => (
                          <option key={sz.id} value={sz.id}>
                            {sz.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Sidebar Style
                      </label>
                      <select
                        value={appearance.sidebarStyle}
                        onChange={(e) =>
                          updateAppearance({ sidebarStyle: e.target.value as SidebarStyle })
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="clean_light">Clean Light</option>
                        <option value="dark_slate">Dark Slate</option>
                        <option value="frosted_glass">Frosted Glass</option>
                        <option value="vibrant_accent">Vibrant Gradient</option>
                        <option value="deep_indigo">Deep Indigo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Topbar Style
                      </label>
                      <select
                        value={appearance.topbarStyle}
                        onChange={(e) =>
                          updateAppearance({ topbarStyle: e.target.value as TopbarStyle })
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="clean_white">Clean White</option>
                        <option value="glassmorphic">Glassmorphic</option>
                        <option value="dark_contrast">Dark Contrast</option>
                        <option value="accent_tint">Accent Tint</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: GENERAL COMPANY INFO */}
              {step === 3 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Step 3: General Info &amp; Organization Profile
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Configure your factory identity, registration numbers, localization, and baseline AQL tolerances.
                    </p>
                  </div>

                  {/* Logo Upload */}
                  <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                      {generalForm.erpLogoUrl ? (
                        <img
                          src={generalForm.erpLogoUrl}
                          alt="Company Logo"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <Building2 className="w-7 h-7 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-[200px]">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Company / Factory Logo (Optional)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Shown in sidebar header and synchronized into all PDF export headers.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageUpload(e.target.files?.[0], (dataUrl) =>
                            setGeneralForm((p) => ({ ...p, erpLogoUrl: dataUrl }))
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Logo</span>
                      </button>
                      {generalForm.erpLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setGeneralForm((p) => ({ ...p, erpLogoUrl: '' }))}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Company Legal Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={generalForm.companyLegalName}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, companyLegalName: e.target.value }))
                        }
                        placeholder="e.g. Apex Knitwear Industries Ltd."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Trade / Short Brand Name
                      </label>
                      <input
                        type="text"
                        value={generalForm.tradeName}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, tradeName: e.target.value }))}
                        placeholder="e.g. Apex Apparel"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        ERP Display Title
                      </label>
                      <input
                        type="text"
                        value={generalForm.erpName}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, erpName: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        ERP Subtitle / Tagline
                      </label>
                      <input
                        type="text"
                        value={generalForm.erpTagline}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, erpTagline: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Plant Code
                      </label>
                      <input
                        type="text"
                        value={generalForm.plantCode}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, plantCode: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Primary Unit Name
                      </label>
                      <input
                        type="text"
                        value={generalForm.unitName}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, unitName: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Official Email
                      </label>
                      <input
                        type="email"
                        value={generalForm.officialEmail}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, officialEmail: e.target.value }))
                        }
                        placeholder="qms@company.com"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Support Phone
                      </label>
                      <input
                        type="text"
                        value={generalForm.supportPhone}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, supportPhone: e.target.value }))
                        }
                        placeholder="+880 ..."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Website URL
                      </label>
                      <input
                        type="text"
                        value={generalForm.websiteUrl}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, websiteUrl: e.target.value }))
                        }
                        placeholder="https://yourcompany.com"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Country
                      </label>
                      <input
                        type="text"
                        value={generalForm.hqCountry}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, hqCountry: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Factory Address
                      </label>
                      <input
                        type="text"
                        value={generalForm.factoryAddress}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, factoryAddress: e.target.value }))
                        }
                        placeholder="Plot / Industrial Zone / City"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Trade License / Reg No
                      </label>
                      <input
                        type="text"
                        value={generalForm.tradeLicenseNo}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, tradeLicenseNo: e.target.value }))
                        }
                        placeholder="Optional"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        VAT / BIN Number
                      </label>
                      <input
                        type="text"
                        value={generalForm.vatRegistrationNo}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, vatRegistrationNo: e.target.value }))
                        }
                        placeholder="Optional"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        BGMEA / Association No
                      </label>
                      <input
                        type="text"
                        value={generalForm.bgmeaRegNo}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, bgmeaRegNo: e.target.value }))
                        }
                        placeholder="Optional"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Timezone
                      </label>
                      <select
                        value={generalForm.timezone}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, timezone: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="Asia/Dhaka (GMT+6)">Asia/Dhaka (GMT+6)</option>
                        <option value="UTC (GMT+0)">UTC (GMT+0)</option>
                        <option value="Asia/Kolkata (GMT+5:30)">Asia/Kolkata (GMT+5:30)</option>
                        <option value="Asia/Ho_Chi_Minh (GMT+7)">Asia/Ho_Chi_Minh (GMT+7)</option>
                        <option value="Asia/Shanghai (GMT+8)">Asia/Shanghai (GMT+8)</option>
                        <option value="Europe/Istanbul (GMT+3)">Europe/Istanbul (GMT+3)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Currency
                      </label>
                      <select
                        value={generalForm.currency}
                        onChange={(e) => setGeneralForm((p) => ({ ...p, currency: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="USD ($)">USD ($)</option>
                        <option value="BDT (৳)">BDT (৳)</option>
                        <option value="EUR (€)">EUR (€)</option>
                        <option value="GBP (£)">GBP (£)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Date Format
                      </label>
                      <select
                        value={generalForm.dateFormat}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, dateFormat: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                      </select>
                    </div>
                  </div>

                  {/* Baseline AQL Defaults */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Fabric Inward AQL
                      </label>
                      <select
                        value={generalForm.aqlFabricInward}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, aqlFabricInward: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="1.0">AQL 1.0</option>
                        <option value="1.5">AQL 1.5</option>
                        <option value="2.5">AQL 2.5</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Sewing Inline AQL
                      </label>
                      <select
                        value={generalForm.aqlSewingInline}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, aqlSewingInline: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="1.5">AQL 1.5</option>
                        <option value="2.5">AQL 2.5</option>
                        <option value="4.0">AQL 4.0</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Final Packing AQL
                      </label>
                      <select
                        value={generalForm.aqlPackingFinal}
                        onChange={(e) =>
                          setGeneralForm((p) => ({ ...p, aqlPackingFinal: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="1.0">AQL 1.0</option>
                        <option value="1.5">AQL 1.5</option>
                        <option value="2.5">AQL 2.5</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        ASTM 4-Pt Max/100yd²
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={60}
                        value={generalForm.astmMaxPoints}
                        onChange={(e) =>
                          setGeneralForm((p) => ({
                            ...p,
                            astmMaxPoints: Number(e.target.value) || 28,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: PDF EXPORT SETTINGS */}
              {step === 4 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        Step 4: PDF Export Header &amp; Signature Settings
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Configure how your PDF reports, AQL certificates, and buyer dossiers render.
                      </p>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pdfForm.autoSyncWithGeneral}
                        onChange={(e) =>
                          setPdfForm((p) => ({ ...p, autoSyncWithGeneral: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Auto-sync with General Info</span>
                    </label>
                  </div>

                  {/* Layout Style */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {PDF_LAYOUT_OPTIONS.map((lay) => (
                      <button
                        key={lay.id}
                        type="button"
                        onClick={() => setPdfForm((p) => ({ ...p, layoutStyle: lay.id }))}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          pdfForm.layoutStyle === lay.id
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {lay.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {lay.desc}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Document Code Prefix
                      </label>
                      <input
                        type="text"
                        value={pdfForm.docCodePrefix}
                        onChange={(e) =>
                          setPdfForm((p) => ({ ...p, docCodePrefix: e.target.value.toUpperCase() }))
                        }
                        placeholder="QMS"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Default Orientation
                      </label>
                      <select
                        value={pdfForm.defaultOrientation}
                        onChange={(e) =>
                          setPdfForm((p) => ({
                            ...p,
                            defaultOrientation: e.target.value as 'portrait' | 'landscape',
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="landscape">Landscape (Wide Tables)</option>
                        <option value="portrait">Portrait (Dossiers)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        PDF Font Family
                      </label>
                      <select
                        value={pdfForm.fontFamily}
                        onChange={(e) =>
                          setPdfForm((p) => ({
                            ...p,
                            fontFamily: e.target.value as PdfHeaderSettings['fontFamily'],
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="inter">Inter</option>
                        <option value="roboto">Roboto</option>
                        <option value="helvetica">Helvetica</option>
                        <option value="times">Times New Roman</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Signature Sign-Off Block
                      </label>
                      <select
                        value={pdfForm.signatureMode}
                        onChange={(e) =>
                          setPdfForm((p) => ({
                            ...p,
                            signatureMode: e.target.value as PdfSignatureMode,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="dual">Dual (2 Signatures)</option>
                        <option value="triple">Triple (3 Signatures)</option>
                        <option value="quad">Quad (4 Signatures)</option>
                        <option value="single">Single (1 Signature)</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                  </div>

                  {/* Color Presets & Toggles */}
                  <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 mr-1">
                        Header Palette:
                      </span>
                      {PDF_COLOR_PRESETS.map((c) => (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() =>
                            setPdfForm((p) => ({
                              ...p,
                              accentColor: c.hex,
                              secondaryColor: c.secondary,
                            }))
                          }
                          title={c.name}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                            pdfForm.accentColor === c.hex
                              ? 'border-slate-900 dark:border-white scale-110'
                              : 'border-white dark:border-slate-700'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={pdfForm.accentColor}
                        onChange={(e) =>
                          setPdfForm((p) => ({ ...p, accentColor: e.target.value }))
                        }
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                        title="Custom Primary Accent"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pdfForm.showIsoCertification}
                          onChange={(e) =>
                            setPdfForm((p) => ({ ...p, showIsoCertification: e.target.checked }))
                          }
                        />
                        <span>ISO Badge</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pdfForm.showQrVerificationCode}
                          onChange={(e) =>
                            setPdfForm((p) => ({ ...p, showQrVerificationCode: e.target.checked }))
                          }
                        />
                        <span>QR Code</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pdfForm.showConfidentialNotice}
                          onChange={(e) =>
                            setPdfForm((p) => ({ ...p, showConfidentialNotice: e.target.checked }))
                          }
                        />
                        <span>Confidential Strip</span>
                      </label>
                    </div>
                  </div>

                  {/* Live PDF Header Preview */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Live PDF Header Preview
                    </div>
                    <div
                      className="rounded-xl border border-slate-200 bg-white text-slate-900 p-3 overflow-x-auto shadow-2xs"
                      dangerouslySetInnerHTML={{ __html: sanitizePreviewHtml(previewPdfHtml) }}
                    />
                  </div>
                </div>
              )}

              {/* STEP 5: SECURITY SETTINGS & LAUNCH */}
              {step === 5 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Step 5: Security Policy &amp; Clean-State Launch
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Finalize session lifetime, password enforcement, and IP rules before launching your clean ERP.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        JWT Session Expiry (Hours)
                      </label>
                      <select
                        value={securityForm.jwtExpiry}
                        onChange={(e) =>
                          setSecurityForm((p) => ({ ...p, jwtExpiry: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="4">4 Hours</option>
                        <option value="8">8 Hours (1 Shift)</option>
                        <option value="12">12 Hours</option>
                        <option value="24">24 Hours</option>
                        <option value="168">7 Days</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Idle Auto-Logout (Minutes)
                      </label>
                      <select
                        value={securityForm.inactivityTimeout}
                        onChange={(e) =>
                          setSecurityForm((p) => ({ ...p, inactivityTimeout: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="15">15 Minutes</option>
                        <option value="30">30 Minutes</option>
                        <option value="60">60 Minutes</option>
                        <option value="0">Disabled</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Min Password Length
                      </label>
                      <select
                        value={securityForm.minPasswordLength}
                        onChange={(e) =>
                          setSecurityForm((p) => ({ ...p, minPasswordLength: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="6">6 Characters</option>
                        <option value="8">8 Characters</option>
                        <option value="10">10 Characters</option>
                        <option value="12">12 Characters</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Max Failed Logins
                      </label>
                      <select
                        value={securityForm.maxFailedAttempts}
                        onChange={(e) =>
                          setSecurityForm((p) => ({ ...p, maxFailedAttempts: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="3">3 Attempts</option>
                        <option value="5">5 Attempts</option>
                        <option value="10">10 Attempts</option>
                      </select>
                    </div>
                  </div>

                  {/* Password Policy Checkboxes */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={securityForm.requireNumbers}
                          onChange={(e) =>
                            setSecurityForm((p) => ({ ...p, requireNumbers: e.target.checked }))
                          }
                        />
                        <span>Require Numeric Digit (0-9)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={securityForm.requireSpecialChar}
                          onChange={(e) =>
                            setSecurityForm((p) => ({ ...p, requireSpecialChar: e.target.checked }))
                          }
                        />
                        <span>Require Special Character (!@#$%)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={securityForm.enforceIpWhitelist}
                          onChange={(e) =>
                            setSecurityForm((p) => ({ ...p, enforceIpWhitelist: e.target.checked }))
                          }
                        />
                        <span>Enforce LAN IP Whitelist</span>
                      </label>
                    </div>

                    {!passwordPolicyCheck.valid && (
                      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
                        <span>{passwordPolicyCheck.message}</span>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 cursor-pointer"
                        >
                          Update Password in Step 1
                        </button>
                      </div>
                    )}

                    {securityForm.enforceIpWhitelist && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newIpEntry}
                            onChange={(e) => setNewIpEntry(e.target.value)}
                            placeholder="e.g. 192.168.10.0/24 (Sewing Floor)"
                            className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const trimmed = newIpEntry.trim();
                              if (!trimmed) return;
                              setSecurityForm((p) => ({
                                ...p,
                                ipList: [...p.ipList, trimmed],
                              }));
                              setNewIpEntry('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Subnet</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {securityForm.ipList.map((ip, idx) => (
                            <span
                              key={`${ip}-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono"
                            >
                              <span>{ip}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSecurityForm((p) => ({
                                    ...p,
                                    ipList: p.ipList.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Clean Launch Confirmation Summary */}
                  <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-2 text-xs">
                    <div className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-2">
                      <Database className="w-4 h-4 text-blue-600" />
                      <span>Ready for Clean Production Launch (0 Mock Records)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-700 dark:text-slate-300">
                      <div>
                        <strong>Super Admin:</strong> {adminForm.name} (@{adminForm.username})
                      </div>
                      <div>
                        <strong>Company:</strong>{' '}
                        {generalForm.companyLegalName || generalForm.tradeName}
                      </div>
                      <div>
                        <strong>Database State:</strong> Clean Slate (0 Operational Records)
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Note: Two-Factor Authentication (TOTP QR) can be paired inside Settings → Security &amp; Privacy after launch.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Wizard Footer Navigation */}
            <div className="border-t border-slate-200 dark:border-slate-800 px-5 sm:px-7 py-4 bg-slate-50/70 dark:bg-slate-900/80 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={submittingMode !== null}
                onClick={() => {
                  setErrorMsg(null);
                  if (step === 1) setPhase('choose');
                  else setStep((s) => Math.max(1, s - 1));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{step === 1 ? 'Back to Modes' : 'Previous'}</span>
              </button>

              {step < 5 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submittingMode !== null || !passwordPolicyCheck.valid}
                  onClick={handleCompleteNewSetup}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 cursor-pointer disabled:opacity-60"
                >
                  {submittingMode === 'production' ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Initializing Clean ERP...</span>
                    </>
                  ) : (
                    <>
                      <Rocket className="w-4 h-4" />
                      <span>Complete Setup &amp; Start ERP</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
