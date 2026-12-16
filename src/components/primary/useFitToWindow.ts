import { useEffect, type RefObject } from 'react';

const MIN_ZOOM = 0.55;

/**
 * Desktop and tablet only: when the page of a single exercise is taller than the window, scale it down (CSS `zoom`,
 * never below 55%) so the whole exercise stays visible without page scroll. It never scales up beyond 100%, and does
 * nothing on phones (<= 760px wide), where scrolling is acceptable. Used by the grade scenes' shared shell, so a
 * custom scene does not need to know about window height.
 */
export function useFitToWindow(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof ResizeObserver === 'undefined') return;
    let zoom = 1;
    let frame = 0;
    const apply = (value: number) => {
      zoom = value;
      el.style.zoom = value === 1 ? '' : String(value);
    };
    const measure = () => {
      frame = 0;
      if (window.innerWidth <= 760) {
        if (zoom !== 1) apply(1);
        return;
      }
      const doc = document.scrollingElement;
      if (!doc) return;
      const extra = doc.scrollHeight - window.innerHeight;
      const height = el.getBoundingClientRect().height;
      if (extra > 1 && height > 0 && zoom > MIN_ZOOM) {
        apply(Math.max(MIN_ZOOM, Math.floor(((zoom * (height - extra - 2)) / height) * 100) / 100));
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    const onResize = () => {
      apply(1);
      schedule();
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    window.addEventListener('resize', onResize);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      if (frame) window.cancelAnimationFrame(frame);
      el.style.zoom = '';
    };
  }, [ref, enabled]);
}
