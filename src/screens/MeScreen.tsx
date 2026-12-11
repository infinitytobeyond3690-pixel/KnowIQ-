import React, { useState } from 'react';
import { Check, Copy, Globe2, Moon, RotateCcw, Sun, Ticket, UserPen } from 'lucide-react';
import {
  AppLanguage,
  AppThemeMode,
  AvatarRecipe,
  InviteRewardState,
  ResourceTimerState,
  StreakState,
  UserProfile,
} from '../types/knowiq';
import { VIDEO_LANGUAGES, getCountryFlag } from '../data/localesAndCountries';
import { getCopyDeck } from '../data/i18n';
import { AvatarBuilderModal, AvatarPortrait } from '../components/AvatarRenderer';

export const MeScreen: React.FC<{
  profile: UserProfile;
  themeMode: AppThemeMode;
  streak: StreakState;
  resources: ResourceTimerState;
  inviteRewards: InviteRewardState;
  unlimitedHintsActive: boolean;
  unlimitedHeartsActive: boolean;
  chapterTitle: string;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onToggleTheme: (mode: AppThemeMode) => void;
  onResetAll: () => void;
}> = ({
  profile,
  themeMode,
  streak,
  resources,
  inviteRewards,
  unlimitedHintsActive,
  unlimitedHeartsActive,
  chapterTitle,
  onUpdateProfile,
  onToggleTheme,
  onResetAll,
}) => {
  const [showAvatarStudio, setShowAvatarStudio] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const copy = getCopyDeck(profile.language);
  const level = Math.floor(streak.xp / 60) + 1;
  const flag = getCountryFlag(profile.country);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {showAvatarStudio && (
        <AvatarBuilderModal
          initialRecipe={profile.avatarRecipe}
          xp={streak.xp}
          onClose={() => setShowAvatarStudio(false)}
          onSave={(recipe: AvatarRecipe) => {
            onUpdateProfile({ avatarRecipe: recipe });
            setShowAvatarStudio(false);
          }}
        />
      )}

      {/* Minimal Profile Header Card */}
      <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <AvatarPortrait
            recipe={profile.avatarRecipe}
            size={68}
            roundedSquare
            xp={streak.xp}
            showLevelBadge
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--kq-text)]">{profile.nickname}</h1>
              <span className="px-2.5 py-0.5 rounded-lg bg-[var(--kq-surface-tint)] text-xs font-bold text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
                Lv.{level} · {chapterTitle}
              </span>
            </div>
            <p className="text-xs font-semibold text-[var(--kq-muted)]">
              {flag} {profile.country} · {profile.gender} · Age {profile.age}
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowAvatarStudio(true)}
          className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold text-xs flex items-center gap-2 self-start sm:self-auto shrink-0"
        >
          <UserPen className="w-4 h-4" /> {copy.editAvatar}
        </button>
      </section>

      {/* 4 Compact Quick Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[var(--kq-surface)] border border-[var(--kq-border)]">
          <p className="text-lg font-bold text-[var(--kq-text)] tabular-nums">{streak.currentStreak}d</p>
          <p className="text-xs text-[var(--kq-muted)]">{copy.streakLabel}</p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--kq-surface)] border border-[var(--kq-border)]">
          <p className="text-lg font-bold text-[#5C11ED] dark:text-[#CEF818] tabular-nums">
            {streak.xp} {copy.xpLabel}
          </p>
          <p className="text-xs text-[var(--kq-muted)]">{copy.xpLabel}</p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--kq-surface)] border border-[var(--kq-border)]">
          <p className="text-lg font-bold text-rose-500 tabular-nums">
            {unlimitedHeartsActive ? '∞' : `${resources.heartsRemaining}/5`}
          </p>
          <p className="text-xs text-[var(--kq-muted)]">5h</p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--kq-surface)] border border-[var(--kq-border)]">
          <p className="text-lg font-bold text-[#FFB020] tabular-nums">
            {unlimitedHintsActive ? '∞' : `${resources.hintsRemaining}/3`}
          </p>
          <p className="text-xs text-[var(--kq-muted)]">6h</p>
        </div>
      </section>

      {/* Essential Preferences Only */}
      <section className="rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-bold text-[var(--kq-muted)] mb-2">{copy.appearanceMode}</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => onToggleTheme('LIGHT')}
              className={`min-h-[44px] px-4 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                themeMode === 'LIGHT'
                  ? 'border-[#5C11ED] bg-[#5C11ED]/10 text-[var(--kq-text)]'
                  : 'border-[var(--kq-border)] text-[var(--kq-muted)]'
              }`}
            >
              <Sun className="w-4 h-4" /> {copy.whiteMode}
            </button>
            <button
              onClick={() => onToggleTheme('DARK')}
              className={`min-h-[44px] px-4 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                themeMode === 'DARK'
                  ? 'border-[#5C11ED] bg-[#5C11ED]/15 text-[var(--kq-text)]'
                  : 'border-[var(--kq-border)] text-[var(--kq-muted)]'
              }`}
            >
              <Moon className="w-4 h-4" /> {copy.darkMode}
            </button>
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--kq-muted)] mb-2">
            <Globe2 className="w-3.5 h-3.5 text-[#5C11ED] dark:text-[#CEF818]" /> {copy.languageLabel}
          </label>
          <select
            value={profile.language}
            onChange={(e) => onUpdateProfile({ language: e.target.value as AppLanguage })}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)] text-sm font-bold text-[var(--kq-text)]"
          >
            {VIDEO_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="text-xs font-bold text-[var(--kq-muted)] mb-2">{copy.dailyPracticeGoal}</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { mins: 2, label: '2 min' },
              { mins: 5, label: '5 min' },
              { mins: 15, label: '15 min' },
            ].map((goal) => (
              <button
                key={goal.mins}
                onClick={() => onUpdateProfile({ dailyGoalMinutes: goal.mins })}
                className={`min-h-[40px] rounded-xl border-2 text-xs font-bold transition-colors ${
                  profile.dailyGoalMinutes === goal.mins
                    ? 'border-[#5C11ED] bg-[#5C11ED]/15 text-[#5C11ED] dark:text-[#CEF818]'
                    : 'border-[var(--kq-border)] bg-[var(--kq-bg)] text-[var(--kq-muted)]'
                }`}
              >
                {goal.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[var(--kq-text)]">{copy.dailyStreakReminders}</p>
            <p className="text-[11px] text-[var(--kq-muted)]">{copy.openingChallengePrompt}</p>
          </div>
          <button
            onClick={() =>
              onUpdateProfile({ streakRemindersEnabled: !profile.streakRemindersEnabled })
            }
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold transition-colors ${
              profile.streakRemindersEnabled
                ? 'bg-[#5C11ED] text-white'
                : 'bg-[var(--kq-surface-tint)] text-[var(--kq-muted)]'
            }`}
          >
            {profile.streakRemindersEnabled ? copy.onLabel : copy.offLabel}
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Ticket className="w-4 h-4 text-[#5C11ED] dark:text-[#CEF818] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--kq-text)] truncate">
                {copy.inviteCodeLabel}: {profile.inviteCode}
              </p>
              <p className="text-[11px] text-[var(--kq-muted)] truncate">
                {inviteRewards.invitedFriendsTimestamps.length}
                {unlimitedHeartsActive
                  ? ` · ${copy.activeLabel}`
                  : unlimitedHintsActive
                    ? ` · ${copy.activeLabel}`
                    : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(profile.inviteCode);
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 1800);
            }}
            className="min-h-[36px] px-3 rounded-xl bg-[#5C11ED] text-white text-xs font-bold flex items-center gap-1 shrink-0"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? copy.copiedLabel : copy.copyLabel}
          </button>
        </div>

        <div className="pt-3 border-t border-[var(--kq-border)]">
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl border border-red-400/50 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" /> {copy.resetProgress}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                {copy.confirmReset}
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--kq-border)] text-xs font-bold text-[var(--kq-text)]"
              >
                {copy.cancelLabel}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
