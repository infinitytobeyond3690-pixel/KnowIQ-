import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Globe2,
  Minus,
  Plus,
  Ticket,
  User,
} from 'lucide-react';
import {
  AppLanguage,
  COGNITIVE_AREAS,
  GenderOption,
  UserProfile,
  ageToAgeMode,
} from '../types/knowiq';
import { VIDEO_COUNTRIES, VIDEO_LANGUAGES } from '../data/localesAndCountries';
import { getCopyDeck, isRtlLanguage } from '../data/i18n';
import { QuoMascot } from '../components/QuoMascot';
import {
  AVATAR_3D_PRESETS,
  AvatarPortrait,
  STARTER_PRESETS,
} from '../components/AvatarRenderer';

type Step =
  | 'WELCOME'
  | 'INVITE_CODE'
  | 'WHO_ARE_YOU'
  | 'AGE_LANG_COUNTRY'
  | 'DAILY_TIME'
  | 'STARTER_READY'
  | 'STARTER_QUIZ';

const STARTER_MINI = [
  {
    domain: 'Fluid',
    prompt: 'Pick the shape that does not belong.',
    options: ['◆ Solid Diamond', '◆ Blue Diamond', '◆ Purple Diamond', '■ Square', '◆ Gold Diamond'],
    correct: 3,
    hint: 'Four are diamonds; one is a square.',
  },
  {
    domain: 'Numbers',
    prompt: '2, 4, 6, 8, ?',
    options: ['10', '9', '12', '11', '14'],
    correct: 0,
    hint: 'Each step adds 2.',
  },
  {
    domain: 'Verbal',
    prompt: 'Day : Sun  ::  Night : ?',
    options: ['Moon', 'Rain', 'Tree', 'Wind', 'Sand'],
    correct: 0,
    hint: 'The Moon shines at night.',
  },
];

