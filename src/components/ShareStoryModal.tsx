import React, { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { AppLanguage, AvatarRecipe } from '../types/knowiq';
import { getCopyDeck } from '../data/i18n';
import { AvatarPortrait } from './AvatarRenderer';

interface SocialPlatform {
  name: string;
  badge: string;
  buildUrl: (text: string, appUrl: string) => string;
}

const PLATFORMS: SocialPlatform[] = [
  {
    name: 'WhatsApp',
    badge: '💬',
    buildUrl: (t) => `https://wa.me/?text=${encodeURIComponent(t)}`,
  },
  {
    name: 'Instagram',
    badge: '📸',
    buildUrl: () => 'https://www.instagram.com/',
  },
  {
    name: 'Facebook',
    badge: '📘',
    buildUrl: (t, u) =>
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}&quote=${encodeURIComponent(t)}`,
  },
  {
    name: 'LinkedIn',
    badge: '💼',
    buildUrl: (t) =>
      `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encodeURIComponent(t)}`,
  },
  {
    name: 'X',
    badge: '𝕏',
    buildUrl: (t) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}`,
  },
  {
    name: 'YouTube',
    badge: '▶️',
    buildUrl: () => 'https://www.youtube.com/',
  },
  {
    name: 'Telegram',
    badge: '✈️',
    buildUrl: (t, u) =>
      `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  },
  {
    name: 'Threads',
    badge: '🧵',
    buildUrl: (t) => `https://www.threads.net/intent/post?text=${encodeURIComponent(t)}`,
  },
  {
    name: 'Reddit',
    badge: '🤖',
    buildUrl: (t, u) =>
      `https://www.reddit.com/submit?url=${encodeURIComponent(u)}&title=${encodeURIComponent(t)}`,
  },
  {
    name: 'Discord',
    badge: '🎮',
    buildUrl: () => 'https://discord.com/channels/@me',
  },
];

