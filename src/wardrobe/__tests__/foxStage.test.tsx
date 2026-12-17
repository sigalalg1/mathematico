import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FoxStage } from '../FoxStage';

describe('FoxStage', () => {
  it('draws the base fox and one layer per worn slot, in percentages', () => {
    const { container } = render(<FoxStage look={{ face: 'sunglasses', head: 'cap', hand: 'soccer-ball', body: 'purple-shirt' }} label="fox" />);
    expect(container.querySelectorAll('img.fox-stage-base')).toHaveLength(1);
    const items = [...container.querySelectorAll<HTMLImageElement>('img.fox-stage-item')];
    expect(items.map((i) => i.dataset.item).sort()).toEqual(['cap', 'purple-shirt', 'soccer-ball', 'sunglasses']);
    for (const img of items) expect(img.style.left).toMatch(/%$/);
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('fox');
  });

  it('shows the plain fox when nothing is worn and ignores unknown or mismatched items', () => {
    const { container } = render(<FoxStage look={{ face: 'nope' }} label="plain" />);
    expect(container.querySelectorAll('img.fox-stage-item')).toHaveLength(0);
  });
});
