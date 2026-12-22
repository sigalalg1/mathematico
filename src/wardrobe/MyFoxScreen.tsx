import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { FoxAnimStage, FoxDanceStage, FoxStage } from './FoxStage';
import { useFox } from './useFox';
import { balanceOf, isOwned } from './foxStore';
import { priceOf } from './tokensConfig';
import { FoxHappy, TokenIcon, TokenJar } from './tokenArt';
import { FOX_HAPPY_MS, reducedMotion } from './tokenArtConfig';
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

interface Cell {
  id: string;
  item: WardrobeItem | null; // null = the "random dance" cell
  locked: boolean;
  worn: boolean;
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
  const navigate = useNavigate();
  const location = useLocation();
  const narrow = useMediaQuery('(max-width: 760px)');
  const pageSize = narrow ? 6 : 8;

  const [look, setLook] = useState<Record<string, string>>(() => ({ ...fox.state.look }));
  const [dance, setDance] = useState<string>(fox.state.dance);
  const [category, setCategory] = useState<WardrobeCategory>('sport');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<'items' | 'fox'>('items');
  const [target, setTarget] = useState<string | null>(null);
  // Short, polite message under the grid: the try-on hint, the missing tokens, or the purchase result.
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [playing, setPlaying] = useState<{ sprite: string; still?: string; kind: 'item' | 'dance'; name: string } | null>(null);
  // The animation of the chosen item could not be loaded: say so instead of leaving a broken picture.
  const [animFailed, setAnimFailed] = useState(false);
  const timer = useRef<number | null>(null);
  // The happy fox after a purchase: shown for one pass of its animation (a new number replays it), then gone.
  const [celebrate, setCelebrate] = useState(0);
  const celebrateTimer = useRef<number | null>(null);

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
    if (celebrateTimer.current !== null) window.clearTimeout(celebrateTimer.current);
  }, []);

  const items = useMemo<Cell[]>(() => {
    const list: Cell[] = itemsOfCategory(category).map((item) => ({
      id: item.id,
      item,
      locked: !isOwned(fox.state, item.id),
      worn: item.slot === 'dance' ? dance === item.id : look[item.slot] === item.id,
    }));
    if (category === 'dance') list.unshift({ id: RANDOM_DANCE, item: null, locked: false, worn: dance === RANDOM_DANCE });
    return list;
  }, [category, fox.state, look, dance]);

  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const visible = items.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const nameOf = (id: string) => t(`myFox.items.${id}`);
  const tokensText = (count: number) => t('myFox.tokens', { count });
  const balance = balanceOf(fox.state);

  const onPick = (cell: Cell) => {
    setStatus('idle');
    setAnimFailed(false);
    stopPlaying();
    if (!cell.item) {
      setMessage(null);
      setDance(RANDOM_DANCE);
      setTarget(null);
      return;
    }
    const item = cell.item;
    // An item that is not owned yet can be tried on (worn in the preview, never saved) and then bought.
    setMessage(null);
    if (item.slot === 'dance') {
      if (!cell.locked) setDance(item.id);
      setTarget(item.id);
      return;
    }
    const slot = item.slot;
    const wasWorn = look[slot] === item.id;
    setLook((current) => {
      const next = { ...current };
      if (next[slot] === item.id) delete next[slot];
      else next[slot] = item.id;
      return next;
    });
    if (wasWorn && cell.locked) {
      setTarget(null);
      setMessage(null);
    } else setTarget(item.id);
  };

  const buy = () => {
    if (!targetItem) return;
    const outcome = fox.buy(targetItem.id);
    const name = nameOf(targetItem.id);
    if (outcome.status === 'bought') {
      // A bought item is put on the fox at once and saved, as it looks in the preview (only owned items), so leaving the
      // screen without pressing save never loses it. A bought dance becomes the chosen dance.
      const owned = outcome.state;
      const wornLook: Record<string, string> = {};
      for (const [slot, id] of Object.entries(look)) if (isOwned(owned, id)) wornLook[slot] = id;
      let wornDance = isOwned(owned, dance) ? dance : RANDOM_DANCE;
      if (targetItem.slot === 'dance') {
        wornDance = targetItem.id;
        setDance(targetItem.id);
      } else {
        wornLook[targetItem.slot] = targetItem.id;
        setLook((current) => ({ ...current, [targetItem.slot]: targetItem.id }));
      }
      fox.saveChoices(wornLook, wornDance);
      setMessage(t('myFox.bought', { name }));
      setCelebrate((n) => n + 1);
      if (celebrateTimer.current !== null) window.clearTimeout(celebrateTimer.current);
      celebrateTimer.current = window.setTimeout(() => {
        celebrateTimer.current = null;
        setCelebrate(0);
      }, FOX_HAPPY_MS + 600);
    } else if (outcome.status === 'owned') setMessage(t('myFox.alreadyOwned', { name }));
    else if (outcome.status === 'poor') setMessage(t('myFox.missing', { count: outcome.missing }));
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
    // Only owned items are saved; an item that was just tried on stays out of the saved look.
    const ownedLook: Record<string, string> = {};
    for (const [slot, id] of Object.entries(look)) if (isOwned(fox.state, id)) ownedLook[slot] = id;
    setLook(ownedLook);
    const ok = fox.saveChoices(ownedLook, isOwned(fox.state, dance) ? dance : RANDOM_DANCE);
    setStatus(ok ? 'saved' : 'failed');
    if (!ok) return;
    // Saving closes the screen: back to where the user came from, or home when opened directly (no in-app history entry).
    // The tab switch on /activity replaces the entry (new key), so the router's own history index is checked too.
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (location.key !== 'default' && (idx === undefined || idx > 0)) navigate(-1);
    else navigate('/home');
  };

  const wornNames = Object.values(look).map(nameOf);
  const stageLabel = wornNames.length ? t('myFox.stageLabelWith', { items: wornNames.join(', ') }) : t('myFox.stageLabel');
  const targetUnowned = Boolean(targetItem && !isOwned(fox.state, targetItem.id));
  const targetPrice = targetItem ? priceOf(targetItem.id) : 0;
  const canAfford = balance >= targetPrice;
  // The note under the grid: what just happened, else (for an item not yet owned) the try-on hint or what is missing.
  const note = message ?? (targetItem && targetUnowned ? (canAfford ? t('myFox.tryOn', { name: nameOf(targetItem.id) }) : t('myFox.missing', { count: targetPrice - balance })) : '');

  const caption = playing
    ? playing.kind === 'item'
      ? t('myFox.caption')
      : t('myFox.danceCaption', { name: playing.name })
    : !canShow || animFailed
      ? t('myFox.noAnimation')
      : '';

  return (
    <section className="fox-wardrobe" data-testid="my-fox" data-view={view}>
      <div className="fox-topbar">
      <div className="fox-views" role="tablist" aria-label={t('myFox.viewsLabel')}>
        {(['items', 'fox'] as const).map((v) => (
          <button key={v} type="button" role="tab" id={`fox-view-${v}`} aria-selected={view === v} className={`fox-view-tab${view === v ? ' is-active' : ''}`} onClick={() => setView(v)} data-testid={`fox-view-${v}`}>
            {t(`myFox.views.${v}`)}
          </button>
        ))}
      </div>
        <p className="fox-balance" data-testid="fox-balance" aria-label={t('myFox.balanceAria', { tokens: tokensText(balance) })}>
          <TokenJar height={30} />
          <span>{tokensText(balance)}</span>
        </p>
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
                  setMessage(null);
                  if (targetItem && !isOwned(fox.state, targetItem.id)) setTarget(null);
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
              const label = cell.locked && cell.item ? t('myFox.priceAria', { name, price: tokensText(priceOf(cell.id)) }) : name;
              return (
                <li key={cell.id}>
                  <button
                    type="button"
                    className={`fox-cell${cell.worn ? ' is-worn' : ''}${cell.locked ? ' is-locked' : ''}`}
                    role={isDance ? 'radio' : undefined}
                    aria-checked={isDance ? cell.worn : undefined}
                    aria-pressed={isDance ? undefined : cell.worn}
                    aria-label={label}
                    onClick={() => onPick(cell)}
                    data-testid={`fox-item-${cell.id}`}
                    data-locked={cell.locked ? 'true' : 'false'}
                    data-owned={cell.item && !cell.locked ? 'true' : 'false'}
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
                      <span className="fox-cell-price" aria-hidden="true" data-testid={`fox-price-${cell.id}`}>
                        <TokenIcon size={16} />
                        <span>{priceOf(cell.id)}</span>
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

          <div className="fox-buy-row">
            {celebrate > 0 && <FoxHappy key={celebrate} height={52} className="fox-happy-buy" />}
            <p className="fox-note" role="status" aria-live="polite" data-testid="fox-note">
              {note}
            </p>
            {targetItem && targetUnowned && (
              <button type="button" className="btn btn-primary fox-buy" onClick={buy} disabled={!canAfford} data-testid="fox-buy">
                <TokenIcon size={18} />
                <span>{t('myFox.buy', { count: targetPrice })}</span>
              </button>
            )}
          </div>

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
                if (targetItem && targetItem.slot !== 'dance' && !isOwned(fox.state, targetItem.id)) setTarget(null);
                setMessage(null);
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
