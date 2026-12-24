import assert from 'node:assert/strict';
import { test } from 'node:test';
import { themeColors } from '../src/lib/theme-color.ts';

test('the papers are read in any notation', () => {
  assert.deepEqual(themeColors(':root { --paper: light-dark(oklch(0.9 0.01 143), oklch(0.2 0.03 177)); }'), {
    light: 'oklch(0.9 0.01 143)',
    dark: 'oklch(0.2 0.03 177)',
  });
  assert.deepEqual(themeColors(':root { --paper: light-dark(#fff, rgb(1, 2, 3)); }'), { light: '#fff', dark: 'rgb(1, 2, 3)' });
});

test('a palette without two papers is an error', () => {
  assert.throws(() => themeColors(':root { --paper: #fff; }'), /light-dark/);
});
