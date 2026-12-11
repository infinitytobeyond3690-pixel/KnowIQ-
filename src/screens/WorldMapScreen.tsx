import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Lightbulb,
  Play,
  Shield,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import {
  AppLanguage,
  AppThemeMode,
  BlueprintChapter,
  BlueprintTask,
  COGNITIVE_AREAS,
  GameProgressState,
  ResourceTimerState,
  StreakState,
} from '../types/knowiq';
import { CHAPTERS } from '../engine/worldCatalog';
import {
  getChapterStats,
  getOverallProgressPct,
  getUnitStats,
  isChapterUnlocked,
  isGuardianUnlocked,
  isTaskCompleted,
  isTaskUnlocked,
  isUnitUnlocked,
} from '../engine/progression';
import { QuoMascot } from '../components/QuoMascot';
import { ThemedPathRenderer, computeThemeNodeCoords } from '../components/ThemedPathRenderer';
import { formatCountdown } from './SessionScreen';
import { getCopyDeck } from '../data/i18n';

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const PATH_TIPS = [
  'Starter tasks start with 3 quick questions, stepping up to 8-question Mastery!',
  'Gift nodes (🎁) hold Mystery Sparks & 15-min 2× XP Boosts.',
  'Fast, accurate answers with zero hints earn 3/3 Stars & Speed XP.',
  'Every chapter trains all 13 IQ parameters including Arithmetic, Family Logic, Creativity & Social IQ!',
];

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayLocalKey(): string {
  return formatDateKey(new Date());
}

function getLocalizedDayInitial(date: Date, language: AppLanguage, fallback: string): string {
  try {
    return new Intl.DateTimeFormat(language, { weekday: 'narrow' }).format(date);
  } catch {
    return fallback;
  }
}

