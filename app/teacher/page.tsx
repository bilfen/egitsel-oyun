'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DIFFICULTY_LABELS } from '@/lib/types';
import { GAME_MODE_LIST, modeInfo } from '@/lib/modes';
import type { Difficulty, GameMode } from '@/lib/types';
import { buildCsvTemplate, parseQuizCsv } from '@/lib/csv';
import { BrandMark } from '@/components/ui/BrandMark';

interface Draft {
  id: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  timeLimit: number;
  imageUrl: string | null;
  /** Cevaptan sonra gösterilen bilgi kartı: doğru cevabın nedeni. */
  explanation: string;
  /** Cevap vermeden önce istenebilecek kısa ipucu. */
  hint: string;
}

interface CatalogEntry {
  id: string;
  title: string;
  subject: string;
  difficulty: Difficulty;
  questionCount: number;
}

const LETTERS = ['A', 'B', 'C', 'D'];
/** Kahoot tarzı dört cevap rengi: kırmızı, mavi, altın, yeşil. */
const OPTION_TONES = ['bg-answer-a', 'bg-answer-b', 'bg-answer-c', 'bg-answer-d'];
const MAX_QUESTIONS = 60;
const TEACHER_EMAIL = 'ogretmen@tubitak.local';

/** Arama için Türkçe karakterleri sadeleştirir ("gunes" → "güneş"). */
function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

function emptyQuestion(): Draft {
  return {
    id: crypto.randomUUID(),
    questionText: '',
    options: ['', '', '', ''],
    correctOptionIndex: 0,
    timeLimit: 20,
    imageUrl: null,
    explanation: '',
    hint: '',
  };
}

function isBlankQuestion(question: Draft): boolean {
  return !question.questionText.trim() && question.options.every((option) => !option.trim());
}

/** CSV dosyasını okur: UTF-8 bozulursa Excel'in eski kodlaması windows-1254'e düşer. */
async function readCsvFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1254').decode(buffer);
  }
}

