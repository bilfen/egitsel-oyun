/**
 * Öğretmen paneli için CSV soru içe aktarma.
 *
 * Beklenen başlık satırı (sıra serbest, büyük/küçük harf ve Türkçe karakter
 * farkı gözetilmez): Soru;A;B;C;D;Doğru;Bilgi kartı;İpucu;Süre
 * Ayırıcı ; , veya sekme (tab) olabilir. Excel'in UTF-8 BOM'u temizlenir.
 */

export interface CsvQuestion {
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  timeLimit: number;
  explanation: string;
  hint: string;
}

export interface QuizCsvResult {
  questions: CsvQuestion[];
  errors: string[];
}

type ColumnKey = 'question' | 'a' | 'b' | 'c' | 'd' | 'correct' | 'time' | 'explanation' | 'hint';

const HEADER_ALIASES: Record<ColumnKey, string[]> = {
  question: ['soru', 'soru metni', 'soru metin', 'question', 'question text'],
  a: ['a', 'secenek a', 'a secenegi', 'a sikki', 'option a', 'cevap a'],
  b: ['b', 'secenek b', 'b secenegi', 'b sikki', 'option b', 'cevap b'],
  c: ['c', 'secenek c', 'c secenegi', 'c sikki', 'option c', 'cevap c'],
  d: ['d', 'secenek d', 'd secenegi', 'd sikki', 'option d', 'cevap d'],
  correct: ['dogru', 'dogru cevap', 'dogru cevabi', 'dogru secenek', 'dogru sik', 'correct', 'correct answer', 'answer', 'cevap'],
  time: ['sure', 'sure sn', 'sure saniye', 'sure soru', 'saniye', 'time', 'time limit'],
  explanation: ['bilgi karti', 'aciklama', 'bilgi karti neden dogru', 'neden', 'explanation'],
  hint: ['ipucu', 'hint'],
};

export const CSV_HEADERS = ['Soru', 'A', 'B', 'C', 'D', 'Doğru', 'Bilgi kartı', 'İpucu', 'Süre'];

const CSV_TEMPLATE_ROWS: string[][] = [
  ['Su deniz seviyesinde kaç °C’de kaynar?', '90', '100', '110', '120', 'B', 'Su deniz seviyesinde 100 °C’de kaynar.', 'Kaynama noktası 90 °C’den yüksektir.', '20'],
  ['Türkiye Cumhuriyeti’nin başkenti hangi ildir?', 'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'B', 'Ankara, 13 Ekim 1923’te başkent oldu.', 'İç Anadolu’da yer alır.', '15'],
  ['Bir üçgenin iç açıları toplamı kaç derecedir?', '90', '120', '180', '360', 'C', 'Üçgenin iç açıları toplamı her zaman 180°’dir.', 'Dik açının iki katıdır.', '15'],
  ['Dünya’nın tek doğal uydusu hangisidir?', 'Ay', 'Mars', 'Venüs', 'Güneş', 'A', 'Ay, Dünya’nın tek doğal uydusudur.', 'Geceleri gökyüzünde görürüz.', '15'],
];

/** Arama/başlık karşılaştırması için Türkçe karakterleri sadeleştirir. */
function norm(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** İlk satırda tırnak dışındaki ; , veya sekme sayısına göre ayırıcıyı seçer. */
export function detectDelimiter(text: string): string {
  const firstLine = text.replace(/^\ufeff/, '').split(/\r?\n/)[0] ?? '';
  let quoted = false;
  const counts: Record<string, number> = { ';': 0, ',': 0, '\t': 0 };
  for (const ch of firstLine) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch in counts) counts[ch] += 1;
  }
  const best = Object.entries(counts).sort((x, y) => y[1] - x[1])[0];
  return best[1] > 0 ? best[0] : ',';
}

/** RFC 4180 uyumlu küçük CSV ayrıştırıcı: tırnak, kaçışlı tırnak ve satır içi yeni satır destekler. */
export function parseCsv(text: string, delimiter: string): string[][] {
  const source = text.replace(/^\ufeff/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  const pushRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = '';
  };

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      pushRow();
    } else if (ch === '\r') {
      if (source[i + 1] !== '\n') pushRow();
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) pushRow();
  return rows;
}