export const OnboardingFlow: React.FC<{
  profile: UserProfile;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onApplyInviteCode: (code: string) => void;
  onComplete: () => void;
}> = ({ profile, onUpdateProfile, onApplyInviteCode, onComplete }) => {
  const [step, setStep] = useState<Step>('WELCOME');
  const [inviteInput, setInviteInput] = useState(profile.referredByCode || '');
  const [name, setName] = useState(profile.nickname === 'Explorer' ? '' : profile.nickname);
  const [gender, setGender] = useState<GenderOption>(profile.gender || 'Male');
  const [age, setAge] = useState<number>(profile.age || 24);
  const [language, setLanguage] = useState<AppLanguage>(profile.language || 'en');
  const [country, setCountry] = useState<string>(profile.country || 'India');
  const [goalMinutes, setGoalMinutes] = useState<number>(profile.dailyGoalMinutes || 5);
  const [reminders, setReminders] = useState<boolean>(profile.streakRemindersEnabled ?? true);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('male_scholar');

  const [miniIdx, setMiniIdx] = useState(0);
  const [miniPick, setMiniPick] = useState<number | null>(null);
  const [miniChecked, setMiniChecked] = useState(false);

  const copy = getCopyDeck(language);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRtlLanguage(language) ? 'rtl' : 'ltr';
  }, [language]);

  const stepNumber =
    step === 'WHO_ARE_YOU'
      ? 1
      : step === 'AGE_LANG_COUNTRY'
        ? 2
        : step === 'DAILY_TIME'
          ? 3
          : step === 'STARTER_READY'
            ? 4
            : 0;

  const pickAvatarForUser = (g: GenderOption, presetOverride?: string) => {
    const base =
      g === 'Female'
        ? STARTER_PRESETS[2].recipe
        : g === 'Male'
          ? STARTER_PRESETS[1].recipe
          : STARTER_PRESETS[0].recipe;
    const pool = AVATAR_3D_PRESETS.filter((p) => p.genderHint === g);
    const chosenId =
      presetOverride && pool.some((p) => p.id === presetOverride)
        ? presetOverride
        : pool[0]?.id ?? base.portraitPresetId;
    return {
      ...base,
      portraitMode: '3d_preset' as const,
      portraitPresetId: chosenId,
    };
  };

  const finishOnboarding = (starterDone: boolean) => {
    onUpdateProfile({
      nickname: name.trim() || 'Ram',
      gender,
      age,
      country,
      language,
      ageMode: ageToAgeMode(age),
      avatarRecipe: pickAvatarForUser(gender, selectedPresetId),
      dailyGoalMinutes: goalMinutes,
      streakRemindersEnabled: reminders,
      onboardingComplete: true,
      starterCheckComplete: starterDone,
    });
    onComplete();
  };

  if (step === 'WELCOME') {
    return (
      <div className="min-h-screen bg-[var(--kq-bg)] flex items-center justify-center p-3 sm:p-4">
        <div className="w-full max-w-md rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-6 sm:p-8 text-center shadow-lg space-y-5">
          <div className="flex justify-center">
            <QuoMascot expression="WELCOME" size={104} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-4xl font-display font-extrabold tracking-tight text-[#5C11ED] dark:text-[#CEF818]">
              KnowIQ
            </h1>
            <h2 className="text-base sm:text-lg font-bold text-[var(--kq-text)] leading-snug">
              Play smart. Grow sharper.
            </h2>
          </div>
          <button
            onClick={() => setStep('INVITE_CODE')}
            className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold text-base tracking-wide transition-colors"
          >
            {copy.getStarted}
          </button>
        </div>
      </div>
    );
  }

  const previewAvatar = pickAvatarForUser(gender, selectedPresetId);
  const genderPresets = AVATAR_3D_PRESETS.filter((p) => p.genderHint === gender);

  return (
    <div className="min-h-screen bg-[var(--kq-bg)] flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md rounded-3xl bg-[var(--kq-surface)] border border-[var(--kq-border)] p-4 sm:p-7 shadow-lg space-y-5">
        {stepNumber > 0 && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (step === 'WHO_ARE_YOU') setStep('INVITE_CODE');
                else if (step === 'AGE_LANG_COUNTRY') setStep('WHO_ARE_YOU');
                else if (step === 'DAILY_TIME') setStep('AGE_LANG_COUNTRY');
                else if (step === 'STARTER_READY') setStep('DAILY_TIME');
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--kq-text)] hover:bg-[var(--kq-surface-tint)]"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 h-2 rounded-full bg-[var(--kq-surface-tint)] overflow-hidden">
              <div
                className="h-full bg-[#5C11ED] rounded-full transition-all"
                style={{ width: `${(stepNumber / 4) * 100}%` }}
              />
            </div>
            <span className="text-xs font-bold text-[var(--kq-muted)] tabular-nums">
              {stepNumber} / 4
            </span>
          </div>
        )}

        {step === 'INVITE_CODE' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[#5C11ED] dark:text-[#CEF818]">
              <Ticket className="w-5 h-5" />
              <span className="text-xs font-bold">{copy.inviteCodeLabel}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--kq-text)]">
              <span className="emoji-3d mr-1">🎟️</span> {copy.inviteCodeLabel}
            </h2>
            <input
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="e.g. KNOW-9042"
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] text-[var(--kq-text)] font-bold tracking-wider focus:outline-none focus:border-[#5C11ED]"
            />
            <div className="space-y-2.5 pt-1">
              <button
                onClick={() => {
                  const trimmed = inviteInput.trim();
                  if (trimmed) onApplyInviteCode(trimmed);
                  setStep('WHO_ARE_YOU');
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold text-sm"
              >
                {copy.continueText}
              </button>
              <button
                onClick={() => setStep('WHO_ARE_YOU')}
                className="w-full min-h-[44px] rounded-2xl border border-[var(--kq-border)] text-sm font-bold text-[var(--kq-muted)]"
              >
                {copy.skipLabel}
              </button>
            </div>
          </div>
        )}

        {step === 'WHO_ARE_YOU' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <AvatarPortrait recipe={previewAvatar} size={64} roundedSquare xp={25} showLevelBadge />
              <div>
                <h2 className="text-xl font-bold text-[var(--kq-text)]">{copy.whoAreYou}</h2>
              </div>
            </div>

            <div className="relative">
              <User className="w-4 h-4 text-[var(--kq-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.yourNamePlaceholder}
                className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl bg-[var(--kq-bg)] border-2 border-[#5C11ED]/50 text-[var(--kq-text)] font-bold focus:outline-none focus:border-[#5C11ED]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'Female', badge: '👩🏻', label: copy.femaleLabel },
                { id: 'Male', badge: '🧑🏽', label: copy.maleLabel },
                { id: 'Other', badge: '🧑‍🚀', label: copy.otherLabel },
              ] as { id: GenderOption; badge: string; label: string }[]).map((g) => {
                const selected = gender === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() => {
                      setGender(g.id);
                      const first = AVATAR_3D_PRESETS.find((p) => p.genderHint === g.id);
                      if (first) setSelectedPresetId(first.id);
                    }}
                    className={`min-h-[48px] px-2.5 py-2 rounded-2xl border-2 flex items-center justify-center gap-1.5 transition-all ${
                      selected
                        ? 'border-[#5C11ED] bg-[#5C11ED]/10'
                        : 'border-[var(--kq-border)] bg-[var(--kq-bg)]'
                    }`}
                  >
                    <span className="emoji-3d text-lg">{g.badge}</span>
                    <span className="font-bold text-xs sm:text-sm text-[var(--kq-text)]">{g.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[var(--kq-muted)]">
                Pick 3D Character ({genderPresets.length})
              </p>
              <div className="grid grid-cols-3 gap-2">
                {genderPresets.map((p) => {
                  const active = (previewAvatar.portraitPresetId ?? '') === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPresetId(p.id)}
                      className={`p-1.5 rounded-2xl border-2 text-center space-y-1 transition-all ${
                        active
                          ? 'border-[#5C11ED] bg-[#5C11ED]/10 scale-[1.02]'
                          : 'border-[var(--kq-border)] bg-[var(--kq-bg)]'
                      }`}
                    >
                      <img
                        src={p.src}
                        alt={p.label}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-square rounded-xl object-cover"
                      />
                      <p className="text-[11px] font-bold text-[var(--kq-text)] truncate">{p.label}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={() => setStep('AGE_LANG_COUNTRY')}
              className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold"
            >
              {copy.continueText}
            </button>
          </div>
        )}

        {step === 'AGE_LANG_COUNTRY' && (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--kq-text)]">
              <span className="emoji-3d mr-1">🌍</span> {copy.ageLangCountry}
            </h2>

            <div className="p-3.5 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] space-y-2">
              <label className="block text-xs font-bold text-[var(--kq-text)]">3–99</label>
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setAge((a) => Math.max(3, a - 1))}
                  className="w-11 h-11 rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)] flex items-center justify-center text-[var(--kq-text)]"
                  aria-label="Decrease age"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={3}
                  max={99}
                  value={age}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) setAge(Math.max(3, Math.min(99, n)));
                  }}
                  className="w-24 min-h-[46px] text-center text-2xl font-bold rounded-xl bg-[var(--kq-surface)] border-2 border-[#5C11ED] text-[var(--kq-text)] tabular-nums"
                />
                <button
                  onClick={() => setAge((a) => Math.min(99, a + 1))}
                  className="w-11 h-11 rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)] flex items-center justify-center text-[var(--kq-text)]"
                  aria-label="Increase age"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--kq-bg)] border border-[var(--kq-border)] space-y-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--kq-text)] mb-1">
                  <Globe2 className="w-3.5 h-3.5 text-[#5C11ED]" /> {copy.languageLabel}
                </label>
                <select
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value as AppLanguage;
                    setLanguage(nextLang);
                    onUpdateProfile({ language: nextLang });
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)] text-sm font-bold text-[var(--kq-text)]"
                >
                  {VIDEO_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--kq-text)] mb-1">
                  {copy.countryLabel}
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)] text-sm font-bold text-[var(--kq-text)]"
                >
                  {VIDEO_COUNTRIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={() => setStep('DAILY_TIME')}
              className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold"
            >
              {copy.continueText}
            </button>
          </div>
        )}

        {step === 'DAILY_TIME' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-[var(--kq-text)]">
              <span className="emoji-3d mr-1">⏱️</span> {copy.dailyTimeGoal}
            </h2>

            <div className="space-y-2">
              {[
                { mins: 2, emoji: '⚡', title: '1–3 min' },
                { mins: 5, emoji: '🔥', title: '3–9 min' },
                { mins: 15, emoji: '🚀', title: '10–30 min' },
              ].map((opt) => (
                <button
                  key={opt.mins}
                  onClick={() => setGoalMinutes(opt.mins)}
                  className={`w-full min-h-[52px] px-4 rounded-2xl border-2 text-left flex items-center gap-3 transition-all ${
                    goalMinutes === opt.mins
                      ? 'border-[#5C11ED] bg-[#5C11ED]/10'
                      : 'border-[var(--kq-border)] bg-[var(--kq-bg)]'
                  }`}
                >
                  <span className="emoji-3d text-xl">{opt.emoji}</span>
                  <span className="font-bold text-sm text-[var(--kq-text)]">{opt.title}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setReminders((r) => !r)}
              className="w-full p-3.5 rounded-2xl bg-[var(--kq-surface-tint)] flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-[#5C11ED] dark:text-[#CEF818]" />
                <span className="text-xs font-bold text-[var(--kq-text)]">{copy.dailyStreakReminders}</span>
              </div>
              <span
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  reminders ? 'bg-[#5C11ED] text-white' : 'bg-[var(--kq-surface)] text-[var(--kq-muted)]'
                }`}
              >
                {reminders ? copy.onLabel : copy.offLabel}
              </span>
            </button>

            <button
              onClick={() => setStep('STARTER_READY')}
              className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold"
            >
              {copy.continueText}
            </button>
          </div>
        )}

        {step === 'STARTER_READY' && (
          <div className="space-y-4 text-center">
            <span className="emoji-3d text-4xl">🎯</span>
            <h2 className="text-xl font-bold text-[var(--kq-text)]">13-Parameter IQ Check</h2>

            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              {COGNITIVE_AREAS.map((area) => (
                <div
                  key={area.id}
                  className="py-2 px-1.5 rounded-xl bg-[var(--kq-bg)] border border-[var(--kq-border)] text-[var(--kq-text)] truncate"
                >
                  {area.shortTitle}
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <button
                onClick={() => setStep('STARTER_QUIZ')}
                className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] hover:bg-[#3A0AA8] text-white font-bold text-sm"
              >
                {copy.startChallenge}
              </button>
              <button
                onClick={() => finishOnboarding(false)}
                className="w-full min-h-[46px] rounded-2xl border border-[var(--kq-border)] text-sm font-bold text-[var(--kq-text)]"
              >
                {copy.skipLabel}
              </button>
            </div>
          </div>
        )}

        {step === 'STARTER_QUIZ' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--kq-muted)]">
              <span>{STARTER_MINI[miniIdx].domain}</span>
              <span className="tabular-nums">
                {miniIdx + 1} / {STARTER_MINI.length}
              </span>
            </div>
            <h2 className="text-lg font-bold text-[var(--kq-text)]">{STARTER_MINI[miniIdx].prompt}</h2>
            <div className="grid grid-cols-1 gap-2">
              {STARTER_MINI[miniIdx].options.map((opt, idx) => (
                <button
                  key={opt}
                  disabled={miniChecked}
                  onClick={() => setMiniPick(idx)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-left text-sm font-bold flex items-center gap-2.5 ${
                    miniChecked && idx === STARTER_MINI[miniIdx].correct
                      ? 'border-emerald-500 bg-emerald-500/10 text-[var(--kq-text)]'
                      : miniPick === idx
                        ? 'border-[#5C11ED] bg-[#5C11ED]/10 text-[var(--kq-text)]'
                        : 'border-[var(--kq-border)] text-[var(--kq-text)]'
                  }`}
                >
                  <span className="text-xs text-[var(--kq-muted)]">{String.fromCharCode(65 + idx)}.</span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
            {miniChecked && (
              <p className="text-xs font-semibold text-[var(--kq-muted)] bg-[var(--kq-surface-tint)] p-3 rounded-xl">
                {STARTER_MINI[miniIdx].hint}
              </p>
            )}
            {!miniChecked ? (
              <button
                disabled={miniPick === null}
                onClick={() => setMiniChecked(true)}
                className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] disabled:opacity-40 text-white font-bold"
              >
                {copy.checkAnswer}
              </button>
            ) : (
              <button
                onClick={() => {
                  if (miniIdx < STARTER_MINI.length - 1) {
                    setMiniIdx((i) => i + 1);
                    setMiniPick(null);
                    setMiniChecked(false);
                  } else {
                    finishOnboarding(true);
                  }
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[#5C11ED] text-white font-bold"
              >
                {copy.continueText}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
