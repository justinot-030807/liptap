import { useId } from 'react';
import { TEXT_SIZES, updateInterfaceSettings, useInterfaceSettings, useText } from '@/i18n';

export { LanguageControl } from './LanguageControl';

const controlClass = 'min-h-11 max-w-full rounded border border-input bg-card px-2 text-foreground';

export function TextSizeControl() {
  const id = useId();
  const t = useText();
  const textSize = useInterfaceSettings((settings) => settings.textSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="font-game" htmlFor={id}>{t('size')}</label>
      <select id={id} className={controlClass} value={textSize}
        onChange={(event) => {
          const size = TEXT_SIZES.find((value) => value === Number(event.target.value));
          if (size) updateInterfaceSettings({ textSize: size });
        }}>
        {TEXT_SIZES.map((size) => <option key={size} value={size}>{size}%</option>)}
      </select>
    </div>
  );
}
