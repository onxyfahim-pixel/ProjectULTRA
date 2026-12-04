import type { Metadata, Viewport } from 'next';
import './globals.css'; // Global styles
import { ErpFeedbackProvider } from '@/components/ui/ErpFeedbackProvider';

const GOOGLE_FONTS_STYLESHEET =
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Poppins:wght@400;500;600;700;800&family=Roboto:wght@400;500;700&family=Space+Grotesk:wght@400;500;600;700&display=swap';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#2563eb' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Garments QMS ERP',
  applicationName: 'Garments QMS ERP',
  description: 'Garments Quality Management System & ERP dashboard with unified modular navigation, standard data tables, JWT & RBAC Express backend, PostgreSQL Prisma integration, and real-time WebSocket inventory sync.',
  icons: {
    icon: [
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/icons/icon-192x192.png',
  },
  openGraph: {
    title: 'Garments QMS ERP',
    description: 'Garments Quality Management System & ERP dashboard with unified modular navigation, standard data tables, JWT & RBAC Express backend, PostgreSQL Prisma integration, and real-time WebSocket inventory sync.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Garments QMS ERP',
    description: 'Garments Quality Management System & ERP dashboard with unified modular navigation, standard data tables, JWT & RBAC Express backend, PostgreSQL Prisma integration, and real-time WebSocket inventory sync.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-ui-size="roomy" data-font="inter" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_STYLESHEET} />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased" suppressHydrationWarning>
        <ErpFeedbackProvider>
          {children}
        </ErpFeedbackProvider>
      </body>
    </html>
  );
}
