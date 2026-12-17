import { afterEach, beforeEach, expect, it } from 'vitest';
import { setActiveBandOverride } from '../../../bands/bands';
import { allGames, decimalPlaceValueGames } from '../../../data/games';
import { topicsPathForActivity } from '../../../topicsPicker/catalog';

beforeEach(() => setActiveBandOverride('primary'));
afterEach(() => setActiveBandOverride(undefined));

it('in the primary band every enabled game below Grade 7 is a scoreboard link; only Grade 7+ and disabled games are plain rows', () => {
  const plain = [...allGames, ...decimalPlaceValueGames].filter((game) => topicsPathForActivity(game.id) === undefined);
  const unexpected = plain.filter((game) => game.enabled && !(game.path ?? '').startsWith('/grade/7/'));
  expect(unexpected.map((game) => game.id)).toEqual([]);
});