export default function TeacherPage() {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [gameMode, setGameMode] = useState<GameMode>('tower');

  const [questions, setQuestions] = useState<Draft[]>([emptyQuestion()]);
  const [saving, setSaving] = useState(false);
  const [imageUploadingId, setImageUploadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogSubject, setCatalogSubject] = useState('all');
  const [catalogBusyId, setCatalogBusyId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);

  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((data) => setCatalog(Array.isArray(data.quizzes) ? (data.quizzes as CatalogEntry[]) : []))
      .catch(() => setCatalog([]));
  }, []);

  const totalTime = useMemo(
    () => questions.reduce((sum, q) => sum + q.timeLimit, 0),
    [questions],
  );

  const updateQuestion = useCallback((id: string, patch: Partial<Draft>) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }, []);

  const updateOption = useCallback((id: string, index: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id ? { ...q, options: q.options.map((o, i) => (i === index ? value : o)) } : q,
      ),
    );
  }, []);

  function handleAddQuestion() {
    if (questions.length >= MAX_QUESTIONS) {
      setMessage({ type: 'error', text: `En fazla ${MAX_QUESTIONS} soru eklenebilir.` });
      return;
    }
    setQuestions((prev) => [...prev, emptyQuestion()]);
    setMessage(null);
  }

  async function handleCsvFile(file: File) {
    setMessage(null);
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'CSV dosyası en fazla 2 MB olabilir.' });
      return;
    }
    try {
      const text = await readCsvFile(file);
      const { questions: imported, errors } = parseQuizCsv(text);
      if (imported.length === 0) {
        setMessage({
          type: 'error',
          text: errors.length > 0 ? `CSV okunamadı: ${errors.slice(0, 4).join(' ')}` : 'CSV içinde soru bulunamadı.',
        });
        return;
      }

      const drafts: Draft[] = imported.map((q) => ({
        ...q,
        id: crypto.randomUUID(),
        imageUrl: null,
      }));
      const baseCount = questions.length === 1 && isBlankQuestion(questions[0]) ? 0 : questions.length;
      const accepted = drafts.slice(0, Math.max(0, MAX_QUESTIONS - baseCount));

      setQuestions((prev) => {
        const base = prev.length === 1 && isBlankQuestion(prev[0]) ? [] : prev;
        return [...base, ...accepted];
      });

      const notes = [`${accepted.length} soru CSV’den yüklendi.`];
      if (drafts.length > accepted.length) {
        notes.push(`En fazla ${MAX_QUESTIONS} soru tutuldu; fazlası eklenmedi.`);
      }
      if (errors.length > 0) {
        notes.push(`${errors.length} satır atlandı: ${errors.slice(0, 3).join(' ')}`);
      }
      setMessage({ type: errors.length > 0 ? 'error' : 'info', text: notes.join(' ') });
    } catch {
      setMessage({ type: 'error', text: 'CSV dosyası okunamadı.' });
    }
  }

  function handleDownloadTemplate() {
    const blob = new Blob([buildCsvTemplate()], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tubitak-soru-sablonu.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleManualImage(question: Draft, file: File) {
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Görsel en fazla 5 MB olabilir.' });
      return;
    }
    setImageUploadingId(question.id);
    setMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/uploads', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.url) throw new Error(payload?.error ?? 'Görsel yüklenemedi.');
      updateQuestion(question.id, { imageUrl: payload.url });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Görsel yüklenemedi.',
      });
    } finally {
      setImageUploadingId(null);
    }
  }

  async function startGame(input: {
    title: string;
    subject: string;
    difficulty: Difficulty;
    questions: Draft[];
  }) {
    if (!input.title.trim()) {
      setMessage({ type: 'error', text: 'Yarışma başlığı gerekli.' });
      return;
    }
    const invalid = input.questions.findIndex(
      (q) => !q.questionText.trim() || q.options.filter((o) => o.trim()).length < 2,
    );
    if (invalid !== -1) {
      setMessage({ type: 'error', text: `${invalid + 1}. soru eksik. Soru metni ve en az iki seçenek girin.` });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherEmail: TEACHER_EMAIL,
          title: input.title,
          subject: input.subject || 'Genel',
          difficulty: input.difficulty,
          gameMode,
          questions: input.questions.map((q) => {
            // Boş seçenekler atılırken doğru cevabın indeksi kaymamalı.
            const kept = q.options
              .map((text, index) => ({ text: text.trim(), index }))
              .filter((option) => option.text.length > 0);
            const correct = kept.findIndex((option) => option.index === q.correctOptionIndex);
            return {
              questionText: q.questionText,
              imageUrl: q.imageUrl,
              options: kept.map((option) => option.text),
              correctOptionIndex: correct < 0 ? 0 : correct,
              timeLimit: q.timeLimit,
              explanation: q.explanation.trim(),
              hint: q.hint.trim(),
            };
          }),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error ?? 'Yarışma kaydedilemedi.');
      router.push(`/host/${payload.pinCode}?host=${payload.hostToken}`);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Yarışma kaydedilemedi.',
      });
      setSaving(false);
    }
  }

  function handleSaveAndStart() {
    return startGame({ title, subject, difficulty, questions });
  }

  async function handleCatalog(entry: CatalogEntry, start: boolean) {
    setCatalogBusyId(entry.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/catalog?id=${encodeURIComponent(entry.id)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error ?? 'Oyun yüklenemedi.');

      const drafts: Draft[] = (payload.questions as Array<{
        questionText: string;
        options: string[];
        correctOptionIndex: number;
        timeLimit: number;
        imageUrl?: string | null;
        explanation?: string | null;
        hint?: string | null;
      }>).map((q) => ({
        id: crypto.randomUUID(),
        questionText: q.questionText,
        options: [...q.options, '', '', '', ''].slice(0, 4),
        correctOptionIndex: q.correctOptionIndex,
        timeLimit: q.timeLimit,
        imageUrl: q.imageUrl ?? null,
        explanation: q.explanation ?? '',
        hint: q.hint ?? '',
      }));

      setQuestions(drafts);
      setTitle(payload.title);
      setSubject(payload.subject);
      setDifficulty(payload.difficulty as Difficulty);
      setMessage({
        type: 'info',
        text: `“${payload.title}” yüklendi (${drafts.length} soru). Mod: ${modeInfo(gameMode).label}.`,
      });

      if (start) {
        await startGame({
          title: String(payload.title),
          subject: String(payload.subject),
          difficulty: payload.difficulty as Difficulty,
          questions: drafts,
        });
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Oyun yüklenemedi.',
      });
    } finally {
      setCatalogBusyId(null);
    }
  }

  const catalogSubjects = useMemo(
    () => Array.from(new Set(catalog.map((entry) => entry.subject))).sort((a, b) => a.localeCompare(b, 'tr')),
    [catalog],
  );

  const filteredCatalog = useMemo(() => {
    const needle = normalizeSearch(catalogQuery.trim());
    return catalog.filter((entry) => {
      if (catalogSubject !== 'all' && entry.subject !== catalogSubject) return false;
      if (!needle) return true;
      return normalizeSearch(`${entry.title} ${entry.subject}`).includes(needle);
    });
  }, [catalog, catalogQuery, catalogSubject]);

  const activeMode = modeInfo(gameMode);

  return (
    <div className="min-h-dvh">
      <header className="glass-nav">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <BrandMark subtitle="Öğretmen paneli" />
          <nav className="flex items-center gap-1">
            <Link href="/oyunlar" className="nav-link hidden sm:inline-flex">
              Oyunlar
            </Link>
            <Link href="/hesap" className="nav-link hidden sm:inline-flex">
              Hesabım
            </Link>
            <Link href="/play" className="btn-primary px-3 py-2 text-xs">
              Öğrenci girişi
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow">Yerli ve millî eğitsel oyun stüdyosu</span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Yarışma Oluştur
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">
              Sorularını CSV dosyasıyla tek seferde yükle veya elle yaz. Oyun modunu seç, 6 haneli
              PIN ile sınıfına aç.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary px-6 py-3 text-base"
            onClick={handleSaveAndStart}
            disabled={saving}
          >
            {saving ? 'Kaydediliyor…' : '🚀 Oyunu Başlat'}
          </button>
        </div>

        {message && (
          <div
            className={`mt-5 rounded-2xl border-2 p-3 text-sm font-medium ${
              message.type === 'error'
                ? 'border-neon-pink/60 bg-neon-pink/15 text-white'
                : 'border-neon-cyan/60 bg-neon-cyan/15 text-white'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* 1 · Yarışma bilgileri */}
        <section className="card mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title">1 · Yarışma bilgileri</h2>
            <span className="badge">
              {activeMode.icon} Oyun modu: {activeMode.label}
            </span>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1.1fr)]">
            <div>
              <label className="label" htmlFor="quiz-title">
                Yarışma başlığı
              </label>
              <input
                id="quiz-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Güneş Sistemi Bilgi Yarışması"
              />
            </div>
            <div>
              <label className="label" htmlFor="quiz-subject">
                Ders / konu
              </label>
              <input
                id="quiz-subject"
                className="input"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Fen Bilimleri"
              />
            </div>
            <div>
              <label className="label" htmlFor="quiz-difficulty">
                Zorluk
              </label>
              <select
                id="quiz-difficulty"
                className="input"
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value as Difficulty)}
              >
                {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="quiz-mode">
                Oyun modu
              </label>
              <select
                id="quiz-mode"
                className="input"
                value={gameMode}
                onChange={(event) => setGameMode(event.target.value as GameMode)}
              >
                {GAME_MODE_LIST.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.icon} {entry.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-neon-cyan/25 bg-[linear-gradient(160deg,rgba(55,213,255,0.1),rgba(55,213,255,0.02))] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg" aria-hidden>
                {activeMode.icon}
              </span>
              <p className="text-sm font-extrabold text-white">{activeMode.label}</p>
              <span className="badge">{activeMode.principle}</span>
              <span className="text-[11px] font-semibold text-white/45">
                {activeMode.rules.questionSeconds} sn · {activeMode.rules.unit} ·{' '}
                {activeMode.rules.hintEnabled
                  ? `ipucu −${activeMode.rules.hintPenalty} puan`
                  : 'ipucu kapalı'}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-white/70">{activeMode.rules.rule}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">
              🧠 {activeMode.evidence}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">{activeMode.rules.learn}</p>
          </div>
        </section>

        {/* 2 · Sorular */}
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">
                2 · Sorular{' '}
                <span className="font-semibold text-white/60">
                  ({questions.length}/{MAX_QUESTIONS})
                </span>
              </h2>
              <p className="mt-1 text-xs text-white/65">
                Toplam süre: {totalTime >= 60 ? `${Math.floor(totalTime / 60)} dk ${totalTime % 60} sn` : `${totalTime} sn`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleCsvFile(file);
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn-secondary px-4 py-2 text-xs"
                onClick={() => csvInputRef.current?.click()}
              >
                📥 CSV İçe Aktar
              </button>
              <button
                type="button"
                className="btn-secondary px-4 py-2 text-xs"
                onClick={handleDownloadTemplate}
              >
                📄 Şablon İndir
              </button>
              <button
                type="button"
                className="btn-primary px-4 py-2 text-xs"
                onClick={handleAddQuestion}
                disabled={questions.length >= MAX_QUESTIONS}
              >
                + Soru Ekle
              </button>
            </div>
          </div>

          <details className="mt-4 rounded-2xl border border-white/15 bg-white/[0.06] p-4 text-xs text-white/75">
            <summary className="cursor-pointer select-none font-bold text-white">
              CSV nasıl olmalı? Sütunlar ve örnek
            </summary>
            <p className="mt-3 leading-relaxed">
              İlk satır başlık olmalı; sütun sırası serbest. Ayırıcı <code>;</code>, <code>,</code>{' '}
              veya sekme olabilir. <strong>Doğru</strong> sütununa A/B/C/D (ya da 1-4 veya seçeneğin
              tam metni) yazılır. <strong>Süre</strong> 5–120 sn arasıdır, boşsa 20 sn sayılır. Tek
              seferde en fazla {MAX_QUESTIONS} soru eklenir.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-space-900/70 p-3 text-[11px] leading-relaxed text-white/85">
{`Soru;A;B;C;D;Doğru;Bilgi kartı;İpucu;Süre
"Su kaç °C'de kaynar?";90;100;110;120;B;"Deniz seviyesinde 100 °C";"90'dan yüksek";20`}
            </pre>
          </details>

          <div className="mt-4 space-y-4">
            {questions.map((question, index) => (
              <article key={question.id} className="card">
                <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neon-amber text-sm font-black text-[#3d0712] shadow-[0_3px_0_rgba(0,0,0,0.25)]">
                    {index + 1}
                  </span>
                  <textarea
                    className="input min-h-[64px] flex-1 text-base font-semibold"
                    value={question.questionText}
                    onChange={(event) =>
                      updateQuestion(question.id, { questionText: event.target.value })
                    }
                    placeholder="Soru metni"
                    aria-label={`${index + 1}. soru metni`}
                  />
                  <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
                      Süre
                      <input
                        type="number"
                        min={5}
                        max={120}
                        className="input h-9 w-[72px] px-2 py-1 text-center text-xs"
                        value={question.timeLimit}
                        onChange={(event) =>
                          updateQuestion(question.id, {
                            timeLimit: Math.min(120, Math.max(5, Number(event.target.value) || 5)),
                          })
                        }
                      />
                      sn
                    </label>
                    <button
                      type="button"
                      className="text-xs font-bold text-white/60 transition hover:text-neon-pink"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.length === 1 ? prev : prev.filter((q) => q.id !== question.id),
                        )
                      }
                    >
                      Sil
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {question.options.map((option, optionIndex) => {
                    const isCorrect = question.correctOptionIndex === optionIndex;
                    const tone = OPTION_TONES[optionIndex] ?? OPTION_TONES[0];
                    return (
                      <div
                        key={optionIndex}
                        className={`rounded-2xl border-2 p-3 transition ${tone} ${
                          isCorrect
                            ? 'border-white shadow-[0_5px_0_rgba(0,0,0,0.28)] ring-2 ring-white/40'
                            : 'border-white/15 shadow-[0_5px_0_rgba(0,0,0,0.18)] hover:border-white/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/25 text-xs font-black text-white">
                            {LETTERS[optionIndex]}
                          </span>
                          <button
                            type="button"
                            aria-pressed={isCorrect}
                            onClick={() =>
                              updateQuestion(question.id, { correctOptionIndex: optionIndex })
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                              isCorrect
                                ? 'bg-white text-[#3d0712]'
                                : 'bg-black/25 text-white/90 hover:bg-black/40'
                            }`}
                          >
                            {isCorrect ? '✓ Doğru cevap' : 'Doğru işaretle'}
                          </button>
                        </div>
                        <input
                          className="mt-2 w-full bg-transparent text-sm font-semibold text-white outline-none placeholder:text-white/65"
                          value={option}
                          onChange={(event) => updateOption(question.id, optionIndex, event.target.value)}
                          placeholder={`${LETTERS[optionIndex]} seçeneği`}
                          aria-label={`${index + 1}. soru ${LETTERS[optionIndex]} seçeneği`}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Öğrenme katmanı: bilgi kartı ve ipucu metinleri */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Bilgi kartı · neden doğru?</label>
                    <textarea
                      className="input min-h-[58px] text-xs"
                      value={question.explanation}
                      onChange={(event) =>
                        updateQuestion(question.id, { explanation: event.target.value })
                      }
                      placeholder="Örn: Su deniz seviyesinde 100 °C’de kaynar."
                    />
                  </div>
                  <div>
                    <label className="label">İpucu (isteğe bağlı)</label>
                    <textarea
                      className="input min-h-[58px] text-xs"
                      value={question.hint}
                      onChange={(event) => updateQuestion(question.id, { hint: event.target.value })}
                      placeholder="Örn: Kaynama sıcaklığı 90 °C’den yüksektir."
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
                  <label className="btn-secondary cursor-pointer px-3 py-1.5 text-xs">
                    {imageUploadingId === question.id ? 'Görsel yükleniyor…' : '🖼️ Görsel ekle'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      disabled={imageUploadingId === question.id}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleManualImage(question, file);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  {question.imageUrl && (
                    <>
                      <button
                        type="button"
                        className="text-xs font-bold text-white/60 transition hover:text-neon-pink"
                        onClick={() => updateQuestion(question.id, { imageUrl: null })}
                      >
                        Görseli kaldır
                      </button>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={question.imageUrl}
                        alt={`Soru ${index + 1} görseli`}
                        className="max-h-32 rounded-xl border-2 border-white/20 object-cover"
                      />
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>

          <button
            type="button"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/35 bg-white/[0.05] px-4 py-4 text-sm font-bold text-white/85 transition hover:border-neon-amber hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            onClick={handleAddQuestion}
            disabled={questions.length >= MAX_QUESTIONS}
          >
            + Yeni soru ekle
          </button>
        </section>

        {/* Hazır oyun kütüphanesi (isteğe bağlı, kapalı başlar) */}
        <section className="card mt-6">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 text-left"
            onClick={() => setShowLibrary((value) => !value)}
            aria-expanded={showLibrary}
          >
            <span>
              <span className="section-title">📚 Hazır oyun kütüphanesi · {catalog.length}</span>
              <span className="mt-1 block text-xs text-white/65">
                Hazır bir yarışmayı yükle. Seçili oyun modu: {activeMode.icon} {activeMode.label}
              </span>
            </span>
            <span className="badge shrink-0">{showLibrary ? 'Kapat ▴' : 'Aç ▾'}</span>
          </button>

          {showLibrary && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="input h-9 max-w-[180px] py-1 text-xs"
                  value={catalogSubject}
                  onChange={(event) => setCatalogSubject(event.target.value)}
                  aria-label="Ders filtresi"
                >
                  <option value="all">Tüm dersler</option>
                  {catalogSubjects.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <input
                  className="input h-9 max-w-[220px] py-1 text-xs"
                  value={catalogQuery}
                  onChange={(event) => setCatalogQuery(event.target.value)}
                  placeholder="Oyun ara: güneş, çarpım…"
                  aria-label="Kütüphanede ara"
                />
                <span className="text-[11px] text-white/60">{filteredCatalog.length} oyun</span>
              </div>
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                {filteredCatalog.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-2 rounded-xl border border-white/12 bg-space-900/40 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white/90">{entry.title}</p>
                      <p className="text-[11px] text-white/55">
                        {entry.subject} · {entry.questionCount} soru · {DIFFICULTY_LABELS[entry.difficulty]}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary px-3 py-1 text-xs"
                      onClick={() => handleCatalog(entry, false)}
                      disabled={catalogBusyId === entry.id}
                    >
                      Yükle
                    </button>
                    <button
                      type="button"
                      className="btn-primary px-3 py-1 text-xs"
                      onClick={() => handleCatalog(entry, true)}
                      disabled={catalogBusyId === entry.id}
                    >
                      {catalogBusyId === entry.id ? '…' : 'Başlat'}
                    </button>
                  </div>
                ))}
                {filteredCatalog.length === 0 && (
                  <p className="py-3 text-center text-xs text-white/45">Eşleşen oyun yok.</p>
                )}
              </div>
            </div>
          )}
        </section>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            className="btn-primary w-full px-6 py-3.5 text-base sm:w-auto"
            onClick={handleSaveAndStart}
            disabled={saving}
          >
            {saving ? 'Kaydediliyor…' : '🚀 Kaydet ve Oyunu Başlat'}
          </button>
        </div>
      </main>
    </div>
  );
}
