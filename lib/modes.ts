/**
 * Oyun modları — tek kaynak.
 *
 * Her mod aynı öğrenme katmanını (soru → cevap → bilgi kartı → tekrar) kullanır;
 * farklı olan şey kural, süre, puan ve öğretim ilkesidir. Kurallar sunucuda
 * lib/gameplay, lib/scoring, lib/game ve API rotasında bu dosyadan okunur;
 * arayüz de aynı kaynaktan beslenir. Böylece yeni bir mod eklemek için tek yer
 * değiştirmek yeterlidir.
 */

export type GameMode =
  | 'tower'
  | 'race'
  | 'defense'
  | 'classic'
  | 'flash'
  | 'chain'
  | 'puzzle'
  | 'detective'
  | 'mission'
  | 'olympiad';

/** Mevcut 3B sahnelerden hangisi kullanılacak. */
export type SceneKind = 'tower' | 'race' | 'defense';

export interface ModeRules {
  /** Soru başına süre (saniye). */
  questionSeconds: number;
  /** Doğru cevapta kazanılan ilerleme. */
  stepsCorrect: number;
  /** Hızlı doğru cevapta ek ilerleme. */
  fastBonus: number;
  /** Yanlış cevapta kaybedilen ilerleme. */
  fallSteps: number;
  /** Bu modda ipucu istenebilir mi? */
  hintEnabled: boolean;
  /** İpucu kullanılan doğru cevaptan düşülen puan. */
  hintPenalty: number;
  /** Doğru cevabın temel puanı. */
  baseCorrect: number;
  /** Hız bonusunun üst sınırı. */
  maxSpeedBonus: number;
  /** Serideki her ardışık doğru için ek puan. */
  streakBonusPerStep: number;
  /** En fazla sayılan seri adımı. */
  maxStreakSteps: number;
  /** Zirveye ulaşmak oyunu bitirir mi? false ise kazanan puana göre seçilir. */
  raceToSummit: boolean;
  /** Nefesle zıplama açık mı? Kapalıysa ilerleme yalnızca doğru cevaptan gelir. */
  hopEnabled: boolean;
  /** Sahnedeki ilerleme birimi (basamak, km, blok...). */
  unit: string;
  /** İlerleme çubuğunun başlığı. */
  trackLabel: string;
  /** Zıplama düğmesi etiketi. */
  hopLabel: string;
  /** Öğrenciye gösterilen kısa kural. */
  rule: string;
  /** Bilgi kartından sonra gösterilen öğretici cümle. */
  learn: string;
  /** 3B sahne türü. */
  scene: SceneKind;
}

export interface GameModeInfo {
  key: GameMode;
  index: string;
  label: string;
  icon: string;
  tagline: string;
  focus: string;
  /** Dayandığı öğrenme ilkesi. */
  principle: string;
  /** İlkenin kısa bilimsel gerekçesi. */
  evidence: string;
  /** Ana sayfa kartı arka plan rengi (Tailwind sınıfları). */
  accent: string;
  ring: string;
  rules: ModeRules;
}