function matchHeader(cell: string): ColumnKey | null {
  const key = norm(cell);
  if (!key) return null;
  for (const [column, aliases] of Object.entries(HEADER_ALIASES) as Array<[ColumnKey, string[]]>) {
    if (aliases.includes(key)) return column;
  }
  return null;
}

function clampTime(value: number): number {
  return Math.min(120, Math.max(5, Math.round(value)));
}

/**
 * CSV metnini sorulara çevirir. Geçersiz satırlar atlanır ve `errors`
 * içinde satır numarasıyla bildirilir.
 */
export function parseQuizCsv(text: string): QuizCsvResult {
  const errors: string[] = [];
  const questions: CsvQuestion[] = [];

  const rows = parseCsv(text, detectDelimiter(text)).filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  );
  if (rows.length === 0) return { questions, errors: ['CSV dosyası boş.'] };

  const columns = new Map<ColumnKey, number>();
  rows[0].forEach((cell, index) => {
    const key = matchHeader(cell);
    if (key && !columns.has(key)) columns.set(key, index);
  });

  const required: ColumnKey[] = ['question', 'a', 'b', 'correct'];
  const missing = required.filter((key) => !columns.has(key));
  if (missing.length > 0) {
    const names: Record<ColumnKey, string> = {
      question: 'Soru',
      a: 'A',
      b: 'B',
      c: 'C',
      d: 'D',
      correct: 'Doğru',
      time: 'Süre',
      explanation: 'Bilgi kartı',
      hint: 'İpucu',
    };
    return {
      questions,
      errors: [
        `Başlık satırı eksik: ${missing.map((key) => names[key]).join(', ')} sütunu bulunamadı. İlk satır şöyle olmalı: ${CSV_HEADERS.join(';')}`,
      ],
    };
  }

  const cellAt = (row: string[], key: ColumnKey): string => {
    const index = columns.get(key);
    return index === undefined ? '' : (row[index] ?? '').trim();
  };

  if (rows.length === 1) return { questions, errors: ['Başlık satırından sonra soru satırı yok.'] };

  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index];
    const line = index + 1;
    const questionText = cellAt(row, 'question');
    if (!questionText) {
      errors.push(`${line}. satır: soru metni boş.`);
      continue;
    }

    const rawOptions = (['a', 'b', 'c', 'd'] as const).map((key) => ({ key, text: cellAt(row, key) }));
    const kept = rawOptions
      .map((option, optionIndex) => ({ ...option, index: optionIndex }))
      .filter((option) => option.text.length > 0);
    if (kept.length < 2) {
      errors.push(`${line}. satır: en az iki seçenek gerekli.`);
      continue;
    }

    const correctRaw = cellAt(row, 'correct');
    const correctNorm = norm(correctRaw);
    let correctIndex = -1;

    if (correctNorm === 'a' || correctNorm === 'b' || correctNorm === 'c' || correctNorm === 'd') {
      correctIndex = ['a', 'b', 'c', 'd'].indexOf(correctNorm);
    } else if (['1', '2', '3', '4'].includes(correctNorm)) {
      correctIndex = Number(correctNorm) - 1;
    } else if (correctNorm) {
      correctIndex = rawOptions.findIndex((option) => norm(option.text) === correctNorm);
    }

    const keptCorrect = kept.findIndex((option) => option.index === correctIndex);
    if (keptCorrect < 0) {
      errors.push(`${line}. satır: doğru cevap A, B, C, D veya dolu bir seçeneğin metni olmalı.`);
      continue;
    }

    const timeValue = Number(cellAt(row, 'time').replace(',', '.'));
    questions.push({
      questionText: questionText.slice(0, 400),
      options: kept.map((option) => option.text.slice(0, 200)),
      correctOptionIndex: keptCorrect,
      timeLimit: clampTime(Number.isFinite(timeValue) && timeValue > 0 ? timeValue : 20),
      explanation: cellAt(row, 'explanation').slice(0, 400),
      hint: cellAt(row, 'hint').slice(0, 200),
    });
  }

  return { questions, errors };
}

function csvCell(value: string): string {
  return /[;"\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Öğretmenin indirip doldurabileceği örnek CSV (Excel için BOM'lu, ; ayırıcılı). */
export function buildCsvTemplate(): string {
  const lines = [CSV_HEADERS, ...CSV_TEMPLATE_ROWS].map((row) => row.map(csvCell).join(';'));
  return `\ufeff${lines.join('\r\n')}\r\n`;
}
