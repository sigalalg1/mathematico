import { useEffect } from 'react';
import { useProfileSettings } from '../profile/useProfileSettings';
import { setAnswerFeedbackPrefs } from './answerFeedback';

/**
 * Mounted once (primary build only, inside the AuthProvider): mirrors the signed-in
 * profile's (or this device's) sound and vibration switches into the answer-feedback module.
 */
export function AnswerFeedbackPrefsSync() {
  const { settings } = useProfileSettings();
  const { soundEnabled, vibrationEnabled } = settings;
  useEffect(() => {
    setAnswerFeedbackPrefs({ soundEnabled, vibrationEnabled });
    return () => setAnswerFeedbackPrefs(null);
  }, [soundEnabled, vibrationEnabled]);
  return null;
}
