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

  it('draws a pair (wristbands, shoes) twice from one worn picture, mirrored for the second side', () => {
    const { container } = render(<FoxStage look={{ shoes: 'sneakers', wrist: 'wristbands', back: 'cape', neck: 'scarf' }} label="fox" />);
    const sneakers = [...container.querySelectorAll<HTMLImageElement>('img.fox-stage-item[data-slot="shoes"]')];
    expect(sneakers).toHaveLength(2);
    expect(sneakers[0].getAttribute('src')).toBe(sneakers[1].getAttribute('src'));
    expect(sneakers[0].getAttribute('src')).toContain('sneakers-one');
    expect(sneakers[0].style.transform).toContain('scale(1,');
    expect(sneakers[1].style.transform).toContain('scale(-1,');
    expect(container.querySelectorAll('[data-item="wristbands"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-item-copy="wristbands"]')).toHaveLength(1);
    // the cape goes behind the fox, the scarf in front of the shirt
    const z = (id: string) => Number(container.querySelector<HTMLElement>(`[data-item="${id}"]`)!.style.zIndex);
    expect(z('cape')).toBeLessThan(10);
    expect(z('scarf')).toBeGreaterThan(20);
  });

  it('shows the plain fox when nothing is worn and ignores unknown or mismatched items', () => {
    const { container } = render(<FoxStage look={{ face: 'nope' }} label="plain" />);
    expect(container.querySelectorAll('img.fox-stage-item')).toHaveLength(0);
  });
});
