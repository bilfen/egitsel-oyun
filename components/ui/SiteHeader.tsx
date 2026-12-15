import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark } from './BrandMark';

const NAV = [
  { href: '/testler', label: 'Testler' },
  { href: '/siralama', label: 'Sıralama' },
  { href: '/oyunlar', label: 'Oyunlar' },
  { href: '/hesap', label: 'Hesabım' },
  { href: '/ayarlar', label: 'Ayarlar' },
  { href: '/teacher', label: 'Öğretmen' },
];

interface SiteHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
}

/** Tüm iç sayfaların ortak üst çubuğu ve sayfa başlığı. */
export function SiteHeader({ title, subtitle, eyebrow, actions }: SiteHeaderProps) {
  return (
    <>
      <header className="glass-nav">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <BrandMark />

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="nav-link">
                {item.label}
              </Link>
            ))}
          </nav>

          <Link href="/play" className="btn-primary px-3 py-2 text-xs">
            Oyuna Katıl
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-5 pt-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </>
  );
}
