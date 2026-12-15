import type { Metadata, Viewport } from 'next';
import { Inter, Montserrat } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-body',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Tübitak — Yerli ve Millî Eğitsel Oyun Platformu',
  description:
    'Öğretmenlerin CSV ile dakikalar içinde yarışma hazırladığı, öğrencilerin 3D karakterlerle kule, yarış ve savunma modlarında yarıştığı yerli eğitsel oyun platformu.',
};

export const viewport: Viewport = {
  themeColor: '#3a050e',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
