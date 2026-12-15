import Link from 'next/link';
import { TurkishFlag } from '@/components/ui/TurkishFlag';

interface BrandMarkProps {
  /** Logo altındaki küçük açıklama. Gizlemek için null verin. */
  subtitle?: string | null;
}

/** Tüm sayfa başlıklarında kullanılan ortak logo bağlantısı. */
export function BrandMark({ subtitle = 'Bil, yüksel, yıldız ol' }: BrandMarkProps) {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="block h-8 w-12 shrink-0 overflow-hidden rounded-[7px] border-2 border-[#ffe066] shadow-[0_3px_0_#6e0718]">
        <TurkishFlag className="h-full w-full" />
      </span>
      <span className="leading-tight">
        <span className="block text-[13px] font-black tracking-[0.16em] text-white">YÖRÜNGE</span>
        {subtitle && (
          <span className="block text-[10px] font-semibold tracking-wide text-neon-amber/80">
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  );
}
