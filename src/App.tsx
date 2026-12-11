import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Flame,
  Heart,
  Home,
  Lightbulb,
  Menu,
  Moon,
  Sun,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ActiveSessionConfig,
  AppThemeMode,
  AreaProgress,
  BlueprintChapter,
  BlueprintTask,
  COGNITIVE_AREAS,
  CognitiveAreaId,
  CompetitionRoom,
  GameProgressState,
  InviteRewardState,
  ResourceTimerState,
  ReviewEntry,
  StreakState,
  UserProfile,
  effectiveAgeMode,
} from './types/knowiq';
import { getCopyDeck, isRtlLanguage } from './data/i18n';
import { getCountryFlag } from './data/localesAndCountries';
import { buildSessionQuestions } from './engine/seedBank';
import { computeCalibratedIqTelemetry, updateAreaElo } from './engine/eloEngine';
import { currentEpochDay, updateReviewEntry } from './engine/revisionScheduler';
import { CHAPTERS } from './engine/worldCatalog';
import { isChapterCompleted, isUnitCompleted } from './engine/progression';
import { AvatarPortrait } from './components/AvatarRenderer';
import { ActiveTransitionState, TransitionOverlay } from './components/TransitionOverlay';
import { OnboardingFlow } from './screens/OnboardingFlow';
import { SessionCompletionPayload, SessionScreen, formatCountdown } from './screens/SessionScreen';
import { WorldMapScreen } from './screens/WorldMapScreen';
import { GrowthScreen, formatLocalDateKey } from './screens/GrowthScreen';
import { FriendsScreen } from './screens/FriendsScreen';
import { MeScreen } from './screens/MeScreen';

type TabId = 'home' | 'growth' | 'friends' | 'me';

interface PersistedAppState {
  profile: UserProfile;
  themeMode: AppThemeMode;
  streak: StreakState;
  gameProgress: GameProgressState;
  resources: ResourceTimerState;
  inviteRewards: InviteRewardState;
  areaProgress: Record<CognitiveAreaId, AreaProgress>;
  reviewEntries: Record<string, ReviewEntry>;
}

const STORAGE_KEY = 'knowiq_web_state_v2';
const HINT_REFILL_MS = 6 * 3600 * 1000; // 6-hour refill cycle for 3 hints
const HEART_REFILL_MS = 5 * 3600 * 1000; // 5-hour refill cycle for 5 hearts
const ONE_DAY_MS = 24 * 3600 * 1000;
const THREE_DAYS_MS = 3 * 24 * 3600 * 1000;
const ONE_WEEK_MS = 7 * 24 * 3600 * 1000;
const FIFTEEN_MIN_MS = 15 * 60 * 1000;

function generatePersonalInviteCode(): string {
  return `KNOW-${Math.floor(1000 + Math.random() * 9000)}`;
}

function createInitialAreaProgress(): Record<CognitiveAreaId, AreaProgress> {
  const rec = {} as Record<CognitiveAreaId, AreaProgress>;
  for (const area of COGNITIVE_AREAS) {
    rec[area.id] = {
      area: area.id,
      rating: 840,
      totalAttempts: 0,
      recentResults: [],
      historyRatings: [840],
      starterLevel: 1,
    };
  }
  return rec;
}

function createInitialState(): PersistedAppState {
  const todayKey = formatLocalDateKey(new Date());
  return {
    profile: {
      nickname: 'Explorer',
      gender: 'Male',
      age: 24,
      country: 'India',
      ageMode: 'adult',
      language: 'en',
      avatarRecipe: {
        baseId: 'M-A-01',
        skinToneId: 'tone_06',
        faceShape: 'oval',
        eyeShape: 'round',
        eyeColorId: 'brown',
        hairStyle: 'short_crop',
        hairColorId: 'dark_brown',
        outfitTop: 'tee',
        outfitColorId: 'violet',
        accessory: 'glasses_round',
        petType: 'none',
        petColorId: 'cream',
        backgroundId: 'gradient_violet',
        frameId: 'lime_ring',
        portraitMode: '3d_preset',
        portraitPresetId: 'male_scholar',
      },
      dailyGoalMinutes: 5,
      streakRemindersEnabled: true,
      onboardingComplete: false,
      starterCheckComplete: false,
      inviteCode: generatePersonalInviteCode(),
      referredByCode: '',
      challengeWins: 0,
      challengePlayed: 0,
      soundEnabled: true,
    },
    themeMode: 'LIGHT',
    streak: {
      currentStreak: 1,
      longestStreak: 1,
      completedEpochDays: [],
      completedDateKeys: [],
      lastActiveDateKey: todayKey,
      xp: 25,
      dailyXpHistory: { [todayKey]: 25 },
      gamesPlayed: 0,
      todayTasksCompleted: 0,
      todayAccuracySum: 0,
      todayAccuracyCount: 0,
      widgetPinned: false,
    },
    gameProgress: {
      currentChapterId: CHAPTERS[0].spec.id,
      currentUnitIndex: 0,
      sparks: 15,
      streakFreezes: 0,
      doubleXpUntilMs: null,
      taskRecords: {},
      restoredPages: [],
    },
    resources: {
      hintsRemaining: 3,
      hintRefillAtMs: null,
      heartsRemaining: 5,
      heartRefillAtMs: null,
    },
    inviteRewards: {
      invitedFriendsTimestamps: [],
      unlimitedHintsUntilMs: null,
      unlimitedHeartsUntilMs: null,
    },
    areaProgress: createInitialAreaProgress(),
    reviewEntries: {},
  };
}

