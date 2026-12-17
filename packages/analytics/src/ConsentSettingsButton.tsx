import type { ConsentSettingsButtonProps } from './ConsentSettingsButtonProps.js';
import { reopenConsentBanner } from './consent.js';

export function ConsentSettingsButton({ className, label = 'Cookie settings' }: ConsentSettingsButtonProps) {
  return (
    <button type="button" className={className ?? 'cbc-settings'} onClick={reopenConsentBanner}>
      {label}
    </button>
  );
}
