import type { Metadata, Viewport } from 'next';
import {
  Inter,
  Roboto,
  Outfit,
  Plus_Jakarta_Sans,
  Poppins,
  DM_Sans,
  Space_Grotesk,
  JetBrains_Mono,
  Hind_Siliguri,
} from 'next/font/google';
import './globals.css'; // Global styles
import { ErpFeedbackProvider } from '@/components/ui/ErpFeedbackProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-roboto', display: 'swap' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit', display: 'swap' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-poppins', display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' });
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk', display: 'swap' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono', display: 'swap' });
const hindSiliguri = Hind_Siliguri({ subsets: ['bengali', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-hind-siliguri', display: 'swap' });

const fontVariables = [
  inter.variable,
  roboto.variable,
  outfit.variable,
  jakarta.variable,
  poppins.variable,
  dmSans.variable,
  spaceGrotesk.variable,
  jetbrainsMono.variable,
  hindSiliguri.variable,
].join(' ');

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
    <html lang="en" className={fontVariables} data-ui-size="roomy" data-font="inter" suppressHydrationWarning>
      <body className="bg-slate-50 text-slate-900 antialiased" suppressHydrationWarning>
        <ErpFeedbackProvider>
          {children}
        </ErpFeedbackProvider>
      </body>
    </html>
  );
}
