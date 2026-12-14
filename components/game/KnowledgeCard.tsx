import type { ReactNode } from 'react';

interface KnowledgeCardProps {
  correctOptionIndex: number;
  correctOption: string;
  explanation?: string | null;
  /** Açıklama yoksa gösterilecek yedek cümle. */
  fallback?: string | null;
  /** Karta eklenecek ek bilgi (oyuncunun sonucu, sınıf sayacı gibi). */
  children?: ReactNode;
  className?: string;
}

/** Cevaptan sonra gösterilen ortak bilgi kartı: doğru şık ve kısa açıklama. */
export function KnowledgeCard({
  correctOptionIndex,
  correctOption,
  explanation,
  fallback,
  children,
  className = '',
}: KnowledgeCardProps) {
  return (
    <div className={`rounded-xl border border-neon-cyan/40 bg-neon-cyan/[0.07] p-3 ${className}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neon-cyan">
        📘 Bilgi kartı
      </p>
      <p className="mt-1.5 text-sm font-bold leading-snug text-white">
        Doğru cevap:{' '}
        <span className="text-neon-lime">
          {['A', 'B', 'C', 'D'][correctOptionIndex]}) {correctOption}
        </span>
      </p>
      {explanation ? (
        <p className="mt-1.5 text-xs leading-relaxed text-white/70">{explanation}</p>
      ) : fallback ? (
        <p className="mt-1.5 text-xs leading-relaxed text-white/50">{fallback}</p>
      ) : null}
      {children}
    </div>
  );
}
