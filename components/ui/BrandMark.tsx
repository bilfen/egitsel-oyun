import Link from 'next/link';

interface BrandMarkProps {
  /** Logo altındaki küçük açıklama. Gizlemek için null verin. */
  subtitle?: string | null;
}

/** Tüm sayfa başlıklarında kullanılan ortak logo bağlantısı. */
export function BrandMark({ subtitle = '3D Eğitim Yarışması' }: BrandMarkProps) {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-neon-cyan to-[#4b9dff] text-sm font-extrabold text-[#04121b]">
        T
      </span>
      <span className="leading-tight">
        <span className="block text-[12px] font-bold tracking-[0.18em] text-white">TÜBİTAK</span>
        {subtitle && <span className="block text-[10px] tracking-wide text-white/45">{subtitle}</span>}
      </span>
    </Link>
  );
}
