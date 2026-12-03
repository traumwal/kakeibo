import { describe, expect, it } from 'vitest';
import { catStyle } from './catStyle';

describe('catStyle', () => {
  it('picks an emoji from keywords', () => {
    expect(catStyle('交通').emoji).toBe('🚃');
    expect(catStyle('外食').emoji).toBe('🍽️');
    expect(catStyle('その他').hue).toBe(0);
  });
  it('is stable for unknown names', () => {
    expect(catStyle('ふしぎ')).toEqual(catStyle('ふしぎ'));
  });
});
