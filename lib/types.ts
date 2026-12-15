import { GAME_MODE_LIST, type GameMode } from '@/lib/modes';

export type { GameMode };

export type Difficulty = 'easy' | 'medium' | 'hard';
export type SessionStatus = 'waiting' | 'active' | 'finished';

export interface Question {
  id: string;
  quizId: string;
  questionText: string;
  imageUrl: string | null;
  options: string[];
  correctOptionIndex: number;
  timeLimit: number;
  /** Cevaptan sonra gösterilen "neden doğru?" bilgi kartı metni. */
  explanation?: string | null;
  /** Cevap vermeden önce istenebilen kısa ipucu. */
  hint?: string | null;
}

export interface Quiz {
  id: string;
  teacherId: string;
  title: string;
  subject: string;
  difficulty: Difficulty;
  gameMode: GameMode;
  createdAt: string;
}

export interface GameSession {
  id: string;
  quizId: string;
  pinCode: string;
  gameMode: GameMode;
  status: SessionStatus;
  currentQuestionIndex: number;
  questionStartedAt: string | null;
  hostToken: string;
  createdAt: string;
}

export interface Player {
  id: string;
  sessionId: string;
  nickname: string;
  selectedSkin: string;
  score: number;
  correctCount: number;
  streak: number;
  bestStreak: number;
  position3d: { progress: number; step: number; energy?: number; energyAt?: number };
  answers: Record<string, number>;
  /** İpucu istenen sorular: {"0": true} — puan ve basamak hesabında kullanılır. */
  hints?: Record<string, boolean>;
  joinedAt: string;
}

/** Puanlamada kullanılan ham veri — şans faktörü içermez. */
export interface AnswerResult {
  correct: boolean;
  correctOptionIndex: number;
  correctOption: string;
  /** Doğru cevabın kısa açıklaması (yoksa null). */
  explanation: string | null;
  /** İpucu kullanıldı mı? Puan kesintisi bu bilgiye göre uygulanır. */
  usedHint: boolean;
  gained: number;
  score: number;
  streak: number;
  speedMs: number;
}

export interface PublicPlayer {
  id: string;
  nickname: string;
  selectedSkin: string;
  score: number;
  streak: number;
  /** En uzun doğru cevap serisi. */
  bestStreak: number;
  correctCount: number;
  /** Kaç soruda ipucu istedi. */
  hintCount: number;
  progress: number;
  /** Parkurdaki ilerleme adımı (0..summitSteps). */
  step: number;
  /** Zirve/hedef tamamlandı mı? */
  summit: boolean;
}

export interface GameState {
  session: {
    /** Oturum kimliği — Realtime aboneliğini filtrelemek için kullanılır. */
    id: string;
    pinCode: string;
    title: string;
    subject: string;
    gameMode: GameMode;
    status: SessionStatus;
    currentQuestionIndex: number;
    totalQuestions: number;
    questionStartedAt: string | null;
    question: {
      index: number;
      text: string;
      imageUrl: string | null;
      options: string[];
      timeLimit: number;
    } | null;
  };
  players: PublicPlayer[];
  me: PublicPlayer | null;
  /** Öğretmen ekranı için cevap anahtarı ve bilgi kartı. */
  reveal: {
    correctOptionIndex: number;
    correctOption: string;
    explanation: string | null;
    answeredCount: number;
    correctCount: number;
  } | null;
  /** Oyuncunun cevap verdiği soruda gördüğü bilgi kartı (sayfa yenilenince de kalır). */
  answerReveal: {
    correctOptionIndex: number;
    correctOption: string;
    explanation: string | null;
    myAnswerIndex: number;
  } | null;
  /** Oyun bittiğinde kazanan oyuncu. */
  winner: PublicPlayer | null;
  /** Oyunun kuralları — arayüz aynı sabitleri gösterir. */
  play: { questionSeconds: number; summitSteps: number; maxEnergy: number };
  /** Öğrenme katmanı: ipucu bedeli ve oyun sonu karnesi. */
  learning: LearningState;
}

export interface LearningQuestionReport {
  index: number;
  text: string;
  correctOptionIndex: number;
  correctOption: string;
  explanation: string | null;
  answeredCount: number;
  correctCount: number;
  myAnswerIndex: number | null;
  myCorrect: boolean | null;
}

export interface LearningState {
  hintPenalty: number;
  /** Yalnızca oyun bittiğinde dolar. */
  report: LearningQuestionReport[];
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
};

export const GAME_MODE_LABELS = Object.fromEntries(
  GAME_MODE_LIST.map((mode) => [mode.key, `${mode.icon} ${mode.label}`]),
) as Record<GameMode, string>;