export const GAME_MODES: Record<GameMode, GameModeInfo> = {
  tower: {
    key: 'tower',
    index: '01',
    label: 'Kule Tırmanışı',
    icon: '🏗️',
    tagline: 'Doğru bilgi seni bir üst basamağa taşır; zirveye ilk ulaşan kazanır.',
    focus: 'Basamak basamak konu bilgisi',
    principle: 'Geri getirme pratiği',
    evidence: 'Bilgiyi hatırlamak, tekrar okumaktan daha kalıcı öğrenme sağlar (Roediger & Karpicke, 2006).',
    accent: 'from-neon-amber/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-amber/60',
    rules: {
      questionSeconds: 15,
      stepsCorrect: 8,
      fastBonus: 2,
      fallSteps: 3,
      hintEnabled: true,
      hintPenalty: 30,
      baseCorrect: 100,
      maxSpeedBonus: 100,
      streakBonusPerStep: 20,
      maxStreakSteps: 5,
      raceToSummit: true,
      hopEnabled: true,
      unit: 'basamak',
      trackLabel: 'Kule tırmanışı',
      hopLabel: 'Zıpla',
      rule: 'Her doğru cevap +8 basamak, yanlış cevap −3 basamak.',
      learn:
        'Kule, konunun basamakları gibi çalışır: doğru bildiğin her bilgi seni bir üst basamağa taşır. Yanlışta kartı oku, aynı soru tekrar turunda geri gelir.',
      scene: 'tower',
    },
  },
  race: {
    key: 'race',
    index: '02',
    label: 'Uzay Pist Yarışı',
    icon: '🚀',
    tagline: 'Hızlı ve doğru cevap turbolu ilerletir; yanlış cevap yavaşlatır.',
    focus: 'Hız değil, doğru bilgi yarışı',
    principle: 'Akıcılık (otomatikleşme)',
    evidence: 'Doğru bilgiyi hızlı geri çağırmak, sınavlarda ve günlük kullanımda akıcılık sağlar.',
    accent: 'from-neon-cyan/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-cyan/60',
    rules: {
      questionSeconds: 15,
      stepsCorrect: 6,
      fastBonus: 4,
      fallSteps: 1,
      hintEnabled: true,
      hintPenalty: 20,
      baseCorrect: 80,
      maxSpeedBonus: 140,
      streakBonusPerStep: 20,
      maxStreakSteps: 5,
      raceToSummit: true,
      hopEnabled: true,
      unit: 'km',
      trackLabel: 'Pist',
      hopLabel: 'Turbo',
      rule: 'Her doğru cevap +6 km, yanlış cevap −1 km; hızlı cevap ekstra +4 km kazandırır.',
      learn:
        'Pistte hız puan değil bilgi kazandırır: doğru cevap seni ileri taşır. Emin değilsen ipucu al, sonra doğru cevabı öğren.',
      scene: 'race',
    },
  },
  defense: {
    key: 'defense',
    index: '03',
    label: 'Kale Savunması',
    icon: '🏰',
    tagline: 'Doğru cevaplar kalene blok ekler; yanlış cevaplar duvarı zayıflatır.',
    focus: 'Doğru cevapla güçlenen kale',
    principle: 'Biçimlendirici geri bildirim',
    evidence: 'Not baskısı olmadan verilen açıklayıcı geri bildirim öğrenmeyi belirgin biçimde artırır (Black & Wiliam, 1998; Hattie & Timperley, 2007).',
    accent: 'from-neon-lime/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-lime/60',
    rules: {
      questionSeconds: 20,
      stepsCorrect: 6,
      fastBonus: 1,
      fallSteps: 4,
      hintEnabled: true,
      hintPenalty: 25,
      baseCorrect: 100,
      maxSpeedBonus: 80,
      streakBonusPerStep: 15,
      maxStreakSteps: 5,
      raceToSummit: true,
      hopEnabled: true,
      unit: 'blok',
      trackLabel: 'Kale duvarı',
      hopLabel: 'Blok ekle',
      rule: 'Her doğru cevap +6 blok, yanlış cevap −4 blok; düşünmek için 20 saniye var.',
      learn:
        'Kaleyi ayakta tutan şey doğru cevaplardır. Yanlış yaptığın soruyu bilgi kartından tekrar ederek kaleni yeniden güçlendir.',
      scene: 'defense',
    },
  },
  classic: {
    key: 'classic',
    index: '04',
    label: 'Sınıf Bilgi Yarışı',
    icon: '🎯',
    tagline: 'Herkes aynı anda yarışır, yanlış cevap puan kaybettirmez; sıralama puanladır.',
    focus: 'Sınıfça sıcak başlangıç',
    principle: 'Düşük riskli değerlendirme',
    evidence: 'Düşük riskli kısa testler kaygıyı azaltır ve bilgiyi canlı tutar (Roediger vd., 2011).',
    accent: 'from-neon-pink/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-pink/60',
    rules: {
      questionSeconds: 20,
      stepsCorrect: 5,
      fastBonus: 1,
      fallSteps: 0,
      hintEnabled: true,
      hintPenalty: 30,
      baseCorrect: 100,
      maxSpeedBonus: 100,
      streakBonusPerStep: 20,
      maxStreakSteps: 5,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'adım',
      trackLabel: 'Sıra yarışı',
      hopLabel: 'Zıpla',
      rule: 'Her doğru cevap +5 adım, yanlış cevap adım kaybettirmez. 20 saniye süre var, ipucu 30 puan.',
      learn:
        'Bu modda yarışma hissi arkadaşçadır: yanlış cevap seni geri düşürmez. Bilgi kartını okuyup sonraki soruda daha güçlü ol.',
      scene: 'tower',
    },
  },
  flash: {
    key: 'flash',
    index: '05',
    label: 'Şimşek Turu',
    icon: '⚡',
    tagline: 'Her soru 10 saniye, ipucu yok; hızlı ve doğru hatırlamak ödüllendirilir.',
    focus: 'Hızlı geri çağırma',
    principle: 'Hızlı geri çağırma pratiği',
    evidence: 'Kısa süreli tekrar bilgiyi otomatik hale getirir; bilgi kartını okumak anlamayı tamamlar (Dunlosky vd., 2013).',
    accent: 'from-neon-violet/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-violet/60',
    rules: {
      questionSeconds: 10,
      stepsCorrect: 7,
      fastBonus: 3,
      fallSteps: 2,
      hintEnabled: false,
      hintPenalty: 0,
      baseCorrect: 90,
      maxSpeedBonus: 150,
      streakBonusPerStep: 25,
      maxStreakSteps: 5,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'kıvılcım',
      trackLabel: 'Şimşek teli',
      hopLabel: 'Turbo',
      rule: 'Her soru 10 saniye, ipucu yok. Doğru cevap +7 kıvılcım, yanlış −2 kıvılcım.',
      learn:
        'Hız çalışmak için değil, bildiğini hemen çağırmak içindir. Yanlışını bilgi kartından öğren; yavaş ve doğru düşünmek de bir beceridir.',
      scene: 'race',
    },
  },
  chain: {
    key: 'chain',
    index: '06',
    label: 'Hafıza Zinciri',
    icon: '🔗',
    tagline: 'İpucu yok; seri bozulmadan doğru bilmek zinciri büyütür ve bonus kazandırır.',
    focus: 'Kesintisiz hatırlama serisi',
    principle: 'Aralıklı tekrar',
    evidence: 'Aynı bilgiyi farklı zamanlarda hatırlamak, tek seferde çalışmaktan daha kalıcıdır (Cepeda vd., 2006).',
    accent: 'from-neon-amber/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-amber/60',
    rules: {
      questionSeconds: 18,
      stepsCorrect: 6,
      fastBonus: 1,
      fallSteps: 2,
      hintEnabled: false,
      hintPenalty: 0,
      baseCorrect: 100,
      maxSpeedBonus: 60,
      streakBonusPerStep: 40,
      maxStreakSteps: 6,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'halka',
      trackLabel: 'Hafıza zinciri',
      hopLabel: 'Zıpla',
      rule: 'İpucu yok. Seri bozulmadan her doğru cevap +6 halka ve artan seri bonusu kazandırır.',
      learn:
        'Zincir, her derste geri dönen bilgi gibidir: soruyu tekrar gördükçe hatırlaman güçlenir. Hata olsa da zinciri yeniden kurmak önemlidir.',
      scene: 'tower',
    },
  },
  puzzle: {
    key: 'puzzle',
    index: '07',
    label: 'Bilgi Yapbozu',
    icon: '🧩',
    tagline: 'Her doğru cevap bir parça; bilgi kartını okuyup bütünü tamamla.',
    focus: 'Anlamı parçalara ayırma',
    principle: 'Kendi kendine açıklama',
    evidence: 'Cevabın neden doğru olduğunu açıklamak bilgiyi anlamlı ve kalıcı yapar (Bisra vd., 2018).',
    accent: 'from-neon-cyan/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-cyan/60',
    rules: {
      questionSeconds: 20,
      stepsCorrect: 10,
      fastBonus: 0,
      fallSteps: 2,
      hintEnabled: true,
      hintPenalty: 20,
      baseCorrect: 110,
      maxSpeedBonus: 60,
      streakBonusPerStep: 20,
      maxStreakSteps: 5,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'parça',
      trackLabel: 'Yapboz',
      hopLabel: 'Blok ekle',
      rule: 'Her doğru cevap +10 parça; süre 20 saniye, hız değil doğru açıklama önemlidir.',
      learn:
        'Doğru cevabı seçtikten sonra “neden?” diye sor: bilgi kartı tam da bunun içindir. Parçaları anlaman yapbozu tamamlatır.',
      scene: 'defense',
    },
  },
  detective: {
    key: 'detective',
    index: '08',
    label: 'Bilgi Dedektifi',
    icon: '🕵️',
    tagline: 'İpucu çok ucuz: eleyerek ve çıkarım yaparak doğru cevabı bul.',
    focus: 'İpucuyla yönlendirilmiş çıkarım',
    principle: 'Yönlendirilmiş geri bildirim',
    evidence: 'İpucu ve geri bildirim, öğrencinin doğru cevaba kendi adımlarıyla ulaşmasına yardım eder (Hattie & Timperley, 2007).',
    accent: 'from-neon-violet/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-violet/60',
    rules: {
      questionSeconds: 20,
      stepsCorrect: 7,
      fastBonus: 1,
      fallSteps: 2,
      hintEnabled: true,
      hintPenalty: 10,
      baseCorrect: 110,
      maxSpeedBonus: 80,
      streakBonusPerStep: 15,
      maxStreakSteps: 5,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'iz',
      trackLabel: 'İz sürme',
      hopLabel: 'Turbo',
      rule: 'İpucu yalnızca 10 puan. Doğru cevap +7 iz, yanlış cevap −2 iz; 20 saniye var.',
      learn:
        'Dedektif gibi çalış: önce kendin düşün, takıldıysan ucuza ipucu al ve iki yanlış şıkkı ele. Sonra kalan şıkları karşılaştır.',
      scene: 'race',
    },
  },
  mission: {
    key: 'mission',
    index: '09',
    label: 'Görev Yolculuğu',
    icon: '🗺️',
    tagline: 'Küçük görev adımlarıyla ilerle; konuyu baştan sona tamamla.',
    focus: 'Adım adım ilerleme',
    principle: 'Aşamalı hedef (ustalık)',
    evidence: 'Küçük hedeflere bölünen tekrar, öğrenciyi adım adım ustalığa taşır (Dunlosky vd., 2013).',
    accent: 'from-neon-lime/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-lime/60',
    rules: {
      questionSeconds: 15,
      stepsCorrect: 5,
      fastBonus: 1,
      fallSteps: 2,
      hintEnabled: true,
      hintPenalty: 25,
      baseCorrect: 100,
      maxSpeedBonus: 100,
      streakBonusPerStep: 20,
      maxStreakSteps: 5,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'görev',
      trackLabel: 'Görev haritası',
      hopLabel: 'Zıpla',
      rule: 'Her doğru cevap +5 görev adımı, yanlış −2; en yüksek puanı toplayan kazanır.',
      learn:
        'Her soru haritadaki bir görevdir. Küçük adımlarla ilerlemek, büyük konuyu tamamlamanın en güvenilir yoludur.',
      scene: 'tower',
    },
  },
  olympiad: {
    key: 'olympiad',
    index: '10',
    label: 'Deneme Sınavı',
    icon: '📝',
    tagline: 'Süre 30 saniye, ipucu yok, yanlış cevap kaybettirmez; sınav provası yap.',
    focus: 'Sınav biçimine alışma',
    principle: 'Deneme testi (biçimlendirici)',
    evidence: 'Aralıklı deneme testleri kalıcılığı artırır ve sınav biçimine alışmayı sağlar (Agarwal vd., 2021).',
    accent: 'from-neon-pink/25 via-transparent to-transparent',
    ring: 'group-hover:border-neon-pink/60',
    rules: {
      questionSeconds: 30,
      stepsCorrect: 5,
      fastBonus: 0,
      fallSteps: 0,
      hintEnabled: false,
      hintPenalty: 0,
      baseCorrect: 120,
      maxSpeedBonus: 30,
      streakBonusPerStep: 10,
      maxStreakSteps: 5,
      raceToSummit: false,
      hopEnabled: false,
      unit: 'net',
      trackLabel: 'Deneme sınavı',
      hopLabel: 'Blok ekle',
      rule: 'Her soru 30 saniye, ipucu yok, yanlış cevap kaybettirmez. Düşünmek için zaman var.',
      learn:
        'Deneme sınavı, gerçek sınavdan önce biçime alışmak içindir. Acele etme, soruyu sonuna kadar oku; yanlışın bilgi kartından öğren.',
      scene: 'defense',
    },
  },
};