export const ShareStoryModal: React.FC<{
  nickname: string;
  avatarRecipe: AvatarRecipe;
  xp: number;
  streakDays: number;
  chapterTitle: string;
  inviteCode: string;
  accuracyPct?: number;
  bestCombo?: number;
  starsEarned?: number;
  sessionTimeLabel?: string;
  headline?: string;
  iqIndex?: number;
  knowledgeLevel?: number;
  tasksCompleted?: number;
  leagueName?: string;
  calibrationLabel?: string;
  topSkill?: string;
  percentileLabel?: string;
  language?: AppLanguage;
  onClose: () => void;
}> = ({
  nickname,
  avatarRecipe,
  xp,
  streakDays,
  chapterTitle,
  inviteCode,
  accuracyPct,
  bestCombo,
  starsEarned,
  sessionTimeLabel,
  headline,
  iqIndex,
  knowledgeLevel,
  tasksCompleted,
  leagueName,
  calibrationLabel,
  topSkill,
  percentileLabel,
  language = 'en',
  onClose,
}) => {
  const copy = getCopyDeck(language);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://knowiq.app';

  const statsBits = [
    iqIndex !== undefined
      ? `IQ ${iqIndex}${calibrationLabel ? ` (${calibrationLabel})` : ''}`
      : null,
    knowledgeLevel !== undefined ? `${copy.knowledgeLabel} ${knowledgeLevel}` : null,
    tasksCompleted !== undefined ? `${tasksCompleted} ${copy.tasksLabel}` : null,
    topSkill ? `${copy.strongestLabel}: ${topSkill}${percentileLabel ? ` (${percentileLabel})` : ''}` : null,
    leagueName ?? null,
    `${xp} ${copy.xpLabel}`,
    `${streakDays}d ${copy.streakLabel}`,
    accuracyPct !== undefined ? `${accuracyPct}% ${copy.accuracyLabel}` : null,
    starsEarned !== undefined ? `${starsEarned}/3 ★` : null,
    sessionTimeLabel ? `${sessionTimeLabel}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const shareText = `KnowIQ — ${nickname} (${chapterTitle}): ${statsBits}! ${copy.inviteCodeLabel}: ${inviteCode}`;

  const copySummary = (platformName?: string) => {
    navigator.clipboard?.writeText(shareText);
    setCopiedNotice(platformName ? `${copy.copiedLabel} (${platformName})` : copy.copiedLabel);
    setTimeout(() => setCopiedNotice(null), 2400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-[var(--kq-text)]">{copy.myScorecard}</h2>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--kq-muted)] hover:bg-[var(--kq-surface-tint)]"
            aria-label={copy.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Rich Adaptive Scorecard Card */}
        <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#2B126E] via-[#3B1896] to-[#1E0B5C] text-white space-y-3 border border-[#B455FC]/40">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AvatarPortrait recipe={avatarRecipe} size={46} roundedSquare xp={xp} showLevelBadge />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#CEF818] truncate">
                  {headline ?? leagueName ?? 'Cognitive Scorecard'}
                </p>
                <p className="text-xs text-white/80 truncate">
                  {nickname} · {chapterTitle}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-white/85 shrink-0">
              {copy.myScorecard}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div>
              <p className="text-2xl font-display font-bold tabular-nums">
                {iqIndex !== undefined ? `IQ ${iqIndex}` : `${xp} XP`}{' '}
                <span className="emoji-3d">{iqIndex !== undefined ? '🧠' : '⚡'}</span>
              </p>
              {calibrationLabel && (
                <p className="text-[11px] font-semibold text-[#CEF818]/90">{calibrationLabel}</p>
              )}
            </div>
            {starsEarned !== undefined ? (
              <span className="text-sm font-bold text-[#FFB020] tabular-nums">
                {'★'.repeat(starsEarned)}
                {'☆'.repeat(3 - starsEarned)} {starsEarned}/3
              </span>
            ) : knowledgeLevel !== undefined ? (
              <span className="text-xs font-bold text-[#CEF818] tabular-nums">
                Knowledge {knowledgeLevel}
              </span>
            ) : null}
          </div>

          {topSkill && (
            <div className="px-3 py-1.5 rounded-xl bg-white/10 flex items-center justify-between text-xs font-bold">
              <span className="text-white/85">🏅 Strongest: {topSkill}</span>
              {percentileLabel && <span className="text-[#CEF818]">{percentileLabel}</span>}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="p-2 rounded-xl bg-white/10">
              <p className="text-xs font-bold tabular-nums">
                {accuracyPct !== undefined
                  ? `${accuracyPct}%`
                  : knowledgeLevel !== undefined
                    ? `${knowledgeLevel}`
                    : `${streakDays}d`}
              </p>
              <p className="text-[10px] text-white/75">
                {accuracyPct !== undefined
                  ? copy.accuracyLabel
                  : knowledgeLevel !== undefined
                    ? copy.knowledgeLabel
                    : copy.streakLabel}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-white/10">
              <p className="text-xs font-bold tabular-nums">
                {bestCombo !== undefined
                  ? `${bestCombo}x`
                  : tasksCompleted !== undefined
                    ? `${tasksCompleted}`
                    : `${xp} ${copy.xpLabel}`}
              </p>
              <p className="text-[10px] text-white/75">
                {bestCombo !== undefined
                  ? 'Combo'
                  : tasksCompleted !== undefined
                    ? copy.tasksLabel
                    : copy.xpLabel}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-white/10">
              <p className="text-xs font-bold tabular-nums">
                {sessionTimeLabel ?? `${xp} ${copy.xpLabel}`}
              </p>
              <p className="text-[10px] text-white/75">
                {sessionTimeLabel ? '⏱️' : copy.xpLabel}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[10px] text-white/75">
            <span>🔥 {streakDays}d {copy.streakLabel}</span>
            <span>🎟️ {inviteCode}</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[var(--kq-muted)]">{copy.shareBtn}:</p>
          <button
            onClick={() => copySummary()}
            className="px-3 py-1.5 rounded-lg bg-[var(--kq-surface-tint)] text-xs font-bold text-[var(--kq-text)] flex items-center gap-1"
          >
            {copiedNotice ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copy.copyLabel}
          </button>
        </div>

        {copiedNotice && (
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{copiedNotice}</p>
        )}

        <div className="grid grid-cols-2 gap-2">
          {PLATFORMS.map((p) => (
            <a
              key={p.name}
              href={p.buildUrl(shareText, appUrl)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => copySummary(p.name)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)] hover:border-[#5C11ED] text-xs sm:text-sm font-bold text-[var(--kq-text)] flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="emoji-3d">{p.badge}</span>
                <span className="truncate">{p.name}</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-[var(--kq-muted)] shrink-0" />
            </a>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl text-sm font-bold text-[#5C11ED] dark:text-[#CEF818] hover:bg-[var(--kq-surface-tint)]"
        >
          {copy.closeLabel}
        </button>
      </div>
    </div>
  );
};
