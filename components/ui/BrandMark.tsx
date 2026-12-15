import Link from 'next/link';

interface BrandMarkProps {
  /** Logo altındaki küçük açıklama. Gizlemek için null verin. */
  subtitle?: string | null;
}

/** Beyaz hilal ve beş köşeli yıldız (Ay Yıldız esintili madalyon). */
function AyYildiz() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="h-7 w-7">
      <path
        fillRule="evenodd"
        d="M26 12a20 20 0 1 0 0 40a20 20 0 1 0 0-40ZM34 15a17 17 0 1 0 0 34a17 17 0 1 0 0-34Z"
        fill="currentColor"
      />
      <polygon
        points="44,26 45.45,30.01 49.71,30.15 46.34,32.76 47.53,36.85 44,34.46 40.47,36.85 41.66,32.76 38.29,30.15 42.55,30.01"
        fill="currentColor"
      />
    </svg>
  );
}

/** Tüm sayfa başlıklarında kullanılan ortak logo bağlantısı. */
export function BrandMark({ subtitle = '3D Eğitim Yarışması' }: BrandMarkProps) {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#ffe066] bg-gradient-to-b from-[#e61c3c] to-[#a80d26] text-white shadow-[0_4px_0_#6e0718]">
        <AyYildiz />
      </span>
      <span className="leading-tight">
        <span className="block text-[13px] font-black tracking-[0.16em] text-white">TÜBİTAK</span>
        {subtitle && (
          <span className="block text-[10px] font-semibold tracking-wide text-neon-amber/80">
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  );
}
