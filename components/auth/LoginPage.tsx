'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  Shield,
  FileCheck2,
  Cpu,
  BarChart3,
  Factory,
  AlertCircle,
  Sparkles,
  RefreshCw,
  ChevronDown,
  KeyRound,
  Sun,
  Moon,
  AlertTriangle,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useAppearance } from '@/hooks/use-appearance';
import { Role } from '@/lib/types/erp';

interface QuickAccount {
  label: string;
  role: Role;
  username: string;
  pass: string;
  badge: string;
  desc: string;
}

const QUICK_ACCOUNTS: QuickAccount[] = [
  {
    label: 'Super Admin',
    role: 'Super Admin',
    username: 'admin',
    pass: 'admin',
    badge: 'Full Privilege',
    desc: 'System admin, RBAC permissions & plant configs',
  },
  {
    label: 'QC Manager',
    role: 'QC Manager',
    username: 'tania.qa',
    pass: 'qa',
    badge: 'QC Authority',
    desc: 'Manage all QC data, reports, and settings',
  },
  {
    label: 'Inspector',
    role: 'Inspector',
    username: 'rafiq.wh',
    pass: 'wh',
    badge: 'Inspection',
    desc: 'View & create QC records across warehouse & floor',
  },
  {
    label: 'Viewer',
    role: 'Viewer',
    username: 'shirin.op',
    pass: 'op',
    badge: 'Read-Only',
    desc: 'Read-only access to dashboards and reports',
  },
];

// Bilingual translations dictionary
const TRANSLATIONS = {
  en: {
    qualityBuildsTrust: 'QUALITY BUILDS TRUST',
    brandPrimary: 'Garments',
    erp: 'ERP',
    tagline: 'Smarter Quality Management for a Stronger Tomorrow',
    steps: 'Monitor • Control • Improve',
    featQuality: 'Quality Management',
    featAudit: 'Audit & CAPA',
    featProduction: 'Production & Inspection',
    featReports: 'Reports & Analysis',
    tagCompliance: 'QUALITY / SAFETY / COMPLIANCE',
    industry: 'Garments | Textile | Manufacturing',
    welcomeBack: 'Welcome Back',
    signInPrompt: 'Sign in to your Garments ERP account',
    usernameLabel: 'Username',
    usernamePlaceholder: 'Username',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Password',
    rememberMe: 'Remember me',
    forgotPassword: 'Forgot password?',
    loginBtn: 'Login',
    loggingIn: 'Signing in...',
    quickLogin: 'Quick Demo Accounts (1-Click Fill)',
    secureDivider: 'Secure | Reliable | Efficient',
    footerText: 'Garments ERP v1.0 | Powered by FahimTechBD ERP',
  },
  bn: {
    qualityBuildsTrust: 'গুণমান আস্থা তৈরি করে',
    brandPrimary: 'গার্মেন্টস',
    erp: 'ইআরপি',
    tagline: 'উন্নত আগামীকালের জন্য স্মার্টার কোয়ালিটি ম্যানেজমেন্ট',
    steps: 'পর্যবেক্ষণ • নিয়ন্ত্রণ • উন্নতি',
    featQuality: 'কোয়ালিটি ম্যানেজমেন্ট',
    featAudit: 'অডিট ও ক্যাপা (CAPA)',
    featProduction: 'উৎপাদন ও পরিদর্শন',
    featReports: 'রিপোর্ট ও বিশ্লেষণ',
    tagCompliance: 'গুণমান / নিরাপত্তা / কমপ্লায়েন্স',
    industry: 'গার্মেন্টস | টেক্সটাইল | ম্যানুফ্যাকচারিং',
    welcomeBack: 'স্বাগতম',
    signInPrompt: 'আপনার গার্মেন্টস ERP অ্যাকাউন্টে সাইন ইন করুন',
    usernameLabel: 'ব্যবহারকারীর নাম',
    usernamePlaceholder: 'ব্যবহারকারীর নাম লিখুন',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'পাসওয়ার্ড লিখুন',
    rememberMe: 'মনে রাখুন',
    forgotPassword: 'পাসওয়ার্ড ভুলে গেছেন?',
    loginBtn: 'লগইন করুন',
    loggingIn: 'প্রবেশ করা হচ্ছে...',
    quickLogin: 'দ্রুত ডেমো অ্যাকাউন্টস (১-ক্লিক)',
    secureDivider: 'সুরক্ষিত | নির্ভরযোগ্য | দক্ষ',
    footerText: 'গার্মেন্টস ইআরপি সংস্করণ ১.০ | Powered by FahimTechBD ERP',
  },
};

