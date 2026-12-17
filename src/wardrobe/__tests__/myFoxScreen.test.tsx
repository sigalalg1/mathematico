import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../test/testUtils';
import { MyFoxScreen } from '../MyFoxScreen';
import { foxStorageKey, readFox } from '../foxStore';

beforeEach(() => localStorage.clear());
afterEach(async () => {
  await resetLanguage();
});

function seed(state: object) {
  localStorage.setItem(foxStorageKey('guest'), JSON.stringify({ v: 1, ...state }));
}

describe('MyFoxScreen', () => {
  it('shows locked items dimmed, explains how many practices remain and cannot select them', () => {
    seed({ count: 3 });
    renderWithProviders(<MyFoxScreen />);
    const tennis = screen.getByTestId('fox-item-tennis-racket');
    expect(tennis).toHaveAttribute('aria-disabled', 'true');
    expect(tennis).toHaveAttribute('data-locked', 'true');
    fireEvent.click(tennis);
    expect(screen.getByTestId('fox-note').textContent).toContain('עוד 4 אימונים');
    expect(tennis).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('fox-stage')?.querySelector('[data-item="tennis-racket"]')).toBeNull();
  });

  it('dresses the fox at once, marks the choice with a check, and replaces the item of the same slot', () => {
    seed({ count: 5 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-style'));
    fireEvent.click(screen.getByTestId('fox-item-cap'));
    const stage = screen.getByTestId('fox-stage');
    expect(stage.querySelector('[data-item="cap"]')).not.toBeNull();
    expect(screen.getByTestId('fox-item-cap')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('fox-item-cap').querySelector('[data-testid="fox-check"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-item-headband-blue'));
    expect(stage.querySelector('[data-item="cap"]')).toBeNull();
    expect(stage.querySelector('[data-item="headband-blue"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-item-sunglasses'));
    expect(stage.querySelectorAll('img.fox-stage-item')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('fox-item-sunglasses'));
    expect(stage.querySelectorAll('img.fox-stage-item')).toHaveLength(1);
  });

  it('paginates instead of scrolling', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-style'));
    expect(screen.getByTestId('fox-page').textContent).toContain('1 מתוך 2');
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(8);
    fireEvent.click(screen.getByTestId('fox-next'));
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(1);
    expect(screen.getByTestId('fox-next')).toBeDisabled();
  });

  it('saves the look and the dance per profile and confirms', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-sport'));
    fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
    fireEvent.click(screen.getByTestId('fox-cat-dance'));
    fireEvent.click(screen.getByTestId('fox-item-dance-disco'));
    expect(screen.getByTestId('fox-item-dance-disco')).toHaveAttribute('aria-checked', 'true');
    expect(readFox('guest').look).toEqual({});
    fireEvent.click(screen.getByTestId('fox-save'));
    expect(screen.getByTestId('fox-saved').textContent).toBe('השועל שלך מוכן!');
    expect(readFox('guest').look).toEqual({ hand: 'soccer-ball' });
    expect(readFox('guest').dance).toBe('dance-disco');
    expect(readFox('user:other').look).toEqual({});
  });

  it('has the random dance as the default and a show-me that is off for accessories without an animation', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-show')).toBeEnabled();
    fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
    expect(screen.getByTestId('fox-show')).toBeDisabled();
    expect(screen.getByTestId('fox-caption').textContent).toContain('אין אנימציה');
    fireEvent.click(screen.getByTestId('fox-cat-dance'));
    expect(screen.getByTestId('fox-item-random')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByTestId('fox-item-dance-clap'));
    expect(screen.getByTestId('fox-show')).toBeEnabled();
    fireEvent.click(screen.getByTestId('fox-show'));
    expect(screen.getByTestId('fox-stage-dance')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('fox-stop'));
    expect(screen.queryByTestId('fox-stage-dance')).toBeNull();
  });

  it('clears the new mark in storage once the items were seen', () => {
    seed({ count: 1, unlocked: ['soccer-ball'], fresh: ['soccer-ball'] });
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-item-soccer-ball').textContent).toContain('חדש');
    expect(readFox('guest').fresh).toEqual([]);
  });
});
