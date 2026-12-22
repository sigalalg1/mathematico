import { foxStorageKey } from '../wardrobe/foxStore';
import { personalChoiceKey } from '../exam/practiceLevel';
import { lastChoicesKey } from '../topicsPicker/lastChoices';
import { savedListKey } from '../exam/examComposer';
import { childFoxScope, childLocalId } from './childProfiles';
import { practiceSetupKey } from '../training/practiceSetup';

/** Removes everything this device kept for a child (the account copy is written by the caller). */
export function clearChildLocalData(userId: string, childId: string): void {
  const localId = childLocalId(userId, childId);
  const keys = [foxStorageKey(childFoxScope(userId, childId)), personalChoiceKey(localId), lastChoicesKey(localId), savedListKey(localId), practiceSetupKey(localId)];
  try {
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    /* blocked storage: nothing to clear */
  }
}

