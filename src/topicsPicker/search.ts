/** Lower-cases, drops Hebrew points/cantillation and quote marks, and collapses whitespace so "כיתה א'" and "כיתה א׳" compare equal. */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[֑-ׇ]/g, '')
    .replace(/["'`´׳״‘’“”]/g, '')
    .replace(/[‎‏‪-‮⁦-⁩]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase();
}

/** Every whitespace-separated word of the query must appear somewhere in the haystack. An empty query matches everything. */
export function matchesQuery(query: string, ...haystacks: string[]): boolean {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const text = normalizeSearch(haystacks.join(' '));
  return words.every((word) => text.includes(word));
}

export interface SearchableTopic<A> {
  topicName: string;
  activities: { activity: A; name: string }[];
}

/**
 * A topic matches by its own name (then all its activities stay), or by any of its activity names (then only
 * those activities are the match). Returns the matching activities per topic, or null when the topic is out.
 */
export function filterTopicActivities<A>(query: string, topic: SearchableTopic<A>): A[] | null {
  if (matchesQuery(query, topic.topicName)) return topic.activities.map((entry) => entry.activity);
  const hits = topic.activities.filter((entry) => matchesQuery(query, topic.topicName, entry.name));
  return hits.length > 0 ? hits.map((entry) => entry.activity) : null;
}
