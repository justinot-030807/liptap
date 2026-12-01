import { useEffect } from 'react';
import { create } from 'zustand';

export const LANGUAGES = ['en', 'taglish', 'fil'] as const;
export type Language = (typeof LANGUAGES)[number];
export const TEXT_SIZES = [100, 115, 130] as const;
type TextSize = (typeof TEXT_SIZES)[number];

interface TutorialSettings {
  step: number;
  skipped: boolean;
}

interface InterfaceSettings {
  language: Language;
  textSize: TextSize;
  reduceFlashing: boolean;
  tutorials: Record<string, TutorialSettings>;
}

export const INTERFACE_SETTINGS_KEY = 'liptap-interface-settings';
export const FIRST_TUTORIAL_STEP: TutorialSettings = { step: 0, skipped: false };
const defaults: InterfaceSettings = {
  language: 'taglish', textSize: 100, reduceFlashing: false, tutorials: {},
};

function readSettings(): InterfaceSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(INTERFACE_SETTINGS_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return defaults;
    const tutorials: InterfaceSettings['tutorials'] = {};
    for (const [key, value] of Object.entries(saved.tutorials ?? {})) {
      if (value && typeof value === 'object' && 'step' in value && 'skipped' in value &&
          typeof value.step === 'number' && Number.isInteger(value.step) && value.step >= 0 &&
          typeof value.skipped === 'boolean') {
        tutorials[key] = { step: value.step, skipped: value.skipped };
      }
    }
    return {
      language: LANGUAGES.includes(saved.language) ? saved.language : defaults.language,
      textSize: TEXT_SIZES.includes(saved.textSize) ? saved.textSize : defaults.textSize,
      reduceFlashing: saved.reduceFlashing === true,
      tutorials,
    };
  } catch {
    return defaults;
  }
}

export const useInterfaceSettings = create<InterfaceSettings>(readSettings);

export function updateInterfaceSettings(patch: Partial<InterfaceSettings>) {
  useInterfaceSettings.setState(patch);
  try {
    localStorage.setItem(INTERFACE_SETTINGS_KEY, JSON.stringify(useInterfaceSettings.getState()));
  } catch {
    // Device settings remain usable in memory when browser storage is unavailable.
  }
}

export function updateTutorial(career: string, patch: Partial<TutorialSettings>) {
  const { tutorials } = useInterfaceSettings.getState();
  updateInterfaceSettings({ tutorials: { ...tutorials, [career]: { ...FIRST_TUTORIAL_STEP, ...tutorials[career], ...patch } } });
}

export function useDocumentPreferences() {
  const language = useInterfaceSettings((settings) => settings.language);
  const size = useInterfaceSettings((settings) => settings.textSize);
  useEffect(() => {
    const root = document.documentElement;
    const lang = language === 'taglish' ? 'fil' : language;
    if (root.lang !== lang) root.lang = lang;
    const currentSize = root.style.getPropertyValue('--interface-text-size');
    if (size === 100) {
      if (currentSize) root.style.removeProperty('--interface-text-size');
    } else if (currentSize !== `${size}%`) {
      root.style.setProperty('--interface-text-size', `${size}%`);
    }
  }, [language, size]);
}
