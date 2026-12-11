import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Gift,
  Heart,
  Lightbulb,
  Share2,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ActiveSessionConfig,
  AppLanguage,
  AvatarRecipe,
  COGNITIVE_AREAS,
  CompetitionParticipant,
  QuestionItem,
  ResourceTimerState,
} from '../types/knowiq';
import { getCopyDeck } from '../data/i18n';
import { QuoMascot, QuoSpeechBubble } from '../components/QuoMascot';
import { QuestionAnswerState, QuestionInteractiveArea } from '../components/QuestionVisuals';
import { ShareStoryModal } from '../components/ShareStoryModal';
import { FireworksCanvas } from '../components/FireworksCanvas';
import { starsForPerformance } from '../engine/eloEngine';

export interface QuestionAttemptOutcome {
  item: QuestionItem;
  correct: boolean;
  timeTakenMs: number;
  hintsUsed: number;
  userAnswerText: string;
  correctAnswerText: string;
}

export interface SessionCompletionPayload {
  config: ActiveSessionConfig;
  outcomes: QuestionAttemptOutcome[];
  correctCount: number;
  starsEarned: number;
  xpEarned: number;
  sparksEarned: number;
  specialRewardLabel?: string;
  unlockedDoubleXp?: boolean;
  elapsedMs: number;
  bestCombo: number;
  wonCompetition?: boolean;
}

const EMPTY_ANSWER: QuestionAnswerState = {
  selectedMcqIndex: null,
  selectedGridIndices: [],
  selectedOrderList: [],
  selectedPairs: {},
};

const APP_TIPS_BY_AREA: Record<string, string> = {
  verbal: 'Tip: Check relationships and word roots before picking option A–E.',
  fluid: 'Tip: Scan rows left-to-right, then columns top-to-bottom.',
  working_memory: 'Tip: Group sequence items into pairs before reversing.',
  processing_speed: 'Tip: Scan row-by-row carefully for accuracy + Speed Bonus XP!',
  visual_spatial: 'Tip: Track one corner landmark when rotating shapes.',
  quantitative: 'Tip: Check differences and break multi-step arithmetic into clean chunks.',
  crystallized: 'Tip: Eliminate impossible options first—use Hints wisely (3 per 6h).',
  short_term: 'Tip: Picture highlighted tiles as a shape or letter during the flash.',
  long_term: 'Tip: Lock strong matches first so remaining pairs fall into place.',
  logic: 'Tip: Test your rule against every clue, not just the first two.',
  creativity: 'Tip: Step past the obvious assumption and test literal or lateral twists.',
  family_relations: 'Tip: Trace one generation up/down at a time to verify kinship links.',
  social_iq: 'Tip: Choose empathy, clarity, and shared goals over rushed reactions.',
};

