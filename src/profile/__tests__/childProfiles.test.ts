import { describe, expect, it, vi } from 'vitest';
import {
  CHILDREN_METADATA_KEY,
  MAIN_CHILD_ID,
  MAX_CHILDREN,
  addChild,
  childFoxScope,
  childLocalId,
  mergeChildren,
  newChildId,
  normalizeChildren,
  readActiveChildId,
  readChildren,
  removeChild,
  resolveActiveChild,
  saveChildren,
  updateChild,
  writeActiveChildId,
  type ChildrenState,
} from '../childProfiles';

const one = (): ChildrenState => ({ v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: 3 }], removed: [] });

describe('migration of a single-profile account', () => {
  it('reads an account without children as one implicit child named from the old nickname, nothing persisted', () => {
    const { state, persisted } = readChildren({ user_metadata: { profile_settings: { nickname: 'נועה' }, fox_state: { v: 2 } } });
    expect(persisted).toBe(false);
    expect(state.children).toEqual([{ id: MAIN_CHILD_ID, name: 'נועה', grade: null }]);
  });

  it('works for an account with no metadata at all and for a missing user', () => {
    expect(readChildren({ user_metadata: {} }).state.children).toHaveLength(1);
    expect(readChildren(null).state.children[0].id).toBe(MAIN_CHILD_ID);
  });

  it('keeps the legacy storage keys for the first child, so no data is moved', () => {
    expect(childLocalId('u1', MAIN_CHILD_ID)).toBe('u1');
    expect(childFoxScope('u1', MAIN_CHILD_ID)).toBe('user:u1');
    expect(childFoxScope('u1', 'abc')).toBe('user:u1:child:abc');
    expect(childLocalId('u1', 'abc')).toBe('u1:child:abc');
  });

  it('reads a persisted list', () => {
    const { state, persisted } = readChildren({ user_metadata: { [CHILDREN_METADATA_KEY]: one() } });
    expect(persisted).toBe(true);
    expect(state.children[0].name).toBe('נועה');
  });
});

describe('normalizeChildren', () => {
  it('drops junk, duplicate ids and names, bad grades, markup, and caps the list', () => {
    const state = normalizeChildren({
      children: [
        { id: 'a1', name: 'דני<>', grade: 99 },
        { id: 'a1', name: 'other' },
        { id: 'A B', name: 'bad id' },
        { id: 'b2', name: 'דני' },
        { id: 'c3', name: 'מיה', grade: 2 },
        null,
        'x',
      ],
    });
    expect(state.children.map((c) => c.id)).toEqual(['a1', 'c3']);
    expect(state.children[0]).toEqual({ id: 'a1', name: 'דני', grade: null });
    expect(state.children[1].grade).toBe(2);
    const many = normalizeChildren({ children: Array.from({ length: 20 }, (_, i) => ({ id: `k${i}`, name: `n${i}` })) });
    expect(many.children).toHaveLength(MAX_CHILDREN);
  });

  it('never returns an empty list', () => {
    expect(normalizeChildren(undefined).children).toEqual([{ id: MAIN_CHILD_ID, name: '', grade: null }]);
    expect(normalizeChildren({ children: [] }).children).toHaveLength(1);
  });
});

describe('create', () => {
  it('adds a child with a sanitized name and optional grade', () => {
    const result = addChild(one(), { name: '  דני   כהן ', grade: 2 }, 'id1');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.child).toEqual({ id: 'id1', name: 'דני כהן', grade: 2 });
      expect(result.state.children).toHaveLength(2);
    }
  });

  it('rejects an empty name, a duplicate name (case-insensitive) and going over the limit', () => {
    expect(addChild(one(), { name: '   ' })).toEqual({ ok: false, error: 'name' });
    expect(addChild(one(), { name: 'נועה' })).toEqual({ ok: false, error: 'duplicate' });
    let state: ChildrenState = { ...one(), children: [{ id: MAIN_CHILD_ID, name: 'Ann', grade: null }] };
    expect(addChild(state, { name: 'ann' })).toEqual({ ok: false, error: 'duplicate' });
    for (let i = 1; i < MAX_CHILDREN; i += 1) {
      const next = addChild(state, { name: `kid${i}` }, `k${i}`);
      if (!next.ok) throw new Error('should add');
      state = next.state;
    }
    expect(addChild(state, { name: 'extra' })).toEqual({ ok: false, error: 'limit' });
  });

  it('never reuses an existing or removed id, and never makes the reserved id', () => {
    const removed = removeChild(addChild(one(), { name: 'דני' }, 'gone').ok ? (addChild(one(), { name: 'דני' }, 'gone') as { state: ChildrenState }).state : one(), 'gone');
    if (!removed.ok) throw new Error('should remove');
    const again = addChild(removed.state, { name: 'מיה' }, 'gone');
    if (!again.ok) throw new Error('should add');
    expect(again.child.id).not.toBe('gone');
    expect(newChildId(() => 0)).not.toBe(MAIN_CHILD_ID);
    expect(newChildId()).toMatch(/^[a-z0-9]{8}$/);
  });
});

describe('rename and grade', () => {
  it('renames, sets and clears the grade', () => {
    const r = updateChild(one(), MAIN_CHILD_ID, { name: 'נועה ל', grade: null });
    expect(r.ok && r.child).toEqual({ id: MAIN_CHILD_ID, name: 'נועה ל', grade: null });
  });

  it('allows an empty name only for the first child, and rejects a name another child has', () => {
    const two = addChild(one(), { name: 'דני' }, 'k1');
    if (!two.ok) throw new Error('add');
    expect(updateChild(two.state, MAIN_CHILD_ID, { name: '' }).ok).toBe(true);
    expect(updateChild(two.state, 'k1', { name: '' })).toEqual({ ok: false, error: 'name' });
    expect(updateChild(two.state, 'k1', { name: 'נועה' })).toEqual({ ok: false, error: 'duplicate' });
    expect(updateChild(two.state, 'k1', { name: 'דני' }).ok).toBe(true);
    expect(updateChild(two.state, 'nope', { name: 'x' })).toEqual({ ok: false, error: 'unknown' });
  });
});