const PARALLAX_DEPTH = 2.5;
const REMEMBERED_USER_KEY = 'erp_remembered_username';

export interface LoginPageProps {
  setupMode?: 'demo' | 'production' | null;
  brandInfo?: {
    companyName?: string;
    erpName?: string;
    erpTagline?: string;
    erpLogoUrl?: string;
    loginBgLightUrl?: string;
    loginBgDarkUrl?: string;
  };
}

export function LoginPage({ setupMode = 'demo', brandInfo }: LoginPageProps) {
  const { login } = useErpAuth();
  const { appearance, updateAppearance } = useAppearance();
  const isProductionMode = setupMode === 'production';
  const isDark = appearance.theme === 'dark';

  // Form & UI State
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const [identifier, setIdentifier] = useState(() => {
    if (!isProductionMode) return 'admin';
    if (typeof window !== 'undefined') {
      return localStorage.getItem(REMEMBERED_USER_KEY) || '';
    }
    return '';
  });
  const [password, setPassword] = useState(isProductionMode ? '' : 'admin');
  const [totpCode, setTotpCode] = useState('');
  const [requires2Fa, setRequires2Fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [hostHealth, setHostHealth] = useState<'checking' | 'mysql' | 'local' | 'offline'>('checking');

  // Direct DOM refs for 60fps parallax & 3D starfield (zero React re-renders per frame)
  const rootRef = useRef<HTMLDivElement>(null);
  const bgLayerRef = useRef<HTMLDivElement>(null);
  const brandLayerRef = useRef<HTMLDivElement>(null);
  const footerPillRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const cardShakeRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const magPillRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Live flags accessed inside rAF without restarting animation loops
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const isSubmittingRef = useRef(isSubmitting);
  isSubmittingRef.current = isSubmitting;

  const pointerRef = useRef({
    tx: 0,
    ty: 0,
    cx: 0,
    cy: 0,
    px: 0,
    py: 0,
    active: false,
  });

  // Lightweight live server health check (public endpoint, zero sensitive host info)
  useEffect(() => {
    let active = true;
    fetch('/api/setup/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setHostHealth('offline');
          return;
        }
        const json = await res.json().catch(() => null);
        setHostHealth(json?.isMysqlConnected ? 'mysql' : 'local');
      })
      .catch(() => {
        if (active) setHostHealth('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  // Panoramic 2.5x Multi-Layer Parallax + True 3D Spatial Starfield & Constellations
  // Active on desktop viewports (>= 1024px), respects prefers-reduced-motion, auto-pauses when tab is hidden.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let tick = 0;

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      if (width < 1024) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (bgLayerRef.current) bgLayerRef.current.style.transform = 'translate3d(0px, 0px, 0)';
        if (brandLayerRef.current) brandLayerRef.current.style.transform = 'translate3d(0px, 0px, 0)';
        if (footerPillRef.current) footerPillRef.current.style.transform = 'translate3d(0px, 0px, 0)';
        return;
      }
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    interface SpatialMote {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      r: number;
    }

    const motes: SpatialMote[] = [];
    const MOTE_COUNT = 74;
    for (let i = 0; i < MOTE_COUNT; i++) {
      motes.push({
        x: (Math.random() - 0.5) * 1650,
        y: (Math.random() - 0.5) * 1050,
        z: 0.28 + Math.random() * 1.85,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.14 - Math.random() * 0.3,
        r: 1.35 + Math.random() * 2.15,
      });
    }

    const handleMouseMove = (e: MouseEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      pointerRef.current.tx = (e.clientX / w) * 2 - 1;
      pointerRef.current.ty = (e.clientY / h) * 2 - 1;
      pointerRef.current.px = e.clientX;
      pointerRef.current.py = e.clientY;
      pointerRef.current.active = true;
    };

    const handleMouseLeave = () => {
      pointerRef.current.active = false;
    };

    const handleClick = (e: MouseEvent) => {
      // Subtle 3D spatial ripple on background clicks
      const target = e.target as HTMLElement | null;
      if (target?.closest('form, button, input, a')) return;
      for (const m of motes) {
        const scale = 1 / m.z;
        const sx = width / 2 + (m.x - pointerRef.current.cx * 110 * PARALLAX_DEPTH * scale) * scale * 0.72;
        const sy = height / 2 + (m.y - pointerRef.current.cy * 90 * PARALLAX_DEPTH * scale) * scale * 0.72;
        const dx = sx - e.clientX;
        const dy = sy - e.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < 260 && dist > 1) {
          const impulse = ((260 - dist) / 260) * 5.5;
          m.vx += (dx / dist) * impulse;
          m.vy += (dy / dist) * impulse;
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('click', handleClick);

    const renderFrame = () => {
      if (document.hidden || width < 1024) {
        animId = requestAnimationFrame(renderFrame);
        return;
      }

      tick += 0.011;
      const ptr = pointerRef.current;

      // Gentle ambient camera drift when pointer is idle
      if (!ptr.active) {
        ptr.tx = Math.sin(tick) * 0.56;
        ptr.ty = Math.cos(tick * 0.78) * 0.4;
      }

      // Smooth cinema lerp
      ptr.cx += (ptr.tx - ptr.cx) * 0.065;
      ptr.cy += (ptr.ty - ptr.cy) * 0.065;

      // 1. Multi-layer 2.5x Parallax Transforms (background & left hero ONLY — right login card stays 100% crisp)
      if (bgLayerRef.current) {
        const bx = -ptr.cx * 24 * PARALLAX_DEPTH;
        const by = -ptr.cy * 24 * PARALLAX_DEPTH;
        bgLayerRef.current.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`;
      }
      if (brandLayerRef.current) {
        const hx = -ptr.cx * 9 * PARALLAX_DEPTH;
        const hy = -ptr.cy * 9 * PARALLAX_DEPTH;
        brandLayerRef.current.style.transform = `translate3d(${hx.toFixed(2)}px, ${hy.toFixed(2)}px, 0)`;
      }
      if (footerPillRef.current) {
        const fx = -ptr.cx * 6 * PARALLAX_DEPTH;
        const fy = -ptr.cy * 6 * PARALLAX_DEPTH;
        footerPillRef.current.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0)`;
      }

      // 2. Cursor Spotlight Lens
      if (spotlightRef.current) {
        const lx = ptr.active ? ptr.px : (0.42 + ptr.cx * 0.28) * width;
        const ly = ptr.active ? ptr.py : (0.48 + ptr.cy * 0.25) * height;
        const glowColor = isDarkRef.current ? 'rgba(56, 189, 248, 0.18)' : 'rgba(37, 99, 235, 0.14)';
        spotlightRef.current.style.background = `radial-gradient(380px circle at ${lx.toFixed(0)}px ${ly.toFixed(0)}px, ${glowColor}, transparent 66%)`;
      }

      // 3. Magnetic 4 Real Feature Pills
      for (let i = 0; i < magPillRefs.current.length; i++) {
        const el = magPillRefs.current[i];
        if (!el) continue;
        if (!ptr.active) {
          el.style.transform = 'translate3d(0px, 0px, 0)';
          continue;
        }
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = ptr.px - cx;
        const dy = ptr.py - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 175 && dist > 0.5) {
          const pull = (1 - dist / 175) * 9.5;
          el.style.transform = `translate3d(${((dx / dist) * pull).toFixed(2)}px, ${((dy / dist) * pull).toFixed(2)}px, 0)`;
        } else {
          el.style.transform = 'translate3d(0px, 0px, 0)';
        }
      }

      // 4. FX 3: True 3D Z-Depth Spatial Starfield & Constellations
      ctx.clearRect(0, 0, width, height);
      const darkNow = isDarkRef.current;
      const warping = isSubmittingRef.current;
      const projected: { sx: number; sy: number; z: number }[] = [];

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += m.vx;
        m.y += m.vy;
        m.vx *= 0.985;
        m.vy = m.vy * 0.985 - 0.004;
        if (m.vy < -0.55) m.vy = -0.45;

        if (warping) {
          m.z -= 0.048;
        } else {
          m.z -= 0.0014;
        }

        if (m.z < 0.2) {
          m.z = 2.05;
          m.x = (Math.random() - 0.5) * 1650;
          m.y = (Math.random() - 0.5) * 1050;
        }
        if (m.y < -560) m.y = 560;
        if (m.x < -860) m.x = 860;
        if (m.x > 860) m.x = -860;

        const scale = 1 / m.z;
        const sx = width / 2 + (m.x - ptr.cx * 112 * PARALLAX_DEPTH * scale) * scale * 0.72;
        const sy = height / 2 + (m.y - ptr.cy * 92 * PARALLAX_DEPTH * scale) * scale * 0.72;

        if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;

        const radius = Math.max(0.85, Math.min(4.6, m.r * scale * (warping ? 1.15 : 0.88)));
        const alpha = Math.min(0.88, Math.max(0.16, (2.15 - m.z) * 0.44));

        projected.push({ sx, sy, z: m.z });

        ctx.beginPath();
        ctx.fillStyle = darkNow
          ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
          : `rgba(37, 99, 235, ${(alpha * 0.72).toFixed(3)})`;
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw proximity 3D constellation threads
      ctx.lineWidth = 0.85;
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j];
          if (Math.abs(a.z - b.z) > 0.46) continue;
          const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (dist < 105) {
            const lineAlpha = (1 - dist / 105) * (darkNow ? 0.34 : 0.26);
            ctx.strokeStyle = darkNow
              ? `rgba(56, 189, 248, ${lineAlpha.toFixed(3)})`
              : `rgba(37, 99, 235, ${lineAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  const t = TRANSLATIONS[lang];

  // Global branding configured in Settings -> General Settings (applies to all users)
  const rawCompanyName = (brandInfo?.companyName || '').trim();
  const configuredCompanyName =
    rawCompanyName && rawCompanyName !== 'Garments QMS ERP (Demo)' ? rawCompanyName : '';
  const configuredLogoUrl = (brandInfo?.erpLogoUrl || '').trim();
  const configuredTagline = (brandInfo?.erpTagline || '').trim();
  const lightWallpaperSrc = (brandInfo?.loginBgLightUrl || '').trim() || '/images/login-factory-light.jpg';
  const darkWallpaperSrc =
    (brandInfo?.loginBgDarkUrl || '').trim() ||
    (brandInfo?.loginBgLightUrl || '').trim() ||
    '/images/login-factory-dark.jpg';
  const hasCustomWallpaper = Boolean(
    isDark
      ? (brandInfo?.loginBgDarkUrl || brandInfo?.loginBgLightUrl || '').trim()
      : (brandInfo?.loginBgLightUrl || '').trim()
  );

  const triggerFailure = useCallback((msg: string, need2Fa?: boolean) => {
    if (need2Fa) setRequires2Fa(true);
    setErrorMsg(msg);
    setIsSubmitting(false);
    const el = cardShakeRef.current;
    if (el) {
      el.classList.remove('login-shake');
      void el.offsetWidth;
      el.classList.add('login-shake');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    if (typeof window !== 'undefined' && isProductionMode) {
      if (rememberMe && identifier.trim()) {
        localStorage.setItem(REMEMBERED_USER_KEY, identifier.trim());
      } else {
        localStorage.removeItem(REMEMBERED_USER_KEY);
      }
    }

    const result = await login(identifier, password, requires2Fa ? totpCode : undefined);
    if (!result.success) {
      triggerFailure(
        result.error || 'Invalid credentials. Please verify username and password.',
        result.requires2Fa
      );
    }
  };

  const featurePills = [
    {
      icon: Shield,
      label: t.featQuality,
      iconBg: 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300',
    },
    {
      icon: FileCheck2,
      label: t.featAudit,
      iconBg: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300',
    },
    {
      icon: Cpu,
      label: t.featProduction,
      iconBg: 'bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300',
    },
    {
      icon: BarChart3,
      label: t.featReports,
      iconBg: 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300',
    },
  ];

  return (
    <div
      ref={rootRef}
      className="min-h-[100dvh] w-full bg-slate-100 dark:bg-slate-950 flex flex-col justify-center relative overflow-x-hidden overflow-y-auto select-none selection:bg-blue-600 selection:text-white transition-colors"
    >
      {/* ========================================================================= */}
      {/* LAYER 0: PANORAMIC SMART GARMENT FACTORY FLOOR (2.5x PARALLAX + WARP)     */}
      {/* Oversized -inset-[88px] guarantees zero exposed edges at 2.5x parallax.  */}
      {/* ========================================================================= */}
      <div
        className={`fixed inset-0 pointer-events-none z-0 overflow-hidden transition-transform duration-700 ease-out ${
          isSubmitting ? 'scale-[1.10]' : 'scale-100'
        }`}
      >
        <div
          ref={bgLayerRef}
          className="absolute -inset-[88px] will-change-transform"
        >
          <img
            src={lightWallpaperSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            fetchPriority="high"
            onError={(e) => {
              const el = e.currentTarget;
              if (!el.src.endsWith('/images/login-factory-light.jpg')) {
                el.src = '/images/login-factory-light.jpg';
              }
            }}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              isDark ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <img
            src={darkWallpaperSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            fetchPriority="high"
            onError={(e) => {
              const el = e.currentTarget;
              if (!el.src.endsWith('/images/login-factory-dark.jpg')) {
                el.src = '/images/login-factory-dark.jpg';
              }
            }}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              isDark ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      </div>

      {/* LAYER 1: ADAPTIVE PANORAMIC CONTRAST VEIL */}
      <div
        className="fixed inset-0 pointer-events-none z-0 transition-opacity duration-500"
        style={{
          background: isDark
            ? hasCustomWallpaper
              ? 'linear-gradient(108deg, rgba(2, 6, 23, 0.76) 0%, rgba(2, 6, 23, 0.36) 48%, rgba(2, 6, 23, 0.74) 100%)'
              : 'linear-gradient(108deg, rgba(2, 6, 23, 0.56) 0%, rgba(2, 6, 23, 0.22) 48%, rgba(2, 6, 23, 0.68) 100%)'
            : hasCustomWallpaper
              ? 'linear-gradient(108deg, rgba(248, 250, 252, 0.84) 0%, rgba(248, 250, 252, 0.28) 48%, rgba(248, 250, 252, 0.64) 100%)'
              : 'linear-gradient(108deg, rgba(248, 250, 252, 0.66) 0%, rgba(248, 250, 252, 0.16) 48%, rgba(248, 250, 252, 0.56) 100%)',
        }}
      />

      {/* LAYER 2: FX 3 — TRUE 3D SPATIAL STARFIELD & CONSTELLATIONS (Desktop Only) */}
      <canvas
        ref={canvasRef}
        className="hidden lg:block fixed inset-0 pointer-events-none z-[5]"
      />

      {/* LAYER 3: MAGNETIC CURSOR SPOTLIGHT LENS */}
      <div
        ref={spotlightRef}
        className="hidden lg:block fixed inset-0 pointer-events-none z-[6]"
      />

      {/* ========================================================================= */}
      {/* FOREGROUND PANORAMIC STAGE: LEFT FLOATING BRAND + RIGHT SHARP LOGIN CARD  */}
      {/* ========================================================================= */}
      <div className="relative z-10 w-full max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-10 xl:px-12 py-5 sm:py-8 lg:py-10 flex flex-col lg:flex-row items-center lg:items-stretch justify-center lg:justify-between gap-8 lg:gap-12 my-auto min-h-[min(100dvh,760px)]">
        {/* LEFT PANORAMIC HERO COLUMN (Desktop — hidden on phones so Login Form is immediately above the fold) */}
        <div className="hidden lg:flex flex-col justify-between flex-1 max-w-xl py-3">
          {/* Top Floating Brand Block with Adaptive Readability Backdrop */}
          <div
            ref={brandLayerRef}
            className="space-y-3 will-change-transform rounded-3xl p-5 bg-white/78 dark:bg-slate-950/72 backdrop-blur-md border border-white/80 dark:border-slate-800/80 shadow-xl shadow-slate-900/10 dark:shadow-black/45 max-w-lg"
          >
            <span className="inline-block px-3 py-1 rounded-lg text-[11px] font-bold tracking-[0.2em] text-blue-700 dark:text-sky-300 bg-blue-50/95 dark:bg-sky-950/70 border border-blue-200/90 dark:border-sky-800/70 uppercase font-mono shadow-2xs">
              {configuredCompanyName || t.qualityBuildsTrust}
            </span>

            <h1 className="text-5xl xl:text-6xl font-black tracking-tight leading-none">
              <span className="text-slate-900 dark:text-white">{t.brandPrimary} </span>
              <span className="text-blue-600 dark:text-sky-400">{t.erp}</span>
            </h1>

            <p className="text-base xl:text-lg font-semibold text-slate-800 dark:text-slate-200 leading-snug max-w-md">
              {configuredTagline || t.tagline}
            </p>

            <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100/90 dark:bg-slate-900/85 px-3 py-1 rounded-full border border-slate-200/90 dark:border-slate-700/80">
              <span>{t.steps}</span>
            </div>
          </div>

          {/* Bottom-Left: 4 Magnetic Real Feature Pills + Industry Certification */}
          <div className="space-y-3.5 max-w-md pt-6">
            <div className="grid grid-cols-2 gap-2.5">
              {featurePills.map((pill, idx) => {
                const Icon = pill.icon;
                return (
                  <div
                    key={pill.label}
                    ref={(el) => {
                      magPillRefs.current[idx] = el;
                    }}
                    className="bg-white/95 dark:bg-slate-900/92 p-2.5 rounded-2xl border border-slate-200/95 dark:border-slate-700/85 shadow-md shadow-slate-900/5 dark:shadow-black/40 flex items-center gap-2.5 hover:border-blue-400 dark:hover:border-sky-400/70 transition-[border-color,box-shadow] duration-200 will-change-transform"
                  >
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${pill.iconBg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                      {pill.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              ref={footerPillRef}
              className="flex items-center justify-between gap-3 text-xs px-3.5 py-2.5 rounded-xl bg-white/94 dark:bg-slate-950/85 border border-slate-200/95 dark:border-slate-700/85 text-slate-700 dark:text-slate-200 shadow-sm will-change-transform"
            >
              <div className="flex items-center gap-2 font-semibold min-w-0">
                <Factory className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                <span className="truncate">{t.industry}</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-100/90 dark:bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-500/35 shrink-0">
                ISO 9001 / AQL Certified
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT PANEL: 100% RAZOR-SHARP SOLID SIGN-IN CARD (ZERO 3D TILT / BLUR)    */}
        {/* ========================================================================= */}
        <div
          ref={cardShakeRef}
          className="login-sharp-card w-full max-w-[440px] shrink-0 self-center"
        >
          <div className="login-beam-frame shadow-2xl shadow-slate-900/25 dark:shadow-black/75">
            <div className="login-beam-inner bg-white dark:bg-slate-900 p-5 sm:p-7 lg:p-8 flex flex-col justify-between transition-colors">
              {/* Top Row: Theme Toggle + Language Switcher (EN / বাংলা) */}
              <div className="flex items-center justify-end gap-2 pb-2">
                <button
                  type="button"
                  onClick={() => updateAppearance({ theme: isDark ? 'light' : 'dark' })}
                  title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-label="Toggle light or dark theme"
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
                </button>
                <div className="p-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      lang === 'en'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('bn')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      lang === 'bn'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              {/* Center Form Section */}
              <div className="w-full space-y-5 py-2">
                {/* Logo & Garments ERP Brand Header */}
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center justify-center gap-2.5 mb-1">
                    <div className="relative flex items-center justify-center">
                      {configuredLogoUrl ? (
                        <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shadow-sm">
                          <img
                            src={configuredLogoUrl}
                            alt={configuredCompanyName || 'Garments ERP Logo'}
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/25">
                          <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
                        </div>
                      )}
                    </div>
                    <div className="text-left leading-none pl-0.5 max-w-[260px]">
                      <div className="text-2xl font-black tracking-tight">
                        <span className="text-slate-900 dark:text-white">{t.brandPrimary} </span>
                        <span className="text-blue-600 dark:text-sky-400">{t.erp}</span>
                      </div>
                      <div className="text-[10px] font-bold tracking-wider text-blue-600 dark:text-sky-400 uppercase font-mono mt-0.5 truncate">
                        {configuredCompanyName || 'QUALITY MANAGEMENT SYSTEM'}
                      </div>
                    </div>
                  </div>

                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight pt-1.5">
                    {t.welcomeBack}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                    {t.signInPrompt}
                  </p>
                </div>

                {/* Error Message Alert */}
                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Quick Demo Launch CTA (Demo Mode Only) */}
                {!isProductionMode && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        setIsSubmitting(true);
                        const result = await login('admin', 'admin', requires2Fa ? totpCode : undefined);
                        if (!result.success) {
                          triggerFailure(result.error || 'Failed to start demo.', result.requires2Fa);
                        }
                      }}
                      disabled={isSubmitting}
                      className="w-full py-2.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 hover:from-emerald-500 hover:to-blue-500 active:scale-[0.99] transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer border border-emerald-400/30 disabled:opacity-70"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                      <span>Launch Instant Demo (Super Admin)</span>
                    </button>

                    <div className="relative flex py-0.5 items-center">
                      <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                      <span className="flex-shrink mx-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                        Or Sign In / Select Persona
                      </span>
                      <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                    </div>
                  </div>
                )}

                {/* Login Form */}
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {/* Username Input */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      name="username"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder={t.usernamePlaceholder}
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:border-blue-600 dark:focus:border-sky-400 focus:ring-4 focus:ring-blue-500/15 transition-all font-medium"
                    />
                  </div>

                  {/* Password Input */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      onKeyUp={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                      onKeyDown={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                      placeholder={t.passwordPlaceholder}
                      className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:border-blue-600 dark:focus:border-sky-400 focus:ring-4 focus:ring-blue-500/15 transition-all font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {capsLockOn && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 px-2.5 py-1.5 rounded-lg">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Caps Lock is ON</span>
                    </div>
                  )}

                  {requires2Fa && (
                    <div className="relative animate-in fade-in slide-in-from-top-1">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-600 dark:text-sky-400">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 6-digit Authenticator (2FA) code"
                        className="w-full pl-10 pr-4 py-2.5 text-sm font-mono tracking-widest rounded-xl border border-blue-400 dark:border-sky-500 bg-blue-50/50 dark:bg-blue-950/40 text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:tracking-normal focus:outline-hidden focus:border-blue-600 focus:ring-4 focus:ring-blue-500/15 transition-all font-bold"
                      />
                    </div>
                  )}

                  {/* Remember Me & Forgot Password */}
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                      />
                      <span>{t.rememberMe}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setIsForgotModalOpen(true)}
                      className="text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 font-semibold cursor-pointer transition-colors"
                    >
                      {t.forgotPassword}
                    </button>
                  </div>

                  {/* Login Button with Ambient Shimmer & Arrow */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="login-btn-shine w-full py-2.5 px-4 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all shadow-md shadow-blue-600/25 flex items-center justify-center gap-2 cursor-pointer group disabled:opacity-75"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{t.loggingIn}</span>
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        <span>{t.loginBtn}</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Quick 1-Click Role Presets Dropdown (Demo Mode Only) */}
                {!isProductionMode && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => setIsQuickOpen(!isQuickOpen)}
                      className="w-full py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        <span>{t.quickLogin}</span>
                      </div>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isQuickOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isQuickOpen && (
                      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2 pt-2 animate-in fade-in slide-in-from-top-1">
                        {QUICK_ACCOUNTS.map((acc) => (
                          <button
                            key={acc.username}
                            type="button"
                            onClick={async () => {
                              setIdentifier(acc.username);
                              setPassword(acc.pass);
                              setErrorMsg(null);
                              setIsSubmitting(true);
                              const result = await login(acc.username, acc.pass);
                              if (!result.success) {
                                triggerFailure(result.error || 'Login failed.', result.requires2Fa);
                              }
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              identifier === acc.username
                                ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-500/15 text-blue-900 dark:text-white shadow-2xs font-bold'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {acc.label}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-sky-300 font-bold shrink-0">
                                1-Click
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {acc.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Footer Section + Live Server Health Status */}
              <div className="pt-4 mt-2 text-center space-y-1.5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-center">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      hostHealth === 'mysql'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : hostHealth === 'local'
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                          : hostHealth === 'offline'
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {hostHealth === 'offline' ? (
                      <WifiOff className="w-3 h-3" />
                    ) : (
                      <Wifi className={`w-3 h-3 ${hostHealth === 'checking' ? 'animate-pulse' : ''}`} />
                    )}
                    <span>
                      {hostHealth === 'mysql'
                        ? 'Host Online • MySQL Connected'
                        : hostHealth === 'local'
                          ? 'Host Online • Local Store'
                          : hostHealth === 'offline'
                            ? 'Host Unreachable'
                            : 'Checking Host Status...'}
                    </span>
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {t.secureDivider}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {t.footerText}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {isForgotModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">Garments ERP Password Recovery</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsForgotModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            {isProductionMode ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  This ERP instance is running in <strong>Production Mode</strong> with custom administrator credentials configured during setup.
                </p>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Please contact your factory <strong>Super Administrator</strong> or <strong>IT Systems Officer</strong> to reset your password in <em>Settings → RBAC &amp; User Management</em>.
                </div>
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(false)}
                  className="w-full py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Default administrator access for this factory deployment is configured with credentials:
                </p>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 font-mono text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Super Admin Username:</span>
                    <span className="font-bold text-slate-900 dark:text-white">admin</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Default Password:</span>
                    <span className="font-bold text-blue-600 dark:text-sky-400">admin</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400">QA Lead:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">tania.qa / qa</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  For security compliance and custom password resets, please contact your factory IT Security Officer or HR Systems Administrator.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setIdentifier('admin');
                    setPassword('admin');
                    setIsForgotModalOpen(false);
                  }}
                  className="w-full py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                >
                  Autofill Admin Credentials &amp; Close
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
