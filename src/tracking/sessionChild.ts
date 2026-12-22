import { MAIN_CHILD_ID, readActiveChildId } from '../profile/childProfiles';

/**
 * The child a signed-in session belongs to, as stored in the `child_id` column (supabase/migrations/0004): null for the first
 * child (its rows predate child profiles and keep NULL), else the active child's id on this device. Read here, at the
 * storage edge, so the many pages that record or read sessions do not each have to pass it.
 */
export function sessionChildId(userId: string): string | null {
  const id = readActiveChildId(userId);
  return id && id !== MAIN_CHILD_ID ? id : null;
}

/** Whether a stored row belongs to the child: rows without the column (or NULL) belong to the first child. */
export function rowIsForChild(row: { child_id?: string | null }, childId: string | null): boolean {
  return (row.child_id ?? null) === childId;
}
