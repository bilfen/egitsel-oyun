/**
 * Türk bayrağı — 4/3/2021 tarihli Türk Bayrağı Kanunu oranlarıyla.
 * Kaynak: Wikimedia Commons "Flag of Turkey.svg" resmî geometrisi.
 * Görünüm oranı 3:2'dir; kapsayıcının da 3:2 olması gerekir.
 */
export function TurkishFlag({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 -30000 90000 60000"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label="Türk bayrağı"
    >
      <path fill="#e30a17" d="m0-30000h90000v60000H0z" />
      <path
        fill="#fff"
        d="m41750 0 13568-4408-8386 11541V-7133l8386 11541zm925 8021a15000 15000 0 1 1 0-16042 12000 12000 0 1 0 0 16042z"
      />
    </svg>
  );
}
