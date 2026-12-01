import { useId } from 'react';
import { updateInterfaceSettings, useInterfaceSettings, type Language } from '@/i18n/settings';
import { useTitleText } from '@/i18n/titleText';

const controlClass = 'min-h-11 max-w-full rounded border border-input bg-card px-2 text-foreground';

export function LanguageControl() {
  const id = useId();
  const t = useTitleText();
  const language = useInterfaceSettings((settings) => settings.language);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="font-game" htmlFor={id}>{t('language')}</label>
      <select id={id} className={controlClass} value={language}
        onChange={(event) => updateInterfaceSettings({ language: event.target.value as Language })}>
        <option value="en" lang="en">English</option>
        <option value="taglish" lang="fil">Taglish</option>
        <option value="fil" lang="fil">Tagalog</option>
      </select>
    </div>
  );
}
