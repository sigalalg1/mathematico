import { useEffect } from 'react';
import { useProfileSettings } from '../profile/useProfileSettings';
import { setAnswerFeedbackPrefs } from './answerFeedback';
import { setSoundMuted } from './soundEffects';

/**
 * Mounted once (primary build only, inside the AuthProvider): mirrors the signed-in
 * profile's (or this device's) sound and vibration switches into the answer-feedback module.
 */
export function AnswerFeedbackPrefsSync() {
  const { settings } = useProfileSettings();
  const { soundEnabled, vibrationEnabled } = settings;
  useEffect(() => {
    setAnswerFeedbackPrefs({ soundEnabled, vibrationEnabled });
    // One switch for everything: games with their own sound toggle obey the profile switch too.
    setSoundMuted(!soundEnabled);
    return () => {
      setAnswerFeedbackPrefs(null);
      setSoundMuted(false);
    };
  }, [soundEnabled, vibrationEnabled]);
  return null;
}
