import type { Metadata, Viewport } from 'next';
import './globals.css'; // Global styles
import { ErpFeedbackProvider } from '@/components/ui/ErpFeedbackProvider';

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
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased" suppressHydrationWarning>
        <ErpFeedbackProvider>
          {children}
        </ErpFeedbackProvider>
      </body>
    </html>
  );
}