/** Mod listesi — ana sayfa ve öğretmen panelindeki sıralama. */
export const GAME_MODE_LIST: GameModeInfo[] = Object.values(GAME_MODES);

/** Bilinmeyen/eksik modda güvenli varsayılan. */
export function modeInfo(mode: GameMode | string | null | undefined): GameModeInfo {
  return GAME_MODES[(mode as GameMode) ?? 'tower'] ?? GAME_MODES.tower;
}

export function modeRules(mode: GameMode | string | null | undefined): ModeRules {
  return modeInfo(mode).rules;
}

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === 'string' && value in GAME_MODES;
}

/**
 * Ana sayfadaki "Bilimsel dayanak" bölümünün kaynakları.
 * Metinler kısa tutuldu; tam künye kaynakça listesinde.
 */
export interface ResearchCard {
  icon: string;
  title: string;
  body: string;
}

export const RESEARCH_CARDS: ResearchCard[] = [
  {
    icon: '🧠',
    title: 'Geri getirme pratiği',
    body: 'Bilgiyi hatırlamaya çalışmak, tekrar okumaktan daha kalıcı öğrenme üretir. Her modda her soru bir hatırlama denemesidir.',
  },
  {
    icon: '💬',
    title: 'Geri bildirim',
    body: 'Cevaptan sonra gelen kısa açıklama (bilgi kartı) ve ipucu, öğrenciyi düzeltmeye yönlendirir.',
  },
  {
    icon: '🔁',
    title: 'Aralıklı tekrar',
    body: 'Oyun sonunda yanlışlar tekrar turuna alınır; bilgi farklı zamanlarda yeniden hatırlanır.',
  },
  {
    icon: '🗣️',
    title: 'Kendi kendine açıklama',
    body: '“Neden doğru?” sorusunu yanıtlayan bilgi kartı, anlamayı ve kalıcılığı güçlendirir.',
  },
  {
    icon: '📊',
    title: 'Biçimlendirici değerlendirme',
    body: 'Not baskısı olmadan sık yapılan kısa yoklamalar öğretmene sınıfın nerede zorlandığını gösterir.',
  },
  {
    icon: '🎮',
    title: 'Oyunlaştırma',
    body: 'Puan, seri ve sıralama gibi oyun öğeleri motivasyonu artırır; öğrenme kazanımları açıklık ve geri bildirimle büyür.',
  },
];