export function formatCountdown(targetMs: number | null, nowMs: number): string {
  if (!targetMs || targetMs <= nowMs) return 'Ready';
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function formatDurationShort(ms: number): string {
  const sec = Math.max(1, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export const SessionScreen: React.FC<{
  config: ActiveSessionConfig;
  language: AppLanguage;
  nickname: string;
  avatarRecipe: AvatarRecipe;
  streakDays: number;
  inviteCode: string;
  iqIndex?: number;
  knowledgeLevel?: number;
  tasksCompleted?: number;
  calibrationLabel?: string;
  topSkill?: string;
  percentileLabel?: string;
  resources: ResourceTimerState;
  unlimitedHintsActive: boolean;
  unlimitedHeartsActive: boolean;
  doubleXpActive: boolean;
  onConsumeHint: () => boolean;
  onConsumeHeart: () => void;
  onFinish: (payload: SessionCompletionPayload) => void;
  onExit: () => void;
}> = ({
  config,
  language,
  nickname,
  avatarRecipe,
  streakDays,
  inviteCode,
  iqIndex,
  knowledgeLevel,
  tasksCompleted,
  calibrationLabel,
  topSkill,
  percentileLabel,
  resources,
  unlimitedHintsActive,
  unlimitedHeartsActive,
  doubleXpActive,
  onConsumeHint,
  onConsumeHeart,
  onFinish,
  onExit,
}) => {
  const copy = getCopyDeck(language);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<QuestionAnswerState>(EMPTY_ANSWER);
  const [hintsShown, setHintsShown] = useState(0);
  const [totalHints, setTotalHints] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [memoryFlashVisible, setMemoryFlashVisible] = useState(true);
  const [hintEmptyNotice, setHintEmptyNotice] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [showShareModal, setShowShareModal] = useState(false);

  const [feedback, setFeedback] = useState<{
    correct: boolean;
    title: string;
    correctAnswerText: string;
    steps: string[];
  } | null>(null);

  const [outcomes, setOutcomes] = useState<QuestionAttemptOutcome[]>([]);
  const [summary, setSummary] = useState<SessionCompletionPayload | null>(null);
  const [competitors, setCompetitors] = useState<CompetitionParticipant[]>(
    () => config.competitionRoom?.participants ?? []
  );

  const sessionStartRef = useRef(Date.now());
  const qStartRef = useRef(Date.now());
  const question = config.questions[index];
  const isCompetition = config.mode === 'COMPETITION';
  const isSpecialTask =
    config.taskType === 'MYSTERY' || config.taskType === 'BOSS' || config.taskType === 'GUARDIAN';

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setAnswer(EMPTY_ANSWER);
    setHintsShown(0);
    setHintEmptyNotice(false);
    setFeedback(null);
    qStartRef.current = Date.now();
    if (question?.type === 'MEMORY_GRID' && question.visualPayload?.kind === 'MemoryGrid') {
      setMemoryFlashVisible(true);
      const t = setTimeout(() => setMemoryFlashVisible(false), question.visualPayload.flashMillis);
      return () => clearTimeout(t);
    } else {
      setMemoryFlashVisible(false);
    }
  }, [index, question]);

  const outOfHearts = !isCompetition && !unlimitedHeartsActive && resources.heartsRemaining <= 0;

  const canCheck = (() => {
    if (!question || feedback || outOfHearts) return false;
    if (question.type === 'MEMORY_GRID' || question.type === 'SYMBOL_SEARCH') {
      return !memoryFlashVisible && answer.selectedGridIndices.length > 0;
    }
    if (question.type === 'ORDER_SEQUENCE' && question.visualPayload?.kind === 'Sequence') {
      return answer.selectedOrderList.length === question.visualPayload.expectedOrder.length;
    }
    if (question.type === 'PAIRS_MATCH' && question.visualPayload?.kind === 'Pairs') {
      return Object.keys(answer.selectedPairs).length === question.visualPayload.leftItems.length;
    }
    return answer.selectedMcqIndex !== null;
  })();

  const handleUseHint = () => {
    if (!question || hintsShown >= question.hints.length) return;
    const ok = onConsumeHint();
    if (!ok) {
      setHintEmptyNotice(true);
      return;
    }
    setHintEmptyNotice(false);
    setHintsShown((h) => h + 1);
    setTotalHints((t) => t + 1);
  };

  const handleCheck = () => {
    if (!question) return;
    const elapsed = Date.now() - qStartRef.current;
    let correct = false;
    let userAnswerText = '';
    let correctAnswerText = '';

    const payload = question.visualPayload;
    if (question.type === 'MEMORY_GRID' && payload?.kind === 'MemoryGrid') {
      const sortedUser = [...answer.selectedGridIndices].sort((a, b) => a - b).join(',');
      const sortedExpected = [...payload.highlightedCells].sort((a, b) => a - b).join(',');
      correct = sortedUser === sortedExpected;
      userAnswerText = sortedUser || 'none';
      correctAnswerText = payload.highlightedCells.map((i) => `#${i + 1}`).join(', ');
    } else if (question.type === 'SYMBOL_SEARCH' && payload?.kind === 'SymbolSearch') {
      const sortedUser = [...answer.selectedGridIndices].sort((a, b) => a - b).join(',');
      const sortedExpected = [...payload.targetIndices].sort((a, b) => a - b).join(',');
      correct = sortedUser === sortedExpected;
      userAnswerText = sortedUser || 'none';
      correctAnswerText = `${payload.targetIndices.length} × ${payload.targetSymbol}`;
    } else if (question.type === 'ORDER_SEQUENCE' && payload?.kind === 'Sequence') {
      correct = answer.selectedOrderList.join(',') === payload.expectedOrder.join(',');
      userAnswerText = answer.selectedOrderList.join(' → ');
      correctAnswerText = payload.expectedOrder.join(' → ');
    } else if (question.type === 'PAIRS_MATCH' && payload?.kind === 'Pairs') {
      correct = Object.entries(payload.correctPairs).every(
        ([k, v]) => answer.selectedPairs[Number(k)] === v
      );
      userAnswerText = Object.entries(answer.selectedPairs)
        .map(([k, v]) => `${payload.leftItems[Number(k)]}→${payload.rightItems[v]}`)
        .join(', ');
      correctAnswerText = Object.entries(payload.correctPairs)
        .map(([k, v]) => `${payload.leftItems[Number(k)]}→${payload.rightItems[v]}`)
        .join(', ');
    } else {
      correct = answer.selectedMcqIndex === question.correctIndex;
      userAnswerText =
        answer.selectedMcqIndex !== null ? question.options[answer.selectedMcqIndex] ?? '' : '';
      correctAnswerText = question.options[question.correctIndex] ?? '';
    }

    if (!correct && !isCompetition) {
      onConsumeHeart();
    }

    const nextCombo = correct ? combo + 1 : 0;
    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));

    if (isCompetition) {
      setCompetitors((prev) =>
        prev.map((p, idx) => {
          if (p.isSelf) {
            const speedBonus = correct ? Math.max(10, Math.round(45 - elapsed / 400)) : 0;
            return {
              ...p,
              answeredCount: index + 1,
              correctCount: p.correctCount + (correct ? 1 : 0),
              score: p.score + (correct ? 100 + speedBonus : 0),
              finished: index + 1 >= config.questions.length,
              elapsedMs: Date.now() - sessionStartRef.current,
            };
          }
          const hit = (index + idx * 3 + p.name.length) % 5 !== 0;
          const peerSpeed = hit ? 15 + ((idx * 7 + index * 5) % 25) : 0;
          return {
            ...p,
            answeredCount: index + 1,
            correctCount: p.correctCount + (hit ? 1 : 0),
            score: p.score + (hit ? 100 + peerSpeed : 0),
            finished: index + 1 >= config.questions.length,
          };
        })
      );
    }

    setOutcomes((prev) => [
      ...prev,
      {
        item: question,
        correct,
        timeTakenMs: elapsed,
        hintsUsed: hintsShown,
        userAnswerText,
        correctAnswerText,
      },
    ]);

    setFeedback({
      correct,
      title: correct ? copy.rightAnswerTitle : copy.wrongAnswerTitle,
      correctAnswerText,
      steps: question.explanationSteps,
    });
  };

  const handleNext = () => {
    if (index < config.questions.length - 1) {
      setIndex((i) => i + 1);
    } else {
      const elapsedMs = Date.now() - sessionStartRef.current;
      const correctCount = outcomes.filter((o) => o.correct).length;
      const stars = starsForPerformance(
        correctCount,
        config.questions.length,
        elapsedMs,
        totalHints,
        bestCombo
      );

      const avgSec = elapsedMs / Math.max(1, config.questions.length) / 1000;
      const speedBonusXp = avgSec <= 12 && correctCount >= 3 ? 10 : avgSec <= 18 ? 5 : 0;
      const specialBonusXp = isSpecialTask ? 10 : 0;
      const baseXp = 15 + correctCount * 5 + speedBonusXp + specialBonusXp;
      const xpEarned = doubleXpActive ? baseXp * 2 : baseXp;

      const sparksEarned =
        stars +
        (config.taskType === 'MYSTERY' ? 8 : config.taskType === 'BOSS' ? 6 : 2) +
        (config.taskType === 'GUARDIAN' ? 12 : 0);

      const unlockedDoubleXp = config.taskType === 'MYSTERY' || config.taskType === 'GUARDIAN';
      const specialRewardLabel =
        config.taskType === 'MYSTERY'
          ? '🎁 Mystery Chest: +8 Sparks & 15m 2× XP Boost!'
          : config.taskType === 'GUARDIAN'
            ? '👑 Chapter Crown: +12 Sparks & 15m 2× XP Boost!'
            : config.taskType === 'BOSS'
              ? '🏆 Boss Bonus: +6 Sparks!'
              : speedBonusXp >= 10
                ? '⚡ Fast Pace Bonus: +10 XP!'
                : undefined;

      const ranked = [...competitors].sort((a, b) => b.score - a.score);
      const wonCompetition = isCompetition && ranked[0]?.isSelf === true;

      setSummary({
        config,
        outcomes,
        correctCount,
        starsEarned: stars,
        xpEarned,
        sparksEarned,
        specialRewardLabel,
        unlockedDoubleXp,
        elapsedMs,
        bestCombo,
        wonCompetition,
      });
    }
  };

  const rankedCompetitors = useMemo(
    () => [...competitors].sort((a, b) => b.score - a.score),
    [competitors]
  );

  if (!question && !summary) return null;

  if (summary) {
    const totalQ = Math.max(1, config.questions.length);
    const accPct = Math.round((summary.correctCount / totalQ) * 100);
    const timeLabel = formatDurationShort(summary.elapsedMs);
    const avgPaceSec = Math.max(1, Math.round(summary.elapsedMs / totalQ / 1000));
    const missedAreas = Array.from(
      new Set(summary.outcomes.filter((o) => !o.correct).map((o) => o.item.area))
    );
    const adaptiveHint =
      accPct >= 80
        ? 'Great pace & accuracy — next task unlocked! Keep your streak going.'
        : missedAreas.length > 0
          ? `Adaptive Focus: Practice ${COGNITIVE_AREAS.find((a) => a.id === missedAreas[0])?.shortTitle ?? missedAreas[0]} in Mistake Tune-Up.`
          : 'Steady run — replay for 3/3 stars anytime or advance forward!';

    return (
      <div className="min-h-[100dvh] bg-[var(--kq-bg)] flex items-center justify-center p-3 sm:p-4 relative">
        <FireworksCanvas active />
        {showShareModal && (
          <ShareStoryModal
            nickname={nickname}
            avatarRecipe={avatarRecipe}
            xp={summary.xpEarned}
            streakDays={streakDays}
            chapterTitle={config.worldTitle ?? 'KnowIQ? Path'}
            inviteCode={inviteCode}
            accuracyPct={accPct}
            bestCombo={summary.bestCombo}
            starsEarned={summary.starsEarned}
            sessionTimeLabel={timeLabel}
            iqIndex={iqIndex}
            knowledgeLevel={knowledgeLevel}
            tasksCompleted={tasksCompleted}
            calibrationLabel={calibrationLabel}
            topSkill={topSkill}
            percentileLabel={percentileLabel}
            language={language}
            headline={`${config.title}`}
            onClose={() => setShowShareModal(false)}
          />
        )}

        <div className="w-full max-w-xl rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-7 shadow-lg space-y-4 text-center relative z-10">
          <div className="flex justify-center">
            <QuoMascot expression="CELEBRATE" size={76} />
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--kq-text)]">
              {isCompetition
                ? summary.wonCompetition
                  ? '🏆 Competition Winner!'
                  : '🏁 Exam Complete!'
                : `🎆 ${config.title} Complete!`}
            </h2>
            {doubleXpActive && (
              <p className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] mt-1">
                ⚡ 2× XP Boost Applied!
              </p>
            )}
            {isCompetition && (
              <p className="text-xs text-[var(--kq-muted)] mt-1">
                Room {config.competitionRoom?.code} · {competitors.length} Players
              </p>
            )}
          </div>

          {!isCompetition && (
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-8 h-8 sm:w-9 sm:h-9 ${
                    s <= summary.starsEarned
                      ? 'text-[#FFB020] fill-[#FFB020]'
                      : 'text-[var(--kq-border)]'
                  }`}
                />
              ))}
              <span className="text-sm font-bold text-[var(--kq-text)] ml-1 tabular-nums">
                {summary.starsEarned}/3
              </span>
            </div>
          )}

          {summary.specialRewardLabel && (
            <div className="px-3.5 py-2 rounded-2xl bg-[#CEF818]/25 border border-[#CEF818] text-xs font-bold text-[var(--kq-text)]">
              {summary.specialRewardLabel}
            </div>
          )}

          {/* Basic Session Report Card */}
          <div className="rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] p-3.5 text-left space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--kq-muted)]">
              <span>{copy.basicSessionReport}</span>
              <span className="tabular-nums text-[#5C11ED] dark:text-[#CEF818]">
                +{summary.xpEarned} {copy.xpLabel} · +{summary.sparksEarned} ✨
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2 rounded-xl bg-[var(--kq-surface-tint)]">
                <p className="text-sm sm:text-base font-bold text-[var(--kq-text)] tabular-nums">
                  {accPct}%
                </p>
                <p className="text-[10px] text-[var(--kq-muted)]">{copy.accuracyLabel}</p>
              </div>
              <div className="p-2 rounded-xl bg-[var(--kq-surface-tint)]">
                <p className="text-sm sm:text-base font-bold text-[var(--kq-text)] tabular-nums">
                  {summary.correctCount}/{totalQ}
                </p>
                <p className="text-[10px] text-[var(--kq-muted)]">{copy.rightAnswerTitle}</p>
              </div>
              <div className="p-2 rounded-xl bg-[var(--kq-surface-tint)]">
                <p className="text-sm sm:text-base font-bold text-[var(--kq-text)] tabular-nums">
                  {timeLabel}
                </p>
                <p className="text-[10px] text-[var(--kq-muted)]">{avgPaceSec}s/Q</p>
              </div>
              <div className="p-2 rounded-xl bg-[var(--kq-surface-tint)]">
                <p className="text-sm sm:text-base font-bold text-[var(--kq-text)] tabular-nums">
                  {summary.bestCombo}x
                </p>
                <p className="text-[10px] text-[var(--kq-muted)]">Combo</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)] flex items-start gap-2 text-xs text-[var(--kq-text)]">
              <Sparkles className="w-4 h-4 text-[#5C11ED] dark:text-[#CEF818] shrink-0 mt-0.5" />
              <span>{adaptiveHint}</span>
            </div>

            {iqIndex !== undefined && (
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--kq-muted)] px-1">
                <span>
                  🧠 IQ {iqIndex} {calibrationLabel ? `· ${calibrationLabel}` : ''}
                </span>
                {topSkill && (
                  <span className="text-[#5C11ED] dark:text-[#CEF818]">
                    {topSkill} {percentileLabel ? `(${percentileLabel})` : ''}
                  </span>
                )}
              </div>
            )}
          </div>

          {isCompetition && rankedCompetitors.length > 0 && (
            <div className="rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] p-3.5 text-left space-y-2">
              <p className="text-xs font-bold text-[var(--kq-muted)] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#FFB020]" /> Leaderboard
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {rankedCompetitors.map((p, rank) => (
                  <div
                    key={p.id}
                    className={`px-3 py-2 rounded-xl flex items-center justify-between text-xs sm:text-sm font-bold ${
                      p.isSelf
                        ? 'bg-[#5C11ED] text-white'
                        : 'bg-[var(--kq-surface)] text-[var(--kq-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="tabular-nums w-5">#{rank + 1}</span>
                      {rank === 0 && <Crown className="w-4 h-4 text-[#CEF818] shrink-0" />}
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="tabular-nums shrink-0">
                      {p.correctCount}/{config.questions.length} · {p.score}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              onClick={() => setShowShareModal(true)}
              className="flex-1 min-h-[46px] rounded-2xl border border-[var(--kq-border)] bg-[var(--kq-bg)] hover:bg-[var(--kq-surface-tint)] text-[var(--kq-text)] font-bold text-sm flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4 text-[#5C11ED] dark:text-[#CEF818]" /> {copy.shareReportOnline}
            </button>
            <button
              onClick={() => onFinish(summary)}
              className="flex-1 min-h-[46px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold text-sm"
            >
              {copy.collectContinue}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = ((index + (feedback ? 1 : 0)) / config.questions.length) * 100;
  const activeTip =
    config.taskTip ?? APP_TIPS_BY_AREA[question.area] ?? 'Tip: Focus on accuracy first to unlock 3/3 stars.';

  return (
    <div className="min-h-[100dvh] bg-[var(--kq-bg)] flex flex-col">
      {/* Top Bar — No voice mute button anywhere */}
      <header className="border-b border-[var(--kq-border)] bg-[var(--kq-surface)] px-3 sm:px-4 py-2.5 sm:py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-2.5 sm:gap-3">
          <button
            onClick={onExit}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--kq-muted)] hover:bg-[var(--kq-surface-tint)]"
            aria-label="Exit session"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1">
            <div className="h-2.5 w-full rounded-full bg-[var(--kq-surface-tint)] overflow-hidden">
              <div
                className="h-full bg-[#5C11ED] transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {doubleXpActive && (
            <span className="px-2 py-1 rounded-lg bg-[#CEF818] text-[#1E0B5C] text-[11px] font-bold flex items-center gap-0.5 shrink-0">
              <Zap className="w-3 h-3 fill-current" /> 2×
            </span>
          )}

          {!isCompetition && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-[var(--kq-surface-tint)] text-xs font-bold text-rose-500 tabular-nums shrink-0">
              <Heart className="w-3.5 h-3.5 fill-rose-500" />
              <span>{unlimitedHeartsActive ? '∞' : resources.heartsRemaining}</span>
            </div>
          )}

          <span className="text-xs font-bold text-[var(--kq-muted)] tabular-nums shrink-0">
            {index + 1}/{config.questions.length}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4">
        {/* Top Tip + Special Task Surprise Banner */}
        <div className="rounded-2xl bg-[var(--kq-surface)] border border-[var(--kq-border)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
          <p className="font-semibold text-[var(--kq-text)] truncate">
            <span className="emoji-3d mr-1">💡</span> {activeTip}
          </p>
          {isSpecialTask ? (
            <span className="px-2 py-0.5 rounded-lg bg-[#CEF818] text-[#1E0B5C] font-bold flex items-center gap-1 shrink-0">
              <Gift className="w-3.5 h-3.5" /> Surprise Bonus
            </span>
          ) : combo >= 2 ? (
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-300 font-bold flex items-center gap-1 shrink-0">
              <Timer className="w-3.5 h-3.5" /> {combo}x Combo
            </span>
          ) : null}
        </div>

        {isCompetition && rankedCompetitors.length > 0 && (
          <div className="rounded-2xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-3 flex items-center justify-between gap-3 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] shrink-0">
              <Users className="w-4 h-4" />
              <span>Exam ({rankedCompetitors.length}/10):</span>
            </div>
            <div className="flex items-center gap-2">
              {rankedCompetitors.slice(0, 5).map((p, i) => (
                <span
                  key={p.id}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap tabular-nums ${
                    p.isSelf
                      ? 'bg-[#5C11ED] text-white'
                      : 'bg-[var(--kq-surface-tint)] text-[var(--kq-text)]'
                  }`}
                >
                  #{i + 1} {p.name}: {p.score}
                </span>
              ))}
            </div>
          </div>
        )}

        {outOfHearts ? (
          <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-6 text-center space-y-4">
            <div className="flex justify-center">
              <QuoMascot expression="REST" size={84} />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--kq-text)]">0 / 5 Hearts Remaining</h2>
            <p className="text-sm text-[var(--kq-muted)]">
              Refills in{' '}
              <span className="font-bold text-[var(--kq-text)] tabular-nums">
                {formatCountdown(resources.heartRefillAtMs, nowMs)}
              </span>{' '}
              (5h cycle), or refill +1 Heart with Sparks on Home.
            </p>
            <button
              onClick={onExit}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#5C11ED] text-white font-bold text-sm"
            >
              {copy.backToHome}
            </button>
          </div>
        ) : (
          <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-[var(--kq-muted)]">
              <span className="capitalize">
                {question.area.replace('_', ' ')} · {config.beatLabels[index] ?? 'Practice'}
              </span>
              <span>Lv.{question.difficultyLevel}</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-[var(--kq-text)] leading-relaxed whitespace-pre-line">
              {question.stem}
            </h1>

            <QuestionInteractiveArea
              question={question}
              answerState={answer}
              onChange={setAnswer}
              disabled={Boolean(feedback)}
              memoryFlashVisible={memoryFlashVisible}
              onReplayMemoryFlash={() => {
                if (question.visualPayload?.kind === 'MemoryGrid') {
                  setMemoryFlashVisible(true);
                  setTimeout(() => setMemoryFlashVisible(false), question.visualPayload.flashMillis);
                }
              }}
            />

            {hintEmptyNotice && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs font-bold text-[var(--kq-text)]">
                0/3 {copy.hintLabel} ·{' '}
                <span className="tabular-nums">{formatCountdown(resources.hintRefillAtMs, nowMs)}</span>
              </div>
            )}

            {hintsShown > 0 && !feedback && (
              <div className="p-3.5 rounded-2xl bg-[#FFF3DC] dark:bg-[#3F3524] text-sm font-semibold text-[#1E0B5C] dark:text-[#FFF3DC] space-y-1">
                {question.hints.slice(0, hintsShown).map((h, i) => (
                  <p key={i}>
                    {copy.hintLabel} {i + 1}: {h}
                  </p>
                ))}
              </div>
            )}

            {feedback && (
              <div
                className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                  feedback.correct
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-amber-500/10 border-amber-500/30'
                }`}
              >
                <QuoSpeechBubble
                  expression={feedback.correct ? 'CORRECT' : 'ENCOURAGE'}
                  quoSize={52}
                  message={
                    feedback.correct
                      ? feedback.title
                      : `${feedback.title} ${feedback.correctAnswerText}`
                  }
                />
                <ul className="space-y-1.5 text-sm sm:text-base leading-relaxed text-[var(--kq-text)] pl-1">
                  {feedback.steps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#5C11ED] dark:text-[#CEF818] shrink-0 mt-1" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between gap-2.5 pt-1">
              {!feedback ? (
                <>
                  <button
                    disabled={hintsShown >= question.hints.length}
                    onClick={handleUseHint}
                    className="min-h-[46px] px-3.5 sm:px-4 py-2 rounded-xl border border-[var(--kq-border)] text-xs sm:text-sm font-bold text-[var(--kq-text)] disabled:opacity-40 flex items-center gap-1.5 hover:bg-[var(--kq-surface-tint)] tabular-nums"
                  >
                    <Lightbulb className="w-4 h-4 text-[#FFB020]" /> {copy.hintLabel} (
                    {unlimitedHintsActive ? '∞' : `${resources.hintsRemaining}/3`})
                  </button>
                  <button
                    disabled={!canCheck}
                    onClick={handleCheck}
                    className="min-h-[48px] px-6 sm:px-8 py-2.5 rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] disabled:opacity-40 text-white font-bold text-sm sm:text-base tracking-wide transition-colors"
                  >
                    {copy.checkAnswer}
                  </button>
                </>
              ) : (
                <button
                  onClick={handleNext}
                  className="w-full min-h-[50px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold text-sm sm:text-base tracking-wide"
                >
                  {index < config.questions.length - 1 ? copy.continueText : copy.viewReport}
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