export const WorldMapScreen: React.FC<{
  nickname: string;
  language: AppLanguage;
  themeMode: AppThemeMode;
  streak: StreakState;
  gameProgress: GameProgressState;
  previewTarget?: { chapterId: string; unitIndex: number } | null;
  resources: ResourceTimerState;
  unlimitedHintsActive: boolean;
  unlimitedHeartsActive: boolean;
  doubleXpActive: boolean;
  dueReviewCount: number;
  onSelectChapterUnit: (chapterId: string, unitIndex: number, isPreview?: boolean) => void;
  onExitPreview?: () => void;
  onStartTask: (chapter: BlueprintChapter, task: BlueprintTask, unitTitle: string) => void;
  onStartDailyChallenge: () => void;
  onStartDailySpecial: () => void;
  onStartMistakeReview: () => void;
  onBuyPowerUp: (item: 'double_xp' | 'streak_freeze' | 'heart_refill') => void;
  onTogglePinWidget: () => void;
}> = ({
  language,
  themeMode,
  streak,
  gameProgress,
  previewTarget = null,
  resources,
  unlimitedHintsActive,
  unlimitedHeartsActive,
  doubleXpActive,
  dueReviewCount,
  onSelectChapterUnit,
  onExitPreview,
  onStartTask,
  onStartDailyChallenge,
  onStartDailySpecial,
  onStartMistakeReview,
  onBuyPowerUp,
  onTogglePinWidget,
}) => {
  const copy = getCopyDeck(language);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const viewedChapterId = previewTarget?.chapterId ?? gameProgress.currentChapterId;
  const currentChapterIndex = Math.max(
    0,
    CHAPTERS.findIndex((c) => c.spec.id === viewedChapterId)
  );
  const currentChapter = CHAPTERS[currentChapterIndex] ?? CHAPTERS[0];
  const safeUnitIdx = Math.max(
    0,
    Math.min(
      currentChapter.units.length - 1,
      previewTarget?.unitIndex ?? gameProgress.currentUnitIndex
    )
  );
  const currentUnit = currentChapter.units[safeUnitIdx] ?? currentChapter.units[0];
  const isPreviewMode = previewTarget !== null;
  const spec = currentChapter.spec;

  const chapterStats = getChapterStats(currentChapter, gameProgress.taskRecords);
  const unitStats = getUnitStats(currentUnit, gameProgress.taskRecords);
  const overallPct = getOverallProgressPct(CHAPTERS, gameProgress.taskRecords);
  const nextChapter = CHAPTERS[currentChapterIndex + 1] ?? null;
  const prevChapter = CHAPTERS[currentChapterIndex - 1] ?? null;

  // Task 1 of any opened Chapter/Unit is immediately playable; Tasks 2..N unlock sequentially
  const isTaskPlayable = (idx: number): boolean => {
    if (idx <= 0) return true;
    const prevTask = currentUnit.tasks[idx - 1];
    return prevTask ? isTaskCompleted(prevTask.id, gameProgress.taskRecords) : false;
  };

  // Next unlocked playable task in current unit
  const nextPlayableIndex = currentUnit.tasks.findIndex(
    (t, idx) => isTaskPlayable(idx) && !isTaskCompleted(t.id, gameProgress.taskRecords)
  );
  const nextPlayableTask =
    nextPlayableIndex >= 0
      ? currentUnit.tasks[nextPlayableIndex]
      : currentUnit.tasks[currentUnit.tasks.length - 1];

  const nowDate = new Date(nowMs);
  const todayJsDay = nowDate.getDay();
  const todayMonIdx = todayJsDay === 0 ? 6 : todayJsDay - 1;
  const completedDateKeySet = new Set(streak.completedDateKeys ?? []);
  const weekDays = WEEK_DAYS.map((fallbackLabel, idx) => {
    const dayDate = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate() + (idx - todayMonIdx)
    );
    const key = formatDateKey(dayDate);
    const middayEpoch = Math.floor(
      new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 12, 0, 0).getTime() /
        86400000
    );
    const hasLegacyEpoch = streak.completedEpochDays.includes(middayEpoch);
    const isToday = idx === todayMonIdx;
    const isPast = idx < todayMonIdx;
    const isCompleted =
      completedDateKeySet.has(key) ||
      hasLegacyEpoch ||
      (isToday && streak.todayTasksCompleted > 0);
    return {
      key,
      label: getLocalizedDayInitial(dayDate, language, fallbackLabel),
      dayNumber: dayDate.getDate(),
      isToday,
      isPast,
      isCompleted,
    };
  });
  const weekCompletedCount = weekDays.filter((d) => d.isCompleted).length;
  const activeTip = PATH_TIPS[(unitStats.completed + streak.gamesPlayed) % PATH_TIPS.length];

  const rowStepPx = 128;
  const totalNodes = currentUnit.tasks.length + 1;
  const svgHeight = (totalNodes - 1) * rowStepPx + 64;
  const nodeCoords = computeThemeNodeCoords(spec.pathTheme, totalNodes, rowStepPx);
  const segmentUnlocked = Array.from({ length: totalNodes - 1 }, (_, i) =>
    i < currentUnit.tasks.length - 1
      ? isTaskPlayable(i + 1)
      : isGuardianUnlocked(currentChapterIndex, CHAPTERS, gameProgress.taskRecords)
  );

  const todayKey = getTodayLocalKey();
  const hasCompletedBasicTask =
    streak.gamesPlayed > 0 || Object.keys(gameProgress.taskRecords).length > 0;
  const dailySpecialSolvedToday = streak.dailySpecialCompletedDate === todayKey;

  const showLockedToast = (msg: string) => {
    setLockNotice(msg);
    setTimeout(() => setLockNotice(null), 2600);
  };

  return (
    <div className="space-y-5">
      {isPreviewMode && (
        <div className="rounded-2xl bg-[#1E0B5C] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-md border border-[#CEF818]/60">
          <p className="text-xs font-bold text-[#CEF818]">
            ✨ Exploring {spec.planetName} · {currentUnit.title}
          </p>
          {onExitPreview && (
            <button
              onClick={onExitPreview}
              className="px-3 py-1.5 rounded-xl bg-[#CEF818] text-[#1E0B5C] text-xs font-bold shrink-0"
            >
              Return to Active Unit
            </button>
          )}
        </div>
      )}

      {/* Compact Chapter & Unit Header Card with Planet & Sub-Theme Depth */}
      <section
        className="rounded-3xl p-4 sm:p-5 text-white shadow-md space-y-3"
        style={{
          background: `linear-gradient(135deg, #2D186B 0%, ${spec.accentColorHex} 145%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center text-2xl shrink-0">
              <span className="emoji-3d">{currentUnit.emoji}</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white/85 truncate">
                {spec.planetName} · Ch.{spec.number}/12 {spec.title} ({chapterStats.pct}%)
              </p>
              <h1 className="text-lg sm:text-2xl font-bold leading-tight truncate">
                Unit {currentUnit.indexInChapter + 1}/{currentChapter.units.length}: {currentUnit.title}
              </h1>
              <p className="text-xs text-white/80 truncate">{currentUnit.subtitle}</p>
            </div>
          </div>

          <button
            onClick={() => {
              setModalNotice(null);
              setShowSwitchModal(true);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-bold flex items-center gap-1 shrink-0"
          >
            {copy.chaptersBtn} <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        {/* Unit Progress & Progressive Question Intensity Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-white/85 tabular-nums">
            <span>
              {copy.unitProgressLabel}: {unitStats.completed}/{unitStats.total} tasks
            </span>
            <span>
              {nextPlayableTask.intensityLabel} · {nextPlayableTask.questionCount13Plus} Qs
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/25 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#CEF818] transition-all duration-300"
              style={{ width: `${Math.max(4, unitStats.pct)}%` }}
            />
          </div>
        </div>

        <button
          onClick={() => onStartTask(currentChapter, nextPlayableTask, currentUnit.title)}
          className="w-full min-h-[46px] rounded-2xl bg-white text-[#1E0B5C] hover:bg-[#CEF818] font-bold text-sm sm:text-base tracking-wide transition-colors"
        >
          {nextPlayableIndex >= 0
            ? `${copy.continueText} · ${nextPlayableTask.skin.toUpperCase()}`
            : `${copy.continueText} · ${currentUnit.indexInChapter + 1}`}
        </button>

        {/* Quick 1-Tap Unit Jump & Planet Chapter Switchers */}
        <div className="flex items-center justify-between gap-2 pt-1 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <button
              disabled={safeUnitIdx <= 0}
              onClick={() => onSelectChapterUnit(spec.id, safeUnitIdx - 1)}
              className="min-h-[34px] px-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-35 flex items-center gap-1 transition-colors"
              aria-label="Previous Unit"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Unit
            </button>
            <button
              disabled={safeUnitIdx >= currentChapter.units.length - 1}
              onClick={() => onSelectChapterUnit(spec.id, safeUnitIdx + 1)}
              className="min-h-[34px] px-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-35 flex items-center gap-1 transition-colors"
              aria-label="Next Unit"
            >
              Unit <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {prevChapter && (
              <button
                onClick={() => onSelectChapterUnit(prevChapter.spec.id, 0)}
                className="min-h-[34px] px-2.5 rounded-xl bg-white/15 hover:bg-white/25 flex items-center gap-1 transition-colors"
                aria-label="Previous Chapter"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Ch.{prevChapter.spec.number}
              </button>
            )}
            {nextChapter && (
              <button
                onClick={() => onSelectChapterUnit(nextChapter.spec.id, 0)}
                className="min-h-[34px] px-2.5 rounded-xl bg-[#CEF818] text-[#1E0B5C] hover:bg-white flex items-center gap-1 transition-colors"
                aria-label="Next Chapter"
              >
                Ch.{nextChapter.spec.number} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Today's Special Daily Task Card (Day 1 Basic Task First -> Daily Special Every Day) */}
      <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#5C11ED]/15 flex items-center justify-center text-2xl shrink-0">
            <span className="emoji-3d">{dailySpecialSolvedToday ? '✅' : hasCompletedBasicTask ? '🌟' : '🎯'}</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] uppercase tracking-wider">
              {!hasCompletedBasicTask
                ? copy.day1Starter
                : dailySpecialSolvedToday
                  ? copy.todaysSpecialDone
                  : copy.todaysSpecial}
            </p>
            <h2 className="text-base sm:text-lg font-bold text-[var(--kq-text)] truncate">
              {!hasCompletedBasicTask
                ? copy.completeBasicFirst
                : dailySpecialSolvedToday
                  ? copy.solvedToday
                  : `${spec.title} · ${copy.todaysSpecial}`}
            </h2>
          </div>
        </div>

        {!hasCompletedBasicTask ? (
          <button
            onClick={() => onStartTask(currentChapter, nextPlayableTask, currentUnit.title)}
            className="min-h-[44px] px-4 rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white text-xs sm:text-sm font-bold shrink-0"
          >
            {copy.startBasicTask}
          </button>
        ) : dailySpecialSolvedToday ? (
          <span className="px-3.5 py-2 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-bold shrink-0 self-start sm:self-center">
            {copy.solvedToday}
          </span>
        ) : (
          <button
            onClick={onStartDailySpecial}
            className="min-h-[44px] px-4 rounded-2xl bg-[#CEF818] hover:bg-[#b8e20e] text-[#1E0B5C] text-xs sm:text-sm font-bold shrink-0"
          >
            {copy.solveSpecialTask}
          </button>
        )}
      </section>

      {/* Top-of-Path App Strategy Tip */}
      <div className="rounded-2xl bg-[var(--kq-surface)]/95 border border-[var(--kq-border)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
        <p className="font-semibold text-[var(--kq-text)]">
          <span className="emoji-3d mr-1">💡</span> {activeTip}
        </p>
        <span className="px-2.5 py-0.5 rounded-lg bg-[var(--kq-surface-tint)] text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] tabular-nums shrink-0">
          World {overallPct}%
        </span>
      </div>

      {lockNotice && (
        <div className="rounded-2xl bg-[#1E0B5C] text-[#CEF818] px-4 py-2.5 text-xs sm:text-sm font-bold text-center shadow-md">
          ✨ {lockNotice}
        </div>
      )}

      {/* Seamless Theme-Specific Path (Road, ECG Pulse, Vine Trail, PCB Circuit, Orbit) */}
      <section className="py-1 flex flex-col items-center">
        <div className="w-full max-w-sm flex items-center justify-between px-2 mb-2">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--kq-text)] truncate">
              <span className="emoji-3d mr-1">{currentUnit.emoji}</span>
              {currentUnit.title}
            </h2>
            <p className="text-xs font-semibold text-[var(--kq-muted)] truncate">
              {spec.subtitle}
            </p>
          </div>
          <QuoMascot expression="WELCOME" size={44} />
        </div>

        {/* Step-Up Intensity Curve Legend */}
        <div className="w-full max-w-sm mb-3 px-2 flex items-center justify-between text-xs font-bold text-[var(--kq-muted)]">
          <span>Starter (3 Qs)</span>
          <span>→</span>
          <span>Steady (4–5 Qs)</span>
          <span>→</span>
          <span className="text-[#5C11ED] dark:text-[#CEF818]">Mastery (7–8 Qs)</span>
        </div>

        <div className="relative w-full max-w-[300px] mx-auto" style={{ height: `${svgHeight + 54}px` }}>
          <ThemedPathRenderer
            pathTheme={spec.pathTheme}
            accentColorHex={spec.accentColorHex}
            themeMode={themeMode}
            coords={nodeCoords}
            segmentUnlocked={segmentUnlocked}
            svgHeight={svgHeight}
            landmarkEmojis={currentUnit.landmarkEmojis}
          />

          {/* 9–14 Progressive Task Nodes (Visuals visible; 3 stars appear only after completion) */}
          {currentUnit.tasks.map((task, idx) => {
            const rec = gameProgress.taskRecords[task.id];
            const stars = rec?.stars ?? 0;
            const completed = isTaskCompleted(task.id, gameProgress.taskRecords);
            const unlocked = isTaskPlayable(idx);
            const isNextActive = unlocked && !completed;
            const coord = nodeCoords[idx] ?? { x: 150, y: 38 + idx * rowStepPx };
            const isBoss = task.type === 'BOSS';
            const isMystery = task.type === 'MYSTERY';
            const areaMeta = COGNITIVE_AREAS.find((a) => a.id === task.focusArea);

            return (
              <div
                key={task.id}
                className="absolute -translate-x-1/2 -translate-y-6 flex flex-col items-center w-36 sm:w-40"
                style={{ left: `${(coord.x / 300) * 100}%`, top: `${coord.y}px` }}
              >
                <button
                  onClick={() => {
                    if (!unlocked) {
                      showLockedToast(copy.completePrevFirst);
                      return;
                    }
                    onStartTask(currentChapter, task, currentUnit.title);
                  }}
                  className={`node-3d w-14 h-14 sm:w-16 sm:h-16 rounded-full border-[3px] flex items-center justify-center transition-transform hover:scale-105 ${
                    isNextActive
                      ? 'border-[#CEF818] ring-4 ring-[#CEF818]/45 text-white'
                      : 'border-[#CEF818] text-white'
                  }`}
                  style={{
                    backgroundColor: completed
                      ? '#12B886'
                      : isBoss
                        ? '#EA580C'
                        : isMystery
                          ? '#7C3AED'
                          : spec.accentColorHex,
                  }}
                  aria-label={task.skin}
                >
                  {completed ? (
                    <Check className="w-6 h-6" strokeWidth={3} />
                  ) : isMystery ? (
                    <span className="emoji-3d text-xl">🎁</span>
                  ) : isBoss ? (
                    <span className="emoji-3d text-xl">🏆</span>
                  ) : (
                    <Play className="w-5 h-5 fill-white" />
                  )}
                </button>

                <div className="mt-1.5 max-w-full px-2.5 py-1 rounded-xl border shadow-xs text-center bg-[var(--kq-surface)]/95 border-[var(--kq-border)]">
                  <p className="text-xs font-bold text-[var(--kq-text)] leading-tight truncate">
                    {isNextActive ? '▶ ' : ''}
                    {task.skin}
                  </p>
                  <p className="text-[11px] font-semibold text-[var(--kq-muted)] truncate tabular-nums">
                    {areaMeta?.shortTitle ?? task.focusArea} · {task.questionCount13Plus} Qs
                  </p>
                  {completed && (
                    <div className="flex items-center justify-center gap-0.5 mt-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= stars ? 'text-[#FFB020] fill-[#FFB020]' : 'text-[var(--kq-border)]'
                          }`}
                        />
                      ))}
                      <span className="text-[11px] font-bold text-[var(--kq-muted)] ml-1 tabular-nums">
                        {stars}/3
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Guardian Finale Node */}
          {(() => {
            const gIdx = currentUnit.tasks.length;
            const gRec = gameProgress.taskRecords[currentChapter.guardianTask.id];
            const gStars = gRec?.stars ?? 0;
            const gCompleted = isTaskCompleted(
              currentChapter.guardianTask.id,
              gameProgress.taskRecords
            );
            const guardianUnlocked = isGuardianUnlocked(
              currentChapterIndex,
              CHAPTERS,
              gameProgress.taskRecords
            );
            const gCoord = nodeCoords[gIdx] ?? { x: 150, y: 38 + gIdx * rowStepPx };
            return (
              <div
                className="absolute -translate-x-1/2 -translate-y-6 flex flex-col items-center w-36 sm:w-44"
                style={{ left: `${(gCoord.x / 300) * 100}%`, top: `${gCoord.y}px` }}
              >
                <button
                  onClick={() => {
                    if (!guardianUnlocked) {
                      showLockedToast(
                        `Complete all ${currentChapter.units.length} units first (${chapterStats.unitsCompleted}/${currentChapter.units.length} done)!`
                      );
                      return;
                    }
                    onStartTask(currentChapter, currentChapter.guardianTask, `${spec.title} Finale`);
                  }}
                  className="node-3d w-16 h-16 rounded-full border-[3px] flex items-center justify-center text-2xl transition-transform bg-[#1E0B5C] text-[#CEF818] border-[#CEF818] hover:scale-105"
                  aria-label={currentChapter.guardianTask.skin}
                >
                  <span className="emoji-3d">{spec.guideEmoji}</span>
                </button>
                <div className="mt-1.5 max-w-full px-2.5 py-1 rounded-xl bg-[#1E0B5C] text-white border border-[#CEF818]/70 text-center">
                  <p className="text-[11px] font-bold truncate">{currentChapter.guardianTask.skin}</p>
                  {gCompleted && (
                    <div className="flex items-center justify-center gap-0.5 mt-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3 h-3 ${
                            s <= gStars ? 'text-[#FFB020] fill-[#FFB020]' : 'text-white/30'
                          }`}
                        />
                      ))}
                      <span className="text-[10px] font-bold text-[#CEF818] ml-1 tabular-nums">
                        {gStars}/3
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Upcoming Chapter Preview Card ("Coming Next") */}
      {nextChapter && (
        <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0"
              style={{ backgroundColor: `${nextChapter.spec.accentColorHex}22` }}
            >
              <span className="emoji-3d">{nextChapter.spec.guideEmoji}</span>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#5C11ED] dark:text-[#CEF818] uppercase tracking-wider">
                {copy.comingNext} · {chapterStats.pct}%
              </p>
              <h3 className="text-sm sm:text-base font-bold text-[var(--kq-text)] truncate">
                Ch.{nextChapter.spec.number}: {nextChapter.spec.title}
              </h3>
            </div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-[var(--kq-surface-tint)] text-xs font-bold text-[var(--kq-text)] flex items-center gap-1 shrink-0 tabular-nums">
            <span className="emoji-3d">✨</span> {chapterStats.pct}%
          </div>
        </section>
      )}

      {/* Sparks Power-Up Vault + Smart Mistake Review */}
      <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[var(--kq-text)] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#FFB020]" /> {copy.sparksPowerUps}
          </h3>
          <span className="px-2.5 py-1 rounded-xl bg-[var(--kq-surface-tint)] text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
            ✨ {gameProgress.sparks} Sparks
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            disabled={gameProgress.sparks < 15 || doubleXpActive}
            onClick={() => onBuyPowerUp('double_xp')}
            className="p-3 rounded-2xl border border-[var(--kq-border)] bg-[var(--kq-bg)] hover:border-[#5C11ED] disabled:opacity-50 text-left flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-xs font-bold text-[var(--kq-text)] flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-[#5C11ED] dark:text-[#CEF818]" /> 2× {copy.xpLabel} (15m)
              </p>
              <p className="text-[11px] text-[var(--kq-muted)]">
                {doubleXpActive && gameProgress.doubleXpUntilMs
                  ? formatCountdown(gameProgress.doubleXpUntilMs, nowMs)
                  : `2× ${copy.xpLabel}`}
              </p>
            </div>
            <span className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] shrink-0">
              {doubleXpActive ? copy.onLabel : '15 ✨'}
            </span>
          </button>

          <button
            disabled={gameProgress.sparks < 20 || gameProgress.streakFreezes >= 2}
            onClick={() => onBuyPowerUp('streak_freeze')}
            className="p-3 rounded-2xl border border-[var(--kq-border)] bg-[var(--kq-bg)] hover:border-[#5C11ED] disabled:opacity-50 text-left flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-xs font-bold text-[var(--kq-text)] flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-sky-500" /> {copy.streakLabel} Freeze
              </p>
              <p className="text-[11px] text-[var(--kq-muted)] tabular-nums">
                {gameProgress.streakFreezes}/2
              </p>
            </div>
            <span className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] shrink-0">
              20 ✨
            </span>
          </button>

          <button
            disabled={gameProgress.sparks < 10 || resources.heartsRemaining >= 5}
            onClick={() => onBuyPowerUp('heart_refill')}
            className="p-3 rounded-2xl border border-[var(--kq-border)] bg-[var(--kq-bg)] hover:border-[#5C11ED] disabled:opacity-50 text-left flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-xs font-bold text-[var(--kq-text)] flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" /> +1 ♥
              </p>
              <p className="text-[11px] text-[var(--kq-muted)] tabular-nums">
                {resources.heartsRemaining}/5
              </p>
            </div>
            <span className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] shrink-0">
              10 ✨
            </span>
          </button>
        </div>

        {dueReviewCount > 0 && (
          <button
            onClick={onStartMistakeReview}
            className="w-full min-h-[44px] px-4 rounded-2xl bg-[#5C11ED]/10 border border-[#5C11ED]/30 hover:bg-[#5C11ED]/15 text-xs sm:text-sm font-bold text-[#5C11ED] dark:text-[#CEF818] flex items-center justify-between"
          >
            <span>
              <span className="emoji-3d mr-1">🎯</span> {copy.mistakeTuneUp} ({dueReviewCount})
            </span>
            <span>→</span>
          </button>
        )}
      </section>

      {/* Streaks, Hearts & Hints, Daily Quests, This Week */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#2B126E] to-[#1E0B5C] text-white p-4 sm:p-5 space-y-3 border border-[#5C11ED]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#CEF818]">
              {copy.streakLabel}
            </span>
            <span className="emoji-3d text-lg">🔥</span>
          </div>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-2xl font-display font-bold tabular-nums">
              {streak.currentStreak}d {copy.streakLabel}
            </span>
            <span className="text-xs text-white/80 tabular-nums">
              ⚡ {streak.xp} {copy.xpLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={onTogglePinWidget}
              className="min-h-[40px] px-4 rounded-xl bg-[#CEF818] text-[#1E0B5C] font-bold text-xs flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              {streak.widgetPinned ? copy.pinnedLabel : copy.pinWidget}
            </button>
            <button
              onClick={onStartDailyChallenge}
              className="min-h-[40px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs"
            >
              {copy.dailyBlitz}
            </button>
          </div>
        </div>

        <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-[var(--kq-text)]">{copy.heartsAndHints}</h3>
            <span className="text-xs font-semibold text-[var(--kq-muted)]">5h / 6h</span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((h) => (
                  <Heart
                    key={h}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                      unlimitedHeartsActive || h <= resources.heartsRemaining
                        ? 'text-rose-500 fill-rose-500'
                        : 'text-[var(--kq-border)]'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-bold text-[var(--kq-text)] tabular-nums truncate">
                {unlimitedHeartsActive ? '∞' : `${resources.heartsRemaining}/5`}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--kq-muted)] tabular-nums shrink-0">
              {unlimitedHeartsActive
                ? copy.activeLabel
                : resources.heartsRemaining < 5
                  ? formatCountdown(resources.heartRefillAtMs, nowMs)
                  : copy.fullLabel}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[#FFB020]" />
              <span className="text-xs font-bold text-[var(--kq-text)] tabular-nums">
                {unlimitedHintsActive ? '∞' : `${resources.hintsRemaining}/3 ${copy.hintLabel}`}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--kq-muted)] tabular-nums shrink-0">
              {unlimitedHintsActive
                ? copy.activeLabel
                : resources.hintsRemaining < 3
                  ? formatCountdown(resources.hintRefillAtMs, nowMs)
                  : copy.fullLabel}
            </span>
          </div>
        </div>

        <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-[var(--kq-text)]">{copy.dailyQuests}</h3>
            <span className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
              {[streak.xp >= 25, streak.todayTasksCompleted >= 1, streak.xp >= 40].filter(Boolean).length}/3
            </span>
          </div>
          {[
            { label: `⚡ 25 ${copy.xpLabel}`, val: Math.min(25, streak.xp), max: 25 },
            { label: `🎯 1 ${copy.tasksLabel}`, val: Math.min(1, streak.todayTasksCompleted), max: 1 },
            { label: `🌟 40 ${copy.xpLabel}`, val: Math.min(40, streak.xp), max: 40 },
          ].map((q) => (
            <div key={q.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--kq-text)]">
                <span>{q.label}</span>
                <span className="tabular-nums text-[var(--kq-muted)]">
                  {q.val}/{q.max}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--kq-surface-tint)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#5C11ED]"
                  style={{ width: `${(q.val / q.max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-base sm:text-lg text-[var(--kq-text)] flex items-center gap-1.5">
              <span className="emoji-3d text-lg">🔥</span> {copy.thisWeek}
            </h3>
            <span className="text-xs sm:text-sm font-bold text-[#FF6B00] dark:text-[#CEF818] tabular-nums">
              {weekCompletedCount}/7
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {weekDays.map((day) => (
              <div key={day.key} className="flex flex-col items-center gap-1.5">
                <span
                  className={`text-xs font-bold ${
                    day.isCompleted
                      ? 'text-[#FF6B00] dark:text-[#CEF818]'
                      : day.isToday
                        ? 'text-[#5C11ED] dark:text-[#CEF818]'
                        : 'text-[var(--kq-muted)]'
                  }`}
                >
                  {day.label}
                </span>
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold transition-transform ${
                    day.isCompleted
                      ? 'bg-gradient-to-br from-[#FF8A00] to-[#FF4D00] border-2 border-[#CEF818] text-white shadow-sm scale-[1.04]'
                      : day.isToday
                        ? 'border-2 border-dashed border-[#5C11ED] dark:border-[#CEF818] bg-[#5C11ED]/10 text-[#5C11ED] dark:text-[#CEF818]'
                        : 'border border-[var(--kq-border)] bg-[var(--kq-bg)] text-[var(--kq-muted)] opacity-75'
                  }`}
                  aria-label={`${day.key} ${day.isCompleted ? 'task completed' : 'not completed'}`}
                >
                  {day.isCompleted ? (
                    <span className="emoji-3d text-xl sm:text-2xl leading-none" role="img" aria-hidden="true">
                      🔥
                    </span>
                  ) : (
                    <span className="tabular-nums">{day.dayNumber}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--kq-muted)] pt-0.5">
            <span className="truncate">
              🔥 {weekCompletedCount}/7 · {copy.streakLabel}: {streak.currentStreak}d
            </span>
            <span className="tabular-nums shrink-0">
              {Math.round((weekCompletedCount / 7) * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Chapter & Unit Switch Modal with Full Visuals & Tap Validation */}
      {showSwitchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[var(--kq-text)]">
                  {copy.chaptersBtn}
                </h2>
                <p className="text-xs text-[var(--kq-muted)]">
                  {copy.completePrevFirst}
                </p>
              </div>
              <button
                onClick={() => setShowSwitchModal(false)}
                className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[var(--kq-muted)] hover:bg-[var(--kq-surface-tint)]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalNotice && (
              <div className="rounded-xl bg-[#1E0B5C] text-[#CEF818] px-3 py-2 text-xs font-bold text-center">
                ✨ {modalNotice}
              </div>
            )}

            <div className="space-y-2">
              {CHAPTERS.map((ch) => {
                const isSelected = ch.spec.id === currentChapter.spec.id;
                const stats = getChapterStats(ch, gameProgress.taskRecords);

                return (
                  <button
                    key={ch.spec.id}
                    onClick={() => {
                      setShowSwitchModal(false);
                      onSelectChapterUnit(ch.spec.id, 0);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-2xl border-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'border-[#5C11ED] bg-[#5C11ED] text-white'
                        : 'border-[var(--kq-border)] bg-[var(--kq-bg)] text-[var(--kq-text)] hover:border-[#5C11ED]/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="emoji-3d text-xl shrink-0">{ch.spec.guideEmoji}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">
                          Ch.{ch.spec.number} {ch.spec.title}
                        </p>
                        <p
                          className={`text-xs truncate ${
                            isSelected ? 'text-white/85' : 'text-[var(--kq-muted)]'
                          }`}
                        >
                          {`${ch.spec.planetName} · ${stats.pct}% · ${ch.units.length} units`}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold tabular-nums shrink-0 flex items-center gap-1">
                      {isSelected ? <Check className="w-4 h-4" /> : `${stats.pct}%`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--kq-border)]">
              <p className="text-xs font-bold text-[var(--kq-muted)]">
                Units in {currentChapter.spec.title} ({currentChapter.units.length} sub-themes)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {currentChapter.units.map((u, idx) => {
                  const active = idx === safeUnitIdx;
                  const uStats = getUnitStats(u, gameProgress.taskRecords);

                  return (
                    <button
                      key={u.id}
                      onClick={() => {
                        setShowSwitchModal(false);
                        onSelectChapterUnit(currentChapter.spec.id, idx);
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'border-[#5C11ED] bg-[#5C11ED]/15 text-[#5C11ED] dark:text-[#CEF818]'
                          : 'border-[var(--kq-border)] bg-[var(--kq-bg)] text-[var(--kq-text)] hover:border-[#5C11ED]/60'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="emoji-3d shrink-0">{u.emoji}</span>
                        <span className="truncate">
                          Unit {idx + 1}: {u.title}
                        </span>
                      </span>
                      <span className="tabular-nums text-[11px] shrink-0">{uStats.pct}%</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