export interface Reference {
  text: string;
  url: string;
}

export const REFERENCES: Reference[] = [
  {
    text: 'Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. Psychological Science, 17(3), 249–255.',
    url: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
  },
  {
    text: 'Hattie, J., & Timperley, H. (2007). The power of feedback. Review of Educational Research, 77(1), 81–112.',
    url: 'https://doi.org/10.3102/003465430298487',
  },
  {
    text: 'Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks. Psychological Bulletin, 132(3), 354–380.',
    url: 'https://doi.org/10.1037/0033-2909.132.3.354',
  },
  {
    text: 'Black, P., & Wiliam, D. (1998). Assessment and classroom learning. Assessment in Education, 5(1), 7–74.',
    url: 'https://doi.org/10.1080/0969595980050102',
  },
  {
    text: 'Bisra, K., Liu, Q., Nesbit, J. C., Salimi, F., & Winne, P. H. (2018). Inducing self-explanation: A meta-analysis. Educational Psychology Review, 30(3), 703–725.',
    url: 'https://doi.org/10.1007/s10648-018-9434-x',
  },
  {
    text: 'Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students’ learning with effective learning techniques. Psychological Science in the Public Interest, 14(1), 4–58.',
    url: 'https://doi.org/10.1177/1529100612453266',
  },
  {
    text: 'Roediger, H. L., Agarwal, P. K., McDaniel, M. A., & McDermott, K. B. (2011). Test-enhanced learning in the classroom: Long-term improvements from quizzing. Journal of Experimental Psychology: Applied, 17(4), 382–395.',
    url: 'https://doi.org/10.1037/a0026252',
  },
  {
    text: 'Agarwal, P. K., Nunes, L. D., & Blunt, J. R. (2021). Retrieval practice consistently benefits student learning: A systematic review of applied research in schools and classrooms. Educational Psychology Review, 33, 1409–1453.',
    url: 'https://doi.org/10.1007/s10648-021-09595-9',
  },
  {
    text: 'Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. Educational Psychology Review, 32(1), 77–112.',
    url: 'https://doi.org/10.1007/s10648-019-09498-w',
  },
];

