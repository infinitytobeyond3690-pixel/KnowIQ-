import React, { useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import {
  AppLanguage,
  AreaProgress,
  AvatarRecipe,
  COGNITIVE_AREAS,
  CognitiveAreaId,
  StreakState,
} from '../types/knowiq';
import { getCopyDeck } from '../data/i18n';
import { areaLevelFromRating, computeCalibratedIqTelemetry } from '../engine/eloEngine';
import { AvatarPortrait } from '../components/AvatarRenderer';
import { ShareStoryModal } from '../components/ShareStoryModal';

type WindowFilter = 'Daily' | 'Weekly' | 'Monthly' | 'Annual';

export function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const GrowthScreen: React.FC<{
  language: AppLanguage;
  nickname: string;
  avatarRecipe: AvatarRecipe;
  inviteCode: string;
  chapterTitle: string;
  tasksCompleted?: number;
  streak: StreakState;
  areaProgress: Record<CognitiveAreaId, AreaProgress>;
  onOpenMonthlyCheck: () => void;
}> = ({
  language,
  nickname,
  avatarRecipe,
  inviteCode,
  chapterTitle,
  tasksCompleted,
  streak,
  areaProgress,
  onOpenMonthlyCheck,
}) => {
  const copy = getCopyDeck(language);
  const [viewMode, setViewMode] = useState<'charts' | 'list'>('charts');
  const [windowTab, setWindowTab] = useState<WindowFilter>('Daily');
  const [showShareModal, setShowShareModal] = useState(false);

  const count = COGNITIVE_AREAS.length;
  const cx = 170;
  const cy = 160;
  const maxR = 88;
  const labelR = 122;

  const normalized = COGNITIVE_AREAS.map((area) => {
    const rating = areaProgress[area.id]?.rating ?? 800;
    return Math.max(0.22, Math.min(1, (rating - 700) / 600));
  });

  const polygonPoints = normalized
    .map((val, idx) => {
      const angle = ((idx * 360) / count - 90) * (Math.PI / 180);
      const r = maxR * val;
      return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
    })
    .join(' ');

  const fieldsTried = COGNITIVE_AREAS.filter(
    (a) => (areaProgress[a.id]?.totalAttempts ?? 0) > 0
  ).length;

  const iqTelemetry = computeCalibratedIqTelemetry(
    areaProgress,
    streak.completedEpochDays.length
  );
  const practiceIndex = iqTelemetry.displayedIq;
  const calibrationLabel = iqTelemetry.isExact
    ? 'Exact 7-Day Calibrated IQ'
    : `Calibrating Day ${iqTelemetry.calibrationDay}/7 (±${iqTelemetry.margin})`;

  const sortedAreas = [...COGNITIVE_AREAS].sort(
    (a, b) => (areaProgress[b.id]?.rating ?? 840) - (areaProgress[a.id]?.rating ?? 840)
  );
  const topThree = sortedAreas.slice(0, 3);
  const readyForPractice = [...sortedAreas].reverse().slice(0, 3);

  const avgAcc =
    streak.todayAccuracyCount > 0
      ? `${Math.round(streak.todayAccuracySum / streak.todayAccuracyCount)}%`
      : '—';

  // Build 7-day Daily XP series ending Today
  const dailyXpSeries = useMemo(() => {
    const out: { key: string; label: string; xp: number; isToday: boolean; completedDay: boolean }[] = [];
    const completedSet = new Set(streak.completedDateKeys ?? []);
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = formatLocalDateKey(d);
      const label = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const val =
        streak.dailyXpHistory?.[key] ?? (i === 0 ? streak.xp : 0);
      const middayEpoch = Math.floor(
        new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).getTime() / 86400000
      );
      const completedDay =
        completedSet.has(key) ||
        streak.completedEpochDays.includes(middayEpoch) ||
        (i === 0 && streak.todayTasksCompleted > 0);
      out.push({ key, label, xp: val, isToday: i === 0, completedDay });
    }
    return out;
  }, [streak.dailyXpHistory, streak.xp, streak.completedDateKeys, streak.completedEpochDays, streak.todayTasksCompleted]);

  const maxDailyXp = Math.max(40, ...dailyXpSeries.map((d) => d.xp));

  return (
    <div className="space-y-5">
      {showShareModal && (
        <ShareStoryModal
          nickname={nickname}
          avatarRecipe={avatarRecipe}
          xp={streak.xp}
          streakDays={streak.currentStreak}
          chapterTitle={chapterTitle}
          inviteCode={inviteCode}
          iqIndex={practiceIndex}
          knowledgeLevel={iqTelemetry.knowledgeLevel}
          tasksCompleted={tasksCompleted}
          calibrationLabel={calibrationLabel}
          topSkill={iqTelemetry.topSkillTitle}
          percentileLabel={iqTelemetry.topPercentileLabel}
          language={language}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Top Practice Index Card with 7-Day Calibration & Strongest Skill Highlight */}
      <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <AvatarPortrait recipe={avatarRecipe} size={58} roundedSquare xp={streak.xp} showLevelBadge />
            <div>
              <span className="text-xs font-bold text-[#5C11ED] dark:text-[#CEF818]">
                {copy.starterProfileTitle}
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--kq-text)] tabular-nums">
                {practiceIndex}
                {iqTelemetry.isExact ? ' · Exact IQ' : ` ± ${iqTelemetry.margin}`}
              </h1>
              <p className="text-xs font-semibold text-[var(--kq-muted)]">
                🏅 {copy.strongestLabel}: {iqTelemetry.topSkillTitle} ({iqTelemetry.topPercentileLabel})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenMonthlyCheck}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white text-xs sm:text-sm font-bold"
            >
              {copy.monthlyCheck}
            </button>
            <button
              onClick={() => setShowShareModal(true)}
              className="min-h-[42px] px-3 rounded-xl border border-[var(--kq-border)] text-xs sm:text-sm font-bold text-[var(--kq-text)] flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4" /> {copy.shareBtn}
            </button>
          </div>
        </div>

        {/* 7-Day Exact IQ Calibration Progress */}
        <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[var(--kq-text)]">
              {iqTelemetry.isExact
                ? `✅ ${copy.exactIqUnlocked}`
                : `🎯 ${copy.calibratingLabel} (${iqTelemetry.calibrationDay}/7)`}
            </span>
            <span className="text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
              {Math.round((iqTelemetry.calibrationDay / 7) * 100)}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[var(--kq-surface-tint)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#5C11ED] transition-all duration-300"
              style={{ width: `${Math.round((iqTelemetry.calibrationDay / 7) * 100)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)]">
            <p className="text-lg sm:text-xl font-bold text-[var(--kq-text)] tabular-nums">
              <span className="emoji-3d mr-1">🔥</span>
              {streak.currentStreak}d
            </p>
            <p className="text-xs text-[var(--kq-muted)]">{copy.streakLabel}</p>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)]">
            <p className="text-lg sm:text-xl font-bold text-[var(--kq-text)] tabular-nums">
              <span className="emoji-3d mr-1">🎮</span>
              {streak.gamesPlayed}
            </p>
            <p className="text-xs text-[var(--kq-muted)]">{copy.gamesLabel}</p>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)]">
            <p className="text-lg sm:text-xl font-bold text-[var(--kq-text)] tabular-nums">
              <span className="emoji-3d mr-1">🧭</span>
              {fieldsTried}/{COGNITIVE_AREAS.length}
            </p>
            <p className="text-xs text-[var(--kq-muted)]">{copy.fieldsLabel}</p>
          </div>
        </div>
      </section>

      {/* Daily XP Earned Graph (Last 7 Days) */}
      <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-[var(--kq-text)]">
            <span className="emoji-3d mr-1.5">⚡</span> {copy.dailyXpGraph}
          </h2>
          <span className="text-xs sm:text-sm font-bold text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
            {streak.xp} {copy.xpLabel}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-44 pt-4 px-1">
          {dailyXpSeries.map((day) => {
            const pct = Math.max(8, Math.round((day.xp / maxDailyXp) * 100));
            return (
              <div key={day.key} className="flex flex-col items-center justify-end h-full gap-1">
                <span className="text-xs font-bold text-[var(--kq-text)] tabular-nums flex items-center gap-0.5">
                  {day.completedDay && <span className="emoji-3d text-xs">🔥</span>}
                  {day.xp > 0 ? `+${day.xp}` : '0'}
                </span>
                <div className="w-full max-w-[34px] flex-1 flex items-end bg-[var(--kq-surface-tint)] rounded-xl overflow-hidden">
                  <div
                    className={`w-full rounded-xl transition-all duration-300 ${
                      day.completedDay
                        ? 'bg-gradient-to-t from-[#FF6B00] to-[#FFB020]'
                        : day.isToday
                          ? 'bg-gradient-to-t from-[#5C11ED] to-[#B455FC]'
                          : 'bg-[#5C11ED]/65'
                    }`}
                    style={{ height: `${day.xp > 0 ? pct : 6}%` }}
                  />
                </div>
                <span
                  className={`text-xs font-bold truncate ${
                    day.completedDay
                      ? 'text-[#FF6B00] dark:text-[#CEF818]'
                      : day.isToday
                        ? 'text-[#5C11ED] dark:text-[#CEF818]'
                        : 'text-[var(--kq-muted)]'
                  }`}
                >
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--kq-text)]">{copy.skillScores}</h2>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)]">
              {(['charts', 'list'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold capitalize ${
                    viewMode === m ? 'bg-[#5C11ED] text-white' : 'text-[var(--kq-muted)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {viewMode === 'charts' ? (
            <div className="flex justify-center">
              <svg viewBox="0 0 340 320" className="w-full max-w-[330px]">
                {[1, 2, 3, 4].map((ring) => {
                  const rr = (maxR * ring) / 4;
                  const pts = COGNITIVE_AREAS.map((_, idx) => {
                    const angle = ((idx * 360) / count - 90) * (Math.PI / 180);
                    return `${(cx + rr * Math.cos(angle)).toFixed(1)},${(cy + rr * Math.sin(angle)).toFixed(1)}`;
                  }).join(' ');
                  return (
                    <polygon key={ring} points={pts} fill="none" stroke="var(--kq-border)" strokeWidth="1.2" />
                  );
                })}
                {COGNITIVE_AREAS.map((area, idx) => {
                  const angle = ((idx * 360) / count - 90) * (Math.PI / 180);
                  const x2 = cx + maxR * Math.cos(angle);
                  const y2 = cy + maxR * Math.sin(angle);
                  const lx = cx + labelR * Math.cos(angle);
                  const ly = cy + labelR * Math.sin(angle);
                  return (
                    <g key={area.id}>
                      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--kq-border)" strokeWidth="1" />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fill="var(--kq-text)"
                        fontSize="9.5"
                        fontWeight="700"
                      >
                        {area.shortTitle}
                      </text>
                    </g>
                  );
                })}
                <polygon
                  points={polygonPoints}
                  fill="#5C11ED"
                  fillOpacity={0.22}
                  stroke="#5C11ED"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
          ) : (
            <div className="space-y-2">
              {COGNITIVE_AREAS.map((area) => {
                const p = areaProgress[area.id];
                const lvl = areaLevelFromRating(p?.rating ?? 840);
                return (
                  <div
                    key={area.id}
                    className="p-3 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between text-sm font-bold"
                  >
                    <span className="text-[var(--kq-text)]">{area.title}</span>
                    <span className="text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
                      L{lvl} · {Math.round((p?.rating ?? 840) / 8.4)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 space-y-4">
          <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-4">
            <h2 className="text-lg font-bold text-[var(--kq-text)]">{copy.growthOverview}</h2>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)]">
              {(['Daily', 'Weekly', 'Monthly', 'Annual'] as WindowFilter[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setWindowTab(tab)}
                  className={`py-1.5 rounded-lg text-[11px] sm:text-xs font-bold ${
                    windowTab === tab ? 'bg-[#5C11ED] text-white' : 'text-[var(--kq-muted)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-[var(--kq-bg)]">
                <p className="text-lg font-bold text-[var(--kq-text)] tabular-nums">
                  {streak.todayTasksCompleted}
                </p>
                <p className="text-[11px] text-[var(--kq-muted)]">{copy.tasksLabel}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--kq-bg)]">
                <p className="text-lg font-bold text-[var(--kq-text)] tabular-nums">{streak.xp}</p>
                <p className="text-[11px] text-[var(--kq-muted)]">{copy.xpLabel}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--kq-bg)]">
                <p className="text-lg font-bold text-[var(--kq-text)] tabular-nums">{avgAcc}</p>
                <p className="text-[11px] text-[var(--kq-muted)]">{copy.accuracyLabel}</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-2.5">
            <h3 className="text-base font-bold text-[var(--kq-text)]">
              <span className="emoji-3d mr-1">🏅</span> {copy.top3Skills}
            </h3>
            {topThree.map((area, idx) => (
              <div
                key={area.id}
                className="px-3.5 py-2.5 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between text-sm font-bold"
              >
                <span className="text-[var(--kq-text)]">
                  #{idx + 1} {area.shortTitle}
                </span>
                <span className="text-xs text-[var(--kq-muted)] tabular-nums">
                  {Math.round((areaProgress[area.id]?.rating ?? 840) / 8.4)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-5 space-y-2.5">
            <h3 className="text-base font-bold text-[var(--kq-text)]">
              <span className="emoji-3d mr-1">🎯</span> {copy.readyForPractice}
            </h3>
            {readyForPractice.map((area) => {
              const attempts = areaProgress[area.id]?.totalAttempts ?? 0;
              return (
                <div
                  key={area.id}
                  className="px-3.5 py-2.5 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between text-sm font-bold"
                >
                  <span className="text-[var(--kq-text)]">{area.shortTitle}</span>
                  <span className="text-xs text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
                    {attempts === 0 ? 'New' : `${attempts}`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Share Badge Card */}
      <section className="rounded-3xl bg-gradient-to-r from-[#2D186B] to-[#4C24B8] text-white p-4 sm:p-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#CEF818]">{copy.myScorecard}</p>
          <p className="text-base sm:text-lg font-bold tabular-nums">
            🔥 {streak.currentStreak}d · ⚡ {streak.xp} {copy.xpLabel}
          </p>
        </div>
        <button
          onClick={() => setShowShareModal(true)}
          className="min-h-[44px] px-5 rounded-2xl bg-[#CEF818] text-[#1E0B5C] font-bold text-sm flex items-center gap-2 shrink-0"
        >
          <Share2 className="w-4 h-4" /> {copy.shareBtn}
        </button>
      </section>
    </div>
  );
};
