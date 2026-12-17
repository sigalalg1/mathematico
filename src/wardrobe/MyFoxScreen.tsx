import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FoxAnimStage, FoxDanceStage, FoxStage } from './FoxStage';
import { useFox } from './useFox';
import { isItemOpen, practicesToNext } from './foxStore';
import {
  ANIM_PLAY_MS,
  RANDOM_DANCE,
  WARDROBE_CATEGORIES,
  danceIndex,
  findItem,
  itemsOfCategory,
  type WardrobeCategory,
  type WardrobeItem,
} from './manifest';
import { FOX_DANCE_SPRITES, pickFoxVariant, readLast, remember } from '../components/primary/foxVariants';
import './wardrobe.css';

/*
 * "השועל שלי": dress the fox, pick the celebration dance. Wide screens show the fox on the start side and the items on the
 * other; narrow screens switch between "pick an item" and "see the fox". The whole screen fits the window: the items are
 * paginated instead of scrolled. Nothing here changes mastery or practice data.
 */

const PLAY_MS = 3200;

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function reducedMotion(): boolean {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

interface Cell {
  id: string;
  item: WardrobeItem | null; // null = the "random dance" cell
  locked: boolean;
  worn: boolean;
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true" focusable="false">
      <path d="M3 7h3.5c2.5 0 3.7 1.3 5 3.3s2.5 3.7 5.5 3.7H21M3 17h3.5c2.5 0 3.7-1.3 5-3.3M14 7h7M18 4l3 3-3 3M18 11l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MyFoxScreen() {
  const { t, i18n } = useTranslation();
  const rtl = i18n.dir() === 'rtl';
  const fox = useFox();
  const narrow = useMediaQuery('(max-width: 760px)');
  const pageSize = narrow ? 6 : 8;

  const [look, setLook] = useState<Record<string, string>>(() => ({ ...fox.state.look }));
  const [dance, setDance] = useState<string>(fox.state.dance);
  const [category, setCategory] = useState<WardrobeCategory>('sport');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<'items' | 'fox'>('items');
  const [target, setTarget] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [playing, setPlaying] = useState<{ sprite: string; still?: string; kind: 'item' | 'dance'; name: string } | null>(null);
  // The animation of the chosen item could not be loaded: say so instead of leaving a broken picture.
  const [animFailed, setAnimFailed] = useState(false);
  // Items that were new when the screen opened keep their "new" mark during this visit.
  const [freshThisVisit] = useState(() => new Set(fox.state.fresh));
  const timer = useRef<number | null>(null);

  const stopPlaying = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setPlaying(null);
  }, []);
  const animationFailed = useCallback(() => {
    stopPlaying();
    setAnimFailed(true);
  }, [stopPlaying]);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const items = useMemo<Cell[]>(() => {
    const list: Cell[] = itemsOfCategory(category).map((item) => ({
      id: item.id,
      item,
      locked: !isItemOpen(fox.state, item.id),
      worn: item.slot === 'dance' ? dance === item.id : look[item.slot] === item.id,
    }));
    if (category === 'dance') list.unshift({ id: RANDOM_DANCE, item: null, locked: false, worn: dance === RANDOM_DANCE });
    return list;
  }, [category, fox.state, look, dance]);

  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const visible = items.slice(safePage * pageSize, safePage * pageSize + pageSize);

  // Looking at new items clears their mark in storage (the mark stays on screen for this visit).
  const visibleFresh = visible.filter((c) => c.item && fox.state.fresh.includes(c.id)).map((c) => c.id);
  const viewedKey = visibleFresh.join('|');
  const { markViewed } = fox;
  useEffect(() => {
    if (viewedKey) markViewed(viewedKey.split('|'));
  }, [viewedKey, markViewed]);

  const nameOf = (id: string) => t(`myFox.items.${id}`);
  const lockedWhen = (item: WardrobeItem) => t(item.unlockAt === 1 ? 'myFox.lockedOne' : 'myFox.lockedMany', { count: item.unlockAt });

  const onPick = (cell: Cell) => {
    setStatus('idle');
    if (cell.locked && cell.item) {
      const remaining = Math.max(1, cell.item.unlockAt - fox.state.count);
      setLockedMessage(t(remaining === 1 ? 'myFox.lockedExplainOne' : 'myFox.lockedExplainMany', { name: nameOf(cell.id), remaining }));
      return;
    }
    setLockedMessage(null);
    setAnimFailed(false);
    stopPlaying();
    if (!cell.item) {
      setDance(RANDOM_DANCE);
      setTarget(null);
      return;
    }
    if (cell.item.slot === 'dance') {
      setDance(cell.item.id);
      setTarget(cell.item.id);
      return;
    }
    const slot = cell.item.slot;
    setLook((current) => {
      const next = { ...current };
      if (next[slot] === cell.item!.id) delete next[slot];
      else next[slot] = cell.item!.id;
      return next;
    });
    setTarget(cell.item.id);
  };

  // What "show me" would play: the previewed item's animation, else the chosen dance (random when none is chosen).
  const targetItem = target ? findItem(target) : undefined;
  const targetIsAccessory = Boolean(targetItem && targetItem.slot !== 'dance');
  const canShow = !targetIsAccessory || Boolean(targetItem?.animation);

  const showMe = () => {
    stopPlaying();
    setAnimFailed(false);
    let sprite: string;
    let still: string | undefined;
    let kind: 'item' | 'dance' = 'dance';
    let name: string;
    if (targetItem && targetItem.slot !== 'dance' && targetItem.animation) {
      sprite = targetItem.animation;
      still = targetItem.still;
      kind = 'item';
      name = nameOf(targetItem.id);
    } else {
      const chosen = targetItem?.slot === 'dance' ? targetItem.id : dance;
      let index = chosen !== RANDOM_DANCE ? danceIndex(chosen) : -1;
      if (index < 0) {
        index = pickFoxVariant(readLast());
        remember(index);
      }
      sprite = FOX_DANCE_SPRITES[index];
      name = nameOf(`dance-${['celebrate', 'clap', 'disco', 'temple'][index]}`);
    }
    setView('fox');
    setPlaying({ sprite, still, kind, name });
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setPlaying(null);
    }, kind === 'item' ? ANIM_PLAY_MS : PLAY_MS);
  };

  const save = () => {
    const ok = fox.saveChoices(look, dance);
    setStatus(ok ? 'saved' : 'failed');
  };

  const wornNames = Object.values(look).map(nameOf);
  const stageLabel = wornNames.length ? t('myFox.stageLabelWith', { items: wornNames.join(', ') }) : t('myFox.stageLabel');
  const remaining = practicesToNext(fox.state);
  const progressLine = [
    t('myFox.count', { count: fox.state.count }),
    remaining === null ? t('myFox.allOpen') : t(remaining === 1 ? 'myFox.nextRewardOne' : 'myFox.nextReward', { count: remaining }),
  ].join(' · ');

  const caption = playing
    ? playing.kind === 'item'
      ? t('myFox.caption')
      : t('myFox.danceCaption', { name: playing.name })
    : !canShow || animFailed
      ? t('myFox.noAnimation')
      : '';

  return (
    <section className="fox-wardrobe" data-testid="my-fox" data-view={view}>
      <div className="fox-views" role="tablist" aria-label={t('myFox.viewsLabel')}>
        {(['items', 'fox'] as const).map((v) => (
          <button key={v} type="button" role="tab" id={`fox-view-${v}`} aria-selected={view === v} className={`fox-view-tab${view === v ? ' is-active' : ''}`} onClick={() => setView(v)} data-testid={`fox-view-${v}`}>
            {t(`myFox.views.${v}`)}
          </button>
        ))}
      </div>

      <div className="fox-main">
        <div className="fox-panel fox-panel-stage" data-panel="fox">
          <div className="fox-stage-area">
            {playing && playing.kind === 'item' ? (
              <FoxAnimStage src={playing.sprite} still={playing.still ?? playing.sprite} animate={!reducedMotion()} label={caption} onError={animationFailed} />
            ) : playing ? (
              <FoxDanceStage sprite={playing.sprite} animate={!reducedMotion()} label={caption} />
            ) : (
              <FoxStage look={look} label={stageLabel} />
            )}
          </div>
          <p className="fox-caption" role="status" data-testid="fox-caption">
            {caption}
          </p>
          {playing ? (
            <button type="button" className="btn btn-soft fox-show" onClick={stopPlaying} data-testid="fox-stop">
              {t('myFox.stop')}
            </button>
          ) : (
            <button type="button" className="btn btn-primary fox-show" onClick={showMe} disabled={!canShow} data-testid="fox-show">
              {t('myFox.showMe')}
            </button>
          )}
        </div>

        <div className="fox-panel fox-panel-items" data-panel="items">
          <div className="fox-cats" role="tablist" aria-label={t('myFox.categoriesLabel')}>
            {WARDROBE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={category === c}
                className={`fox-cat${category === c ? ' is-active' : ''}`}
                onClick={() => {
                  setCategory(c);
                  setPage(0);
                  setLockedMessage(null);
                }}
                data-testid={`fox-cat-${c}`}
              >
                {t(`myFox.categories.${c}`)}
              </button>
            ))}
          </div>

          <ul className="fox-grid" role="tabpanel" aria-label={t(`myFox.categories.${category}`)} data-testid="fox-grid">
            {visible.map((cell) => {
              const isDance = category === 'dance';
              const name = cell.item ? nameOf(cell.id) : t('myFox.randomDance');
              const isNew = Boolean(cell.item) && !cell.locked && freshThisVisit.has(cell.id);
              const label = cell.locked && cell.item ? t('myFox.lockedAria', { name, when: lockedWhen(cell.item) }) : isNew ? `${name}, ${t('myFox.newBadge')}` : name;
              return (
                <li key={cell.id}>
                  <button
                    type="button"
                    className={`fox-cell${cell.worn ? ' is-worn' : ''}${cell.locked ? ' is-locked' : ''}`}
                    role={isDance ? 'radio' : undefined}
                    aria-checked={isDance ? cell.worn : undefined}
                    aria-pressed={isDance ? undefined : cell.worn}
                    aria-disabled={cell.locked || undefined}
                    aria-label={label}
                    onClick={() => onPick(cell)}
                    data-testid={`fox-item-${cell.id}`}
                    data-locked={cell.locked ? 'true' : 'false'}
                  >
                    <span className="fox-cell-art" aria-hidden="true">
                      {cell.item && cell.item.slot === 'dance' ? (
                        <span className="fox-thumb-dance" style={{ backgroundImage: `url(${cell.item.image})` }} />
                      ) : cell.item ? (
                        <img src={cell.item.image} alt="" draggable={false} />
                      ) : (
                        <ShuffleIcon />
                      )}
                    </span>
                    <span className="fox-cell-name" aria-hidden="true">
                      {name}
                    </span>
                    {cell.locked && cell.item && (
                      <span className="fox-cell-lock" aria-hidden="true">
                        <LockIcon />
                        <span>{lockedWhen(cell.item)}</span>
                      </span>
                    )}
                    {isNew && (
                      <span className="fox-cell-new" aria-hidden="true">
                        {t('myFox.newBadge')}
                      </span>
                    )}
                    {cell.worn && (
                      <span className="fox-cell-check" aria-hidden="true" data-testid="fox-check">
                        <CheckIcon />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="fox-note" role="status" data-testid="fox-note">
            {lockedMessage ?? progressLine}
          </p>

          <div className="fox-pager" role="group" aria-label={t('myFox.pagerLabel')}>
            <button type="button" className="fox-pager-btn" onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label={t('myFox.prev')} data-testid="fox-prev">
              <span aria-hidden="true">{rtl ? '›' : '‹'}</span>
            </button>
            <span className="fox-pager-label" data-testid="fox-page">
              {t('myFox.page', { page: safePage + 1, total: pages })}
            </span>
            <button type="button" className="fox-pager-btn" onClick={() => setPage(Math.min(pages - 1, safePage + 1))} disabled={safePage >= pages - 1} aria-label={t('myFox.next')} data-testid="fox-next">
              <span aria-hidden="true">{rtl ? '‹' : '›'}</span>
            </button>
            <button
              type="button"
              className="fox-clear"
              onClick={() => {
                setLook({});
                setStatus('idle');
                stopPlaying();
              }}
              disabled={Object.keys(look).length === 0}
              data-testid="fox-clear"
            >
              {t('myFox.clear')}
            </button>
          </div>
        </div>
      </div>

      <div className="fox-footer">
        <p className={`fox-saved${status === 'failed' ? ' is-failed' : ''}`} role="status" aria-live="polite" data-testid="fox-saved">
          {status === 'saved' ? t('myFox.saved') : status === 'failed' ? t('myFox.saveFailed') : ''}
        </p>
        <button type="button" className="btn btn-primary fox-save" onClick={save} data-testid="fox-save">
          {t('myFox.save')}
        </button>
      </div>
    </section>
  );
}