function loadState(): PersistedAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const base = createInitialState();
    const todayKey = formatLocalDateKey(new Date());
    const mergedStreak = {
      ...base.streak,
      ...(parsed.streak ?? {}),
      completedDateKeys: parsed.streak?.completedDateKeys ?? [],
      dailyXpHistory: { ...base.streak.dailyXpHistory, ...(parsed.streak?.dailyXpHistory ?? {}) },
    };
    if (mergedStreak.lastActiveDateKey && mergedStreak.lastActiveDateKey !== todayKey) {
      mergedStreak.todayTasksCompleted = 0;
      mergedStreak.todayAccuracySum = 0;
      mergedStreak.todayAccuracyCount = 0;
      mergedStreak.lastActiveDateKey = todayKey;
    } else if (!mergedStreak.lastActiveDateKey) {
      mergedStreak.lastActiveDateKey = todayKey;
    }
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile ?? {}) },
      streak: mergedStreak,
      gameProgress: { ...base.gameProgress, ...(parsed.gameProgress ?? {}) },
      resources: { ...base.resources, ...(parsed.resources ?? {}) },
      inviteRewards: { ...base.inviteRewards, ...(parsed.inviteRewards ?? {}) },
      areaProgress: { ...base.areaProgress, ...(parsed.areaProgress ?? {}) },
      reviewEntries: { ...(parsed.reviewEntries ?? {}) },
    };
  } catch {
    return createInitialState();
  }
}

