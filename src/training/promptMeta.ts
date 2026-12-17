/** Reads `payload.promptKey` / `payload.promptParams` of a question, when it has them. */
export function promptMeta(payload: unknown): { promptKey?: string; promptParams?: Record<string, unknown> } {
  if (!payload || typeof payload !== 'object') return {};
  const { promptKey, promptParams } = payload as { promptKey?: unknown; promptParams?: unknown };
  if (typeof promptKey !== 'string' || promptKey === '') return {};
  const params = promptParams && typeof promptParams === 'object' ? (promptParams as Record<string, unknown>) : undefined;
  return params ? { promptKey, promptParams: params } : { promptKey };
}
