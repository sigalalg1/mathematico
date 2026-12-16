import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Mascot, MascotHero } from '../Mascot';

// The earlier orange-cube mascot and its lilac steps must not come back in the primary app.
describe('primary mascot', () => {
  it('is the prototype tennis character, with no cube or lilac art', () => {
    for (const ui of [<Mascot key="a" pose="happy" />, <MascotHero key="b" />]) {
      const { container, unmount } = render(ui);
      expect(container.querySelector('[data-testid="cx-mascot"]')).not.toBeNull();
      const markup = container.innerHTML.toLowerCase();
      for (const old of ['#f77f1f', '#8f77ee', '#b4a1f6', '#bfb2f0']) expect(markup).not.toContain(old);
      unmount();
    }
  });
});
