import type { Metadata, Viewport } from 'next';
import { Inter, Sora } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-body',
  display: 'swap',
});

const sora = Sora({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Tübitak — 3D Eğitim Yarışması Platformu',
  description:
    'Öğretmenlerin yapay zekâ ile dakikalar içinde yarışma hazırladığı, öğrencilerin 3D karakterlerle kule, yarış ve savunma modlarında yarıştığı eğitsel oyun platformu.',
};

export const viewport: Viewport = {
  themeColor: '#05070f',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${sora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