export default function App() {
  const [appState, setAppState] = useState<PersistedAppState>(loadState);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [activeSession, setActiveSession] = useState<ActiveSessionConfig | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedDrawerCode, setCopiedDrawerCode] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [activeTransition, setActiveTransition] = useState<ActiveTransitionState | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ chapterId: string; unitIndex: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch {
      // Ignore storage quota errors
    }
  }, [appState]);

  useEffect(() => {
    const root = document.documentElement;
    if (appState.themeMode === 'DARK') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [appState.themeMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = appState.profile.language;
    root.dir = isRtlLanguage(appState.profile.language) ? 'rtl' : 'ltr';
  }, [appState.profile.language]);

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setAppState((prev) => {
        const { hintsRemaining, hintRefillAtMs, heartsRemaining, heartRefillAtMs } = prev.resources;
        const shouldRefillHints =
          hintsRemaining < 3 && hintRefillAtMs !== null && now >= hintRefillAtMs;
        const shouldRefillHearts =
          heartsRemaining < 5 && heartRefillAtMs !== null && now >= heartRefillAtMs;

        if (!shouldRefillHints && !shouldRefillHearts) return prev;
        return {
          ...prev,
          resources: {
            hintsRemaining: shouldRefillHints ? 3 : hintsRemaining,
            hintRefillAtMs: shouldRefillHints ? null : hintRefillAtMs,
            heartsRemaining: shouldRefillHearts ? 5 : heartsRemaining,
            heartRefillAtMs: shouldRefillHearts ? null : heartRefillAtMs,
          },
        };
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const effAge = effectiveAgeMode(appState.profile.ageMode);
  const copy = getCopyDeck(appState.profile.language);

  const unlimitedHintsActive =
    appState.inviteRewards.unlimitedHintsUntilMs !== null &&
    nowMs < appState.inviteRewards.unlimitedHintsUntilMs;
  const unlimitedHeartsActive =
    appState.inviteRewards.unlimitedHeartsUntilMs !== null &&
    nowMs < appState.inviteRewards.unlimitedHeartsUntilMs;
  const doubleXpActive =
    appState.gameProgress.doubleXpUntilMs !== null &&
    nowMs < appState.gameProgress.doubleXpUntilMs;

  const viewedChapterId = previewTarget?.chapterId ?? appState.gameProgress.currentChapterId;
  const currentChapter =
    CHAPTERS.find((c) => c.spec.id === viewedChapterId) ?? CHAPTERS[0];
  const chapterBg =
    appState.themeMode === 'DARK'
      ? currentChapter.spec.gradientBgDark
      : currentChapter.spec.gradientBgLight;

  const handleFinishTransition = useCallback(() => {
    setActiveTransition(null);
  }, []);

  const triggerChapterOrUnitTransition = (
    targetChapterId: string,
    targetUnitIndex: number
  ) => {
    const curChapter =
      CHAPTERS.find((c) => c.spec.id === viewedChapterId) ?? CHAPTERS[0];
    const curUnitIdx = Math.max(
      0,
      Math.min(curChapter.units.length - 1, appState.gameProgress.currentUnitIndex)
    );
    const curUnit = curChapter.units[curUnitIdx] ?? curChapter.units[0];

    const destChapter = CHAPTERS.find((c) => c.spec.id === targetChapterId) ?? CHAPTERS[0];
    const safeDestUnitIdx = Math.max(0, Math.min(destChapter.units.length - 1, targetUnitIndex));
    const destUnit = destChapter.units[safeDestUnitIdx] ?? destChapter.units[0];

    const commit = () => {
      setPreviewTarget(null);
      setAppState((prev) => ({
        ...prev,
        gameProgress: {
          ...prev.gameProgress,
          currentChapterId: targetChapterId,
          currentUnitIndex: safeDestUnitIdx,
        },
      }));
    };

    const uid = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    if (targetChapterId !== curChapter.spec.id) {
      setActiveTransition({
        id: uid,
        kind: 'CHAPTER_CLOUD_WIPE',
        fromTitle: curChapter.spec.title,
        toTitle: destChapter.spec.title,
        planetName: destChapter.spec.planetName,
        toEmoji: destChapter.spec.guideEmoji,
        accentColorHex: destChapter.spec.accentColorHex,
        onCommit: commit,
      });
    } else if (safeDestUnitIdx !== curUnitIdx) {
      setActiveTransition({
        id: uid,
        kind: 'UNIT_AVATAR_JUMP',
        fromUnitLabel: `Unit ${curUnit.indexInChapter + 1}: ${curUnit.title}`,
        fromEmoji: curUnit.emoji,
        toUnitLabel: `Unit ${destUnit.indexInChapter + 1}: ${destUnit.title}`,
        toEmoji: destUnit.emoji,
        accentColorHex: destChapter.spec.accentColorHex,
        onCommit: commit,
      });
    } else {
      commit();
    }
  };

  const handleApplyInviteCode = (code: string) => {
    setAppState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        referredByCode: code,
      },
    }));
  };

  const handleSimulateFriendJoin = () => {
    const now = Date.now();
    setAppState((prev) => {
      const nextTimestamps = [...prev.inviteRewards.invitedFriendsTimestamps, now];
      const oneWeekAgo = now - ONE_WEEK_MS;
      const weeklyCount = nextTimestamps.filter((t) => t >= oneWeekAgo).length;

      let nextHintsUntil = prev.inviteRewards.unlimitedHintsUntilMs;
      let nextHeartsUntil = prev.inviteRewards.unlimitedHeartsUntilMs;

      if (nextTimestamps.length >= 1) {
        nextHintsUntil = Math.max(nextHintsUntil ?? 0, now + ONE_DAY_MS);
      }
      if (weeklyCount >= 5) {
        nextHintsUntil = Math.max(nextHintsUntil ?? 0, now + THREE_DAYS_MS);
        nextHeartsUntil = Math.max(nextHeartsUntil ?? 0, now + THREE_DAYS_MS);
      }

      return {
        ...prev,
        inviteRewards: {
          invitedFriendsTimestamps: nextTimestamps,
          unlimitedHintsUntilMs: nextHintsUntil,
          unlimitedHeartsUntilMs: nextHeartsUntil,
        },
      };
    });
  };

  const handleConsumeHint = (): boolean => {
    if (unlimitedHintsActive) return true;
    if (appState.resources.hintsRemaining <= 0) return false;
    const now = Date.now();
    setAppState((prev) => {
      if (prev.resources.hintsRemaining <= 0) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          hintsRemaining: prev.resources.hintsRemaining - 1,
          hintRefillAtMs: prev.resources.hintRefillAtMs ?? now + HINT_REFILL_MS,
        },
      };
    });
    return true;
  };

  const handleConsumeHeart = () => {
    if (unlimitedHeartsActive) return;
    const now = Date.now();
    setAppState((prev) => {
      if (prev.resources.heartsRemaining <= 0) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          heartsRemaining: prev.resources.heartsRemaining - 1,
          heartRefillAtMs: prev.resources.heartRefillAtMs ?? now + HEART_REFILL_MS,
        },
      };
    });
  };

  const launchSession = (params: {
    mode: ActiveSessionConfig['mode'];
    title: string;
    count: number;
    focusArea?: CognitiveAreaId;
    difficulty?: number;
    isDailySpecial?: boolean;
    taskId?: string;
    taskType?: BlueprintTask['type'];
    worldId?: string;
    worldTitle?: string;
    unitTitle?: string;
    taskTip?: string;
    competitionRoom?: CompetitionRoom;
  }) => {
    const seed = Math.floor(Date.now() % 1000000);
    const { questions, beatLabels } = buildSessionQuestions({
      count: params.count,
      seed,
      ageMode: effAge,
      language: appState.profile.language,
      focusArea: params.focusArea,
      difficulty: params.difficulty,
    });
    setActiveSession({
      mode: params.mode,
      title: params.title,
      questions,
      beatLabels,
      isDailySpecial: params.isDailySpecial,
      taskId: params.taskId,
      taskType: params.taskType,
      worldId: params.worldId,
      worldTitle: params.worldTitle,
      unitTitle: params.unitTitle,
      taskTip: params.taskTip,
      competitionRoom: params.competitionRoom,
    });
  };

  const handleBuyPowerUp = (item: 'double_xp' | 'streak_freeze' | 'heart_refill') => {
    const now = Date.now();
    setAppState((prev) => {
      if (item === 'double_xp') {
        if (prev.gameProgress.sparks < 15) return prev;
        return {
          ...prev,
          gameProgress: {
            ...prev.gameProgress,
            sparks: prev.gameProgress.sparks - 15,
            doubleXpUntilMs: Math.max(prev.gameProgress.doubleXpUntilMs ?? 0, now) + FIFTEEN_MIN_MS,
          },
        };
      }
      if (item === 'streak_freeze') {
        if (prev.gameProgress.sparks < 20 || prev.gameProgress.streakFreezes >= 2) return prev;
        return {
          ...prev,
          gameProgress: {
            ...prev.gameProgress,
            sparks: prev.gameProgress.sparks - 20,
            streakFreezes: prev.gameProgress.streakFreezes + 1,
          },
        };
      }
      if (prev.gameProgress.sparks < 10 || prev.resources.heartsRemaining >= 5) return prev;
      const nextHearts = Math.min(5, prev.resources.heartsRemaining + 1);
      return {
        ...prev,
        gameProgress: {
          ...prev.gameProgress,
          sparks: prev.gameProgress.sparks - 10,
        },
        resources: {
          ...prev.resources,
          heartsRemaining: nextHearts,
          heartRefillAtMs: nextHearts >= 5 ? null : prev.resources.heartRefillAtMs,
        },
      };
    });
  };

  const launchMistakeReview = () => {
    const today = currentEpochDay();
    const dueList = Object.values(appState.reviewEntries).filter(
      (r) => r.missesLast14Days > 0 || r.nextReviewEpochDay <= today
    );
    const focusArea = dueList[0]?.area;
    launchSession({
      mode: 'MISTAKE_REVIEW',
      title: 'Mistake Tune-Up',
      count: 5,
      focusArea,
      worldTitle: currentChapter.spec.title,
      taskTip: 'Smart Review targets patterns you missed earlier to lock them in!',
    });
  };

  const handleCompleteSession = (payload: SessionCompletionPayload) => {
    const today = currentEpochDay();
    const todayKey = formatLocalDateKey(new Date());
    const now = Date.now();
    setAppState((prev) => {
      const nextAreas = { ...prev.areaProgress };
      const nextReview = { ...prev.reviewEntries };

      for (const out of payload.outcomes) {
        const area = out.item.area;
        const cur = nextAreas[area];
        const nextRating = updateAreaElo(
          cur.rating,
          cur.totalAttempts,
          out.item.itemRating,
          out.correct,
          out.item.options.length,
          area,
          out.timeTakenMs
        );
        nextAreas[area] = {
          ...cur,
          rating: nextRating,
          totalAttempts: cur.totalAttempts + 1,
          recentResults: [...cur.recentResults.slice(-19), out.correct],
          historyRatings: [...cur.historyRatings, nextRating],
        };

        nextReview[out.item.variantGroup] = updateReviewEntry(
          nextReview[out.item.variantGroup],
          out.item.variantGroup,
          area,
          out.correct,
          out.hintsUsed > 0,
          today
        );
      }

      const nextRecords = { ...prev.gameProgress.taskRecords };
      const nextRestored = new Set(prev.gameProgress.restoredPages);
      const totalQ = Math.max(1, payload.config.questions.length);
      const accPct = Math.round((payload.correctCount / totalQ) * 100);

      if (payload.config.taskId) {
        const old = nextRecords[payload.config.taskId];
        nextRecords[payload.config.taskId] = {
          taskId: payload.config.taskId,
          stars: Math.max(old?.stars ?? 0, payload.starsEarned),
          bestAccuracyPct: Math.max(old?.bestAccuracyPct ?? 0, accPct),
          playCount: (old?.playCount ?? 0) + 1,
        };
        if (payload.config.taskType === 'GUARDIAN' && payload.config.worldId) {
          nextRestored.add(payload.config.worldId);
        }
      }

      // Sequential auto-advance to next unlocked unit or next chapter theme
      let nextChapterId = prev.gameProgress.currentChapterId;
      let nextUnitIndex = prev.gameProgress.currentUnitIndex;
      const curChIdx = Math.max(
        0,
        CHAPTERS.findIndex((c) => c.spec.id === nextChapterId)
      );
      const curCh = CHAPTERS[curChIdx];
      if (curCh) {
        const curUnit = curCh.units[nextUnitIndex];
        if (
          curUnit &&
          isUnitCompleted(curUnit, nextRecords) &&
          nextUnitIndex < curCh.units.length - 1
        ) {
          nextUnitIndex += 1;
        }
        if (isChapterCompleted(curCh, nextRecords) && curChIdx < CHAPTERS.length - 1) {
          nextChapterId = CHAPTERS[curChIdx + 1].spec.id;
          nextUnitIndex = 0;
        }
      }

      const completedDays = prev.streak.completedEpochDays.includes(today)
        ? prev.streak.completedEpochDays
        : [...prev.streak.completedEpochDays, today];

      const prevDateKeys = prev.streak.completedDateKeys ?? [];
      const completedDateKeys = prevDateKeys.includes(todayKey)
        ? prevDateKeys
        : [...prevDateKeys, todayKey];

      const lastDay =
        prev.streak.completedEpochDays.length > 0
          ? prev.streak.completedEpochDays[prev.streak.completedEpochDays.length - 1]
          : today;
      const missedDays = today - lastDay;
      let nextFreezes = prev.gameProgress.streakFreezes;
      let nextStreak = prev.streak.currentStreak;
      if (prev.streak.completedEpochDays.length === 0) {
        nextStreak = 1;
      } else if (!prev.streak.completedEpochDays.includes(today)) {
        if (missedDays <= 1) {
          nextStreak = prev.streak.currentStreak + 1;
        } else if (missedDays === 2 && nextFreezes > 0) {
          nextFreezes -= 1;
          nextStreak = prev.streak.currentStreak + 1;
        } else if (missedDays > 1) {
          nextStreak = 1;
        }
      }

      const isComp = payload.config.mode === 'COMPETITION';
      const prevDailyXp = prev.streak.dailyXpHistory?.[todayKey] ?? 0;
      const nextDoubleUntil = payload.unlockedDoubleXp
        ? Math.max(prev.gameProgress.doubleXpUntilMs ?? 0, now) + FIFTEEN_MIN_MS
        : prev.gameProgress.doubleXpUntilMs;

      const prevChIdx = Math.max(
        0,
        CHAPTERS.findIndex((c) => c.spec.id === prev.gameProgress.currentChapterId)
      );
      const prevUnitIdx = prev.gameProgress.currentUnitIndex;
      const autoId = `auto_${Date.now()}`;
      if (nextChapterId !== prev.gameProgress.currentChapterId) {
        const destCh = CHAPTERS.find((c) => c.spec.id === nextChapterId) ?? CHAPTERS[0];
        const prevCh = CHAPTERS[prevChIdx] ?? CHAPTERS[0];
        setTimeout(() => {
          setActiveTransition({
            id: autoId,
            kind: 'CHAPTER_CLOUD_WIPE',
            fromTitle: prevCh.spec.title,
            toTitle: destCh.spec.title,
            planetName: destCh.spec.planetName,
            toEmoji: destCh.spec.guideEmoji,
            accentColorHex: destCh.spec.accentColorHex,
            onCommit: () => {},
          });
        }, 80);
      } else if (nextUnitIndex !== prevUnitIdx && curCh) {
        const prevU = curCh.units[prevUnitIdx] ?? curCh.units[0];
        const destU = curCh.units[nextUnitIndex] ?? curCh.units[0];
        setTimeout(() => {
          setActiveTransition({
            id: autoId,
            kind: 'UNIT_AVATAR_JUMP',
            fromUnitLabel: `Unit ${prevU.indexInChapter + 1}: ${prevU.title}`,
            fromEmoji: prevU.emoji,
            toUnitLabel: `Unit ${destU.indexInChapter + 1}: ${destU.title}`,
            toEmoji: destU.emoji,
            accentColorHex: curCh.spec.accentColorHex,
            onCommit: () => {},
          });
        }, 80);
      }

      return {
        ...prev,
        profile: {
          ...prev.profile,
          challengePlayed: prev.profile.challengePlayed + (isComp ? 1 : 0),
          challengeWins: prev.profile.challengeWins + (isComp && payload.wonCompetition ? 1 : 0),
        },
        areaProgress: nextAreas,
        reviewEntries: nextReview,
        streak: {
          ...prev.streak,
          currentStreak: nextStreak,
          longestStreak: Math.max(prev.streak.longestStreak, nextStreak),
          completedEpochDays: completedDays,
          completedDateKeys,
          lastActiveDateKey: todayKey,
          xp: prev.streak.xp + payload.xpEarned,
          dailyXpHistory: {
            ...(prev.streak.dailyXpHistory ?? {}),
            [todayKey]: prevDailyXp + payload.xpEarned,
          },
          dailySpecialCompletedDate: payload.config.isDailySpecial
            ? todayKey
            : prev.streak.dailySpecialCompletedDate,
          gamesPlayed: prev.streak.gamesPlayed + 1,
          todayTasksCompleted: prev.streak.todayTasksCompleted + 1,
          todayAccuracySum: prev.streak.todayAccuracySum + accPct,
          todayAccuracyCount: prev.streak.todayAccuracyCount + 1,
        },
        gameProgress: {
          ...prev.gameProgress,
          currentChapterId: nextChapterId,
          currentUnitIndex: nextUnitIndex,
          sparks: prev.gameProgress.sparks + payload.sparksEarned,
          streakFreezes: nextFreezes,
          doubleXpUntilMs: nextDoubleUntil,
          taskRecords: nextRecords,
          restoredPages: Array.from(nextRestored),
        },
      };
    });
    setActiveSession(null);
  };

  const iqTelemetry = computeCalibratedIqTelemetry(
    appState.areaProgress,
    appState.streak.completedEpochDays.length
  );
  const iqIndex = iqTelemetry.displayedIq;
  const knowledgeLevel = iqTelemetry.knowledgeLevel;
  const calibrationLabel = iqTelemetry.isExact
    ? 'Exact 7-Day Calibrated IQ'
    : `Calibrating Day ${iqTelemetry.calibrationDay}/7 (±${iqTelemetry.margin})`;
  const tasksCompleted = Object.values(appState.gameProgress.taskRecords).filter(
    (r) => r.playCount > 0
  ).length;

  if (activeSession) {
    return (
      <SessionScreen
        config={activeSession}
        language={appState.profile.language}
        nickname={appState.profile.nickname}
        avatarRecipe={appState.profile.avatarRecipe}
        streakDays={appState.streak.currentStreak}
        inviteCode={appState.profile.inviteCode}
        iqIndex={iqIndex}
        knowledgeLevel={knowledgeLevel}
        tasksCompleted={tasksCompleted}
        calibrationLabel={calibrationLabel}
        topSkill={iqTelemetry.topSkillTitle}
        percentileLabel={iqTelemetry.topPercentileLabel}
        resources={appState.resources}
        unlimitedHintsActive={unlimitedHintsActive}
        unlimitedHeartsActive={unlimitedHeartsActive}
        doubleXpActive={doubleXpActive}
        onConsumeHint={handleConsumeHint}
        onConsumeHeart={handleConsumeHeart}
        onFinish={handleCompleteSession}
        onExit={() => setActiveSession(null)}
      />
    );
  }

  if (!appState.profile.onboardingComplete) {
    return (
      <OnboardingFlow
        profile={appState.profile}
        onUpdateProfile={(patch) =>
          setAppState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
        }
        onApplyInviteCode={handleApplyInviteCode}
        onComplete={() => setActiveTab('home')}
      />
    );
  }

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: copy.navHome, icon: <Home className="w-4 h-4" /> },
    { id: 'growth', label: copy.navGrowth, icon: <Activity className="w-4 h-4" /> },
    { id: 'friends', label: copy.navFriends, icon: <Users className="w-4 h-4" /> },
    { id: 'me', label: copy.navMe, icon: <User className="w-4 h-4" /> },
  ];

  const level = Math.floor(appState.streak.xp / 60) + 1;
  const flag = getCountryFlag(appState.profile.country);
  const todayEp = currentEpochDay();
  const dueReviewCount = Object.values(appState.reviewEntries).filter(
    (r) => r.missesLast14Days > 0 || r.nextReviewEpochDay <= todayEp
  ).length;

  let weeklyXp = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = formatLocalDateKey(d);
    weeklyXp += appState.streak.dailyXpHistory?.[k] ?? (i === 0 ? appState.streak.xp : 0);
  }

  return (
    <div
      className="min-h-[100dvh] text-[var(--kq-text)] pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-8 transition-colors"
      style={activeTab === 'home' ? { background: chapterBg } : { backgroundColor: 'var(--kq-bg)' }}
    >
      {/* Slide-out Left Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 sm:w-80 max-w-[85vw] h-full bg-[var(--kq-surface)] border-r border-[var(--kq-border)] p-4 sm:p-5 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-lg text-[#5C11ED] dark:text-[#CEF818]">
                  KnowIQ
                </span>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--kq-muted)] hover:bg-[var(--kq-surface-tint)]"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center gap-3">
                <AvatarPortrait
                  recipe={appState.profile.avatarRecipe}
                  size={52}
                  roundedSquare
                  xp={appState.streak.xp}
                  showLevelBadge
                />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[var(--kq-text)] truncate">
                    {appState.profile.nickname}
                  </p>
                  <p className="text-xs text-[var(--kq-muted)] truncate">
                    {flag} {appState.profile.country} · Lv.{level}
                  </p>
                  <p className="text-[11px] font-bold text-[#5C11ED] dark:text-[#CEF818] truncate">
                    Ch.{currentChapter.spec.number} {currentChapter.spec.title}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <div className="p-2.5 rounded-xl bg-[var(--kq-surface-tint)]">
                  <p className="text-sm tabular-nums">⚡ {appState.streak.xp}</p>
                  <p className="text-[11px] text-[var(--kq-muted)]">{copy.xpLabel}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--kq-surface-tint)]">
                  <p className="text-sm tabular-nums">🔥 {appState.streak.currentStreak}d</p>
                  <p className="text-[11px] text-[var(--kq-muted)]">{copy.streakLabel}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--kq-surface-tint)]">
                  <p className="text-sm tabular-nums text-rose-500">
                    ♥ {unlimitedHeartsActive ? '∞' : `${appState.resources.heartsRemaining}/5`}
                  </p>
                  <p className="text-[11px] text-[var(--kq-muted)]">
                    {unlimitedHeartsActive
                      ? copy.activeLabel
                      : appState.resources.heartsRemaining < 5
                        ? formatCountdown(appState.resources.heartRefillAtMs, nowMs)
                        : '5h'}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--kq-surface-tint)]">
                  <p className="text-sm tabular-nums text-[#FFB020]">
                    💡 {unlimitedHintsActive ? '∞' : `${appState.resources.hintsRemaining}/3`}
                  </p>
                  <p className="text-[11px] text-[var(--kq-muted)]">
                    {unlimitedHintsActive
                      ? copy.activeLabel
                      : appState.resources.hintsRemaining < 3
                        ? formatCountdown(appState.resources.hintRefillAtMs, nowMs)
                        : '6h'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] space-y-2">
                <p className="text-xs font-bold text-[var(--kq-muted)]">{copy.displayTheme}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setAppState((p) => ({ ...p, themeMode: 'LIGHT' }))}
                    className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${
                      appState.themeMode === 'LIGHT'
                        ? 'border-[#5C11ED] bg-[#5C11ED] text-white'
                        : 'border-[var(--kq-border)] text-[var(--kq-text)]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" /> {copy.whiteMode}
                  </button>
                  <button
                    onClick={() => setAppState((p) => ({ ...p, themeMode: 'DARK' }))}
                    className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${
                      appState.themeMode === 'DARK'
                        ? 'border-[#5C11ED] bg-[#5C11ED] text-white'
                        : 'border-[var(--kq-border)] text-[var(--kq-text)]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" /> {copy.darkMode}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-[var(--kq-muted)]">{copy.inviteCodeLabel}</p>
                  <p className="text-sm font-bold tabular-nums">{appState.profile.inviteCode}</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(appState.profile.inviteCode);
                    setCopiedDrawerCode(true);
                    setTimeout(() => setCopiedDrawerCode(false), 1500);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#5C11ED] text-white text-xs font-bold flex items-center gap-1"
                >
                  {copiedDrawerCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedDrawerCode ? copy.copiedLabel : copy.copyLabel}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--kq-border)] space-y-1.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setDrawerOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-left text-sm font-bold flex items-center gap-2.5 ${
                    activeTab === item.id
                      ? 'bg-[#5C11ED] text-white'
                      : 'text-[var(--kq-text)] hover:bg-[var(--kq-surface-tint)]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Compact Old-Mobile-Friendly Top Bar (No Voice Mute Button) */}
      <header className="sticky top-0 z-30 border-b border-[var(--kq-border)] bg-[var(--kq-surface)]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--kq-text)] hover:bg-[var(--kq-surface-tint)]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-1.5 text-base sm:text-xl font-display font-bold tracking-tight text-[var(--kq-text)] whitespace-nowrap"
            >
              <img
                src="/assets/knowiq/knowiq_logo.png"
                alt="KnowIQ"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-[#5C11ED]/30"
              />
              <span>KnowIQ</span>
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-bold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === item.id
                    ? 'border-[#5C11ED] text-[#5C11ED] dark:text-[#CEF818] dark:border-[#CEF818]'
                    : 'border-transparent text-[var(--kq-muted)] hover:text-[var(--kq-text)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm font-bold tabular-nums">
              <span className="flex items-center gap-0.5 text-[#5C11ED] dark:text-[#CEF818]">
                <Zap className="w-4 h-4 fill-current" />
                {appState.streak.xp}
              </span>
              <span className="flex items-center gap-0.5 text-[var(--kq-text)]">
                <Flame className="w-4 h-4 text-[#FFB020] fill-[#FFB020]" />
                {appState.streak.currentStreak}
              </span>
              <span className="flex items-center gap-0.5 text-rose-500">
                <Heart className="w-4 h-4 fill-rose-500" />
                {unlimitedHeartsActive ? '∞' : appState.resources.heartsRemaining}
              </span>
              <span className="hidden sm:flex items-center gap-1 text-[#FFB020]">
                <Lightbulb className="w-4 h-4" />
                {unlimitedHintsActive ? '∞' : `${appState.resources.hintsRemaining}/3`}
              </span>
            </div>

            <button
              onClick={() =>
                setAppState((prev) => ({
                  ...prev,
                  themeMode: prev.themeMode === 'DARK' ? 'LIGHT' : 'DARK',
                }))
              }
              className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--kq-border)] flex items-center justify-center text-[var(--kq-text)] hover:bg-[var(--kq-surface-tint)]"
              aria-label="Toggle Dark or White Mode"
            >
              {appState.themeMode === 'DARK' ? (
                <Sun className="w-4 h-4 text-[#CEF818]" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('me')}
              className="rounded-xl p-0.5 hover:opacity-90 transition-opacity"
              aria-label="Open profile"
            >
              <AvatarPortrait
                recipe={appState.profile.avatarRecipe}
                size={32}
                roundedSquare
                xp={appState.streak.xp}
              />
            </button>
          </div>
        </div>
      </header>

      {activeTransition && (
        <TransitionOverlay
          transition={activeTransition}
          avatarRecipe={appState.profile.avatarRecipe}
          xp={appState.streak.xp}
          onFinish={handleFinishTransition}
        />
      )}

      <main className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-7">
        {activeTab === 'home' && (
          <WorldMapScreen
            nickname={appState.profile.nickname}
            language={appState.profile.language}
            themeMode={appState.themeMode}
            streak={appState.streak}
            gameProgress={appState.gameProgress}
            previewTarget={previewTarget}
            resources={appState.resources}
            unlimitedHintsActive={unlimitedHintsActive}
            unlimitedHeartsActive={unlimitedHeartsActive}
            doubleXpActive={doubleXpActive}
            dueReviewCount={dueReviewCount}
            onSelectChapterUnit={(chapterId, unitIndex) =>
              triggerChapterOrUnitTransition(chapterId, unitIndex)
            }
            onExitPreview={() =>
              triggerChapterOrUnitTransition(
                appState.gameProgress.currentChapterId,
                appState.gameProgress.currentUnitIndex
              )
            }
            onStartTask={(chapter: BlueprintChapter, task: BlueprintTask, unitTitle: string) =>
              launchSession({
                mode: 'WORLD_TASK',
                title: task.skin,
                count: task.questionCount13Plus,
                focusArea: task.focusArea,
                difficulty: task.baseDifficulty,
                taskId: task.id,
                taskType: task.type,
                worldId: chapter.spec.id,
                worldTitle: chapter.spec.title,
                unitTitle,
                taskTip: `Fun Fact (${chapter.spec.title}): ${task.funFactText}`,
              })
            }
            onStartDailyChallenge={() =>
              launchSession({
                mode: 'DAILY',
                title: 'Daily Orbit Boost',
                count: 5,
                worldId: currentChapter.spec.id,
                worldTitle: currentChapter.spec.title,
                taskTip: 'Daily Blitz: Answer fast & accurately for extra Speed XP!',
              })
            }
            onStartDailySpecial={() =>
              launchSession({
                mode: 'DAILY',
                isDailySpecial: true,
                title: `${currentChapter.spec.title} Daily Special`,
                count: 5,
                focusArea: currentChapter.spec.mainArea,
                taskType: 'MYSTERY',
                worldId: currentChapter.spec.id,
                worldTitle: currentChapter.spec.title,
                taskTip: "Today's Special Task: 1 fresh daily challenge for bonus XP & Sparks!",
              })
            }
            onStartMistakeReview={launchMistakeReview}
            onBuyPowerUp={handleBuyPowerUp}
            onTogglePinWidget={() =>
              setAppState((prev) => ({
                ...prev,
                streak: { ...prev.streak, widgetPinned: !prev.streak.widgetPinned },
              }))
            }
          />
        )}

        {activeTab === 'growth' && (
          <GrowthScreen
            language={appState.profile.language}
            nickname={appState.profile.nickname}
            avatarRecipe={appState.profile.avatarRecipe}
            inviteCode={appState.profile.inviteCode}
            chapterTitle={currentChapter.spec.title}
            tasksCompleted={tasksCompleted}
            streak={appState.streak}
            areaProgress={appState.areaProgress}
            onOpenMonthlyCheck={() =>
              launchSession({
                mode: 'STARTER',
                title: 'Monthly 13-Parameter Check',
                count: 13,
                worldTitle: currentChapter.spec.title,
              })
            }
          />
        )}

        {activeTab === 'friends' && (
          <FriendsScreen
            profile={appState.profile}
            weeklyXp={weeklyXp}
            totalXp={appState.streak.xp}
            streakDays={appState.streak.currentStreak}
            iqIndex={iqIndex}
            knowledgeLevel={knowledgeLevel}
            tasksCompleted={tasksCompleted}
            calibrationLabel={calibrationLabel}
            topSkill={iqTelemetry.topSkillTitle}
            percentileLabel={iqTelemetry.topPercentileLabel}
            chapterTitle={currentChapter.spec.title}
            inviteRewards={appState.inviteRewards}
            unlimitedHintsActive={unlimitedHintsActive}
            unlimitedHeartsActive={unlimitedHeartsActive}
            onSimulateFriendJoin={handleSimulateFriendJoin}
            onStartCompetition={(room) =>
              launchSession({
                mode: 'COMPETITION',
                title: room.title,
                count: room.questionCount,
                worldTitle: currentChapter.spec.title,
                competitionRoom: room,
              })
            }
          />
        )}

        {activeTab === 'me' && (
          <MeScreen
            profile={appState.profile}
            themeMode={appState.themeMode}
            streak={appState.streak}
            resources={appState.resources}
            inviteRewards={appState.inviteRewards}
            unlimitedHintsActive={unlimitedHintsActive}
            unlimitedHeartsActive={unlimitedHeartsActive}
            chapterTitle={currentChapter.spec.title}
            onUpdateProfile={(patch) =>
              setAppState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
            }
            onToggleTheme={(mode) => setAppState((prev) => ({ ...prev, themeMode: mode }))}
            onResetAll={() => {
              localStorage.removeItem(STORAGE_KEY);
              setAppState(createInitialState());
              setActiveTab('home');
            }}
          />
        )}
      </main>

      {/* Mobile Bottom 4-Tab Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[var(--kq-surface)]/95 backdrop-blur-md border-t border-[var(--kq-border)] grid grid-cols-4 items-center">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold leading-tight ${
                active ? 'text-[#5C11ED] dark:text-[#CEF818]' : 'text-[var(--kq-muted)]'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
