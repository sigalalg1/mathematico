import type { i18n as I18n } from 'i18next';
import { decimalPlaceValueGames, findGame, gameNameKey } from '../data/games';
import { getTrainingActivity } from '../training/registry';
import { buildStartPath, resolveRequestedActivity } from '../topicsPicker/catalog';

/** The translation key of an activity's name: a game (shared list or the decimal units) or a shared training activity. */
export function activityNameKey(gameId: string): string | null {
  const game = findGame(gameId) ?? decimalPlaceValueGames.find((entry) => entry.id === gameId);
  if (game) return gameNameKey(game);
  const training = getTrainingActivity(gameId);
  return training ? `${training.i18nPrefix}.gameName` : null;
}

/**
 * Whether this app can name the activity. The primary build leaves out the middle band's copy, so a session the same account
 * or device played in the middle-band app (e.g. a grade 7 signed-numbers game) has no name here: it is left out of the
 * primary achievements instead of showing its raw key.
 */
export function isNamedActivity(gameId: string, i18n: Pick<I18n, 'exists'>): boolean {
  const key = activityNameKey(gameId);
  return key !== null && i18n.exists(key);
}

/**
 * Where a tile's title leads: the activity's setup step (count and level, as from "מתחילים" on /topics), or the game's own
 * page for a game that is not in the picker; undefined when the app has no page for it.
 */
export function practicePathFor(gameId: string): string | undefined {
  const located = resolveRequestedActivity(gameId);
  if (located) return buildStartPath(located.activity, null, { withSetup: true });
  return findGame(gameId)?.path ?? undefined;
}