/** Oyun sonu öğrenci rozetleri — gelişim karnesinde gösterilir. */
export interface PlayerBadge {
  icon: string;
  label: string;
  detail: string;
}

export function badgesFor(input: {
  answered: number;
  correct: number;
  bestStreak: number;
  hintCount: number;
  rank: number;
}): PlayerBadge[] {
  const badges: PlayerBadge[] = [];
  const { answered, correct, bestStreak, hintCount, rank } = input;

  if (answered > 0 && correct === answered) {
    badges.push({ icon: '🎯', label: 'Tam İsabet', detail: 'Cevapladığın tüm sorular doğru.' });
  }
  if (bestStreak >= 5) {
    badges.push({ icon: '🔥', label: 'Seri Ustası', detail: `Üst üste ${bestStreak} doğru cevap.` });
  }
  if (answered >= 3 && correct / Math.max(1, answered) >= 0.8) {
    badges.push({ icon: '🧠', label: 'Konu Ustası', detail: 'Cevaplarının en az %80’i doğru.' });
  }
  if (hintCount === 0 && correct > 0) {
    badges.push({ icon: '💡', label: 'İpucusuz', detail: 'Hiç ipucu almadan doğru bildin.' });
  }
  if (rank === 1) {
    badges.push({ icon: '🏆', label: 'Sınıf Birincisi', detail: 'Bu oyunun en yüksek puanı sende.' });
  }
  return badges;
}