describe('remove', () => {
  it('removes a child and keeps a tombstone; the last child cannot be removed', () => {
    const two = addChild(one(), { name: 'דני' }, 'k1');
    if (!two.ok) throw new Error('add');
    const r = removeChild(two.state, 'k1');
    expect(r.ok && r.state.children.map((c) => c.id)).toEqual([MAIN_CHILD_ID]);
    expect(r.ok && r.state.removed).toEqual(['k1']);
    expect(removeChild(one(), MAIN_CHILD_ID)).toEqual({ ok: false, error: 'last' });
    expect(removeChild(two.state, 'zzz')).toEqual({ ok: false, error: 'unknown' });
  });

  it('a tombstone keeps a removed id out even if a stale list still has it', () => {
    const state = normalizeChildren({ children: [{ id: 'k1', name: 'a' }, { id: 'k2', name: 'b' }], removed: ['k1'] });
    expect(state.children.map((c) => c.id)).toEqual(['k2']);
  });
});

describe('switch (active child)', () => {
  const two = (): ChildrenState => {
    const r = addChild(one(), { name: 'דני' }, 'k1');
    if (!r.ok) throw new Error('add');
    return r.state;
  };

  it('resolves the stored id, falling back to the first child when it is missing or unknown', () => {
    expect(resolveActiveChild(two(), 'k1').id).toBe('k1');
    expect(resolveActiveChild(two(), 'gone').id).toBe(MAIN_CHILD_ID);
    expect(resolveActiveChild(two(), null).id).toBe(MAIN_CHILD_ID);
  });

  it('stores the active child per account on this device', () => {
    localStorage.clear();
    expect(readActiveChildId('u1')).toBeNull();
    expect(writeActiveChildId('u1', 'k1')).toBe(true);
    expect(readActiveChildId('u1')).toBe('k1');
    expect(readActiveChildId('u2')).toBeNull();
  });

  it('survives blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
    };
    expect(readActiveChildId('u1', blocked)).toBeNull();
    expect(writeActiveChildId('u1', 'k1', blocked)).toBe(false);
  });
});

describe('merge', () => {
  it('unions children by id, our copy wins a conflict, tombstones win over a stale copy', () => {
    const ours = normalizeChildren({ children: [{ id: 'main', name: 'נועה ב' }, { id: 'k1', name: 'דני' }], removed: [] });
    const theirs = normalizeChildren({ children: [{ id: 'main', name: 'נועה א' }, { id: 'k2', name: 'מיה' }, { id: 'k3', name: 'גיל' }], removed: ['k3'] });
    const merged = mergeChildren(ours, theirs);
    expect(merged.children.map((c) => `${c.id}:${c.name}`)).toEqual(['main:נועה ב', 'k1:דני', 'k2:מיה']);
    expect(merged.removed).toEqual(['k3']);
    const ours2 = removeChild(ours, 'k1');
    if (!ours2.ok) throw new Error('remove');
    const stale = normalizeChildren({ children: [{ id: 'main', name: 'x' }, { id: 'k1', name: 'דני' }] });
    expect(mergeChildren(ours2.state, stale).children.map((c) => c.id)).toEqual(['main']);
  });
});

describe('saveChildren', () => {
  const user = { user_metadata: { consent: { v: 1 }, profile_settings: { nickname: 'old', soundEnabled: false } } };

  it('is unavailable without a client', async () => {
    expect(await saveChildren(null, user, one())).toEqual({ ok: false, error: 'unavailable' });
  });

  it('writes only the children key (+ the nickname mirror and extras), never touching consent', async () => {
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const client = { auth: { updateUser, getUser: vi.fn().mockResolvedValue({ data: { user: null } }) } };
    const result = await saveChildren(client as never, user, one(), { fox_state: null });
    expect(result.ok).toBe(true);
    const data = updateUser.mock.calls[0][0].data;
    expect(Object.keys(data).sort()).toEqual([CHILDREN_METADATA_KEY, 'fox_state', 'profile_settings'].sort());
    expect(data.profile_settings).toMatchObject({ nickname: 'נועה', soundEnabled: false });
    expect(data.consent).toBeUndefined();
  });

  it('merges a child another device added, and reports a failed write', async () => {
    const remote = { [CHILDREN_METADATA_KEY]: normalizeChildren({ children: [{ id: 'main', name: 'נועה' }, { id: 'k9', name: 'עדן' }] }) };
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const client = { auth: { updateUser, getUser: vi.fn().mockResolvedValue({ data: { user: { user_metadata: remote } } }) } };
    const result = await saveChildren(client as never, user, one());
    expect(result.ok && result.state.children.map((c) => c.id)).toEqual(['main', 'k9']);
    const failing = { auth: { updateUser: vi.fn().mockResolvedValue({ error: { message: 'x' } }), getUser: vi.fn().mockRejectedValue(new Error('offline')) } };
    expect(await saveChildren(failing as never, user, one())).toEqual({ ok: false, error: 'failed' });
    const throwing = { auth: { updateUser: vi.fn().mockRejectedValue(new Error('offline')), getUser: vi.fn().mockRejectedValue(new Error('offline')) } };
    expect(await saveChildren(throwing as never, user, one())).toEqual({ ok: false, error: 'failed' });
  });
});
