import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { squarePoly, trianglePoly } from '../../../../geometry4/units/symmetry/draw';
import type { SymFoldState } from './SymFigure';
import type { BoardCell } from './SymBoard';

// Hooks and helpers shared by the symmetry boards, tools, blocks and demos (kept apart from the components for fast refresh).

/** Every cell of a square board, or the triangles of a triangular board. */
export function useBoardCells(lattice: 'square' | 'tri', cols: number, rows: number, region?: readonly string[]): BoardCell[] {
  return useMemo(() => {
    const keys: string[] = [];
    if (lattice === 'square') for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) keys.push(`${c},${r}`);
    else keys.push(...(region ?? []));
    return keys.map((key) => ({ key, poly: lattice === 'square' ? squarePoly(key, 'shape') : trianglePoly(key, 'shape') }));
  }, [lattice, cols, rows, region]);
}

const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const FOLD_MS = 650;

/**
 * A virtual fold: the part of the figure on one side of a line flips over the line (a squash across the line, then
 * its mirror image). Presentation only: whether the line is an axis is decided by the maths, never by this animation.
 * With reduced motion the fold simply appears.
 */
export function useFold(): { fold: SymFoldState | null; toggle: (id: string) => void; reset: () => void } {
  const [fold, setFold] = useState<SymFoldState | null>(null);
  const frame = useRef<number | null>(null);
  const stop = useCallback(() => {
    if (frame.current !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  const run = useCallback(
    (id: string, from: number, to: number) => {
      stop();
      if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
        setFold(to === 0 ? null : { id, progress: to });
        return;
      }
      const started = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - started) / FOLD_MS);
        const eased = t * t * (3 - 2 * t);
        const progress = from + (to - from) * eased;
        setFold(t >= 1 && to === 0 ? null : { id, progress });
        frame.current = t < 1 ? requestAnimationFrame(tick) : null;
      };
      frame.current = requestAnimationFrame(tick);
    },
    [stop],
  );
  const toggle = useCallback(
    (id: string) => {
      if (fold && fold.id === id) run(id, fold.progress, fold.progress >= 0.5 ? 0 : 1);
      else run(id, 0, 1);
    },
    [fold, run],
  );
  const reset = useCallback(() => {
    stop();
    setFold(null);
  }, [stop]);
  return { fold, toggle, reset };
}

export const normalizeTurn = (deg: number): number => Math.min(360, Math.max(0, Math.round(deg)));

/** Accessible name of a cell of a board: its column and row (square) or its number (triangle), and whether it is filled. */
export function cellName(t: TFunction, lattice: 'square' | 'tri', key: string, index: number, on: boolean): string {
  const state = t(on ? 'geometry4.symmetry.ui.filled' : 'geometry4.symmetry.ui.empty');
  if (lattice === 'square') {
    const [c, r] = key.split(',').map(Number);
    return t('geometry4.symmetry.ui.cellSquare', { col: c + 1, row: r + 1, state });
  }
  return t('geometry4.symmetry.ui.cellTri', { n: index + 1, state });
}

