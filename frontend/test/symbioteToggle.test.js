import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getSymbioteToggleProps,
  shouldToggleOnKey,
} from '../../shared/symbioteToggleLogic.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cssPath = path.resolve(__dirname, '../../shared/symbiote.css');

test('symbioteToggleLogic: exposes accessible switch attributes for OFF and ON states', () => {
  const offProps = getSymbioteToggleProps({
    id: 'test-toggle',
    checked: false,
    label: 'Flash Sale Only',
  });
  assert.equal(offProps.type, 'button');
  assert.equal(offProps.role, 'switch');
  assert.equal(offProps['aria-checked'], false);
  assert.equal(offProps['data-state'], 'off');
  assert.equal(offProps.stateText, 'OFF');
  assert.equal(offProps.disabled, false);

  const onProps = getSymbioteToggleProps({
    id: 'test-toggle',
    checked: true,
    ariaLabel: 'Active product',
    onLabel: 'ON',
    offLabel: 'OFF',
    disabled: true,
  });
  assert.equal(onProps['aria-checked'], true);
  assert.equal(onProps['aria-label'], 'Active product');
  assert.equal(onProps['data-state'], 'on');
  assert.equal(onProps.stateText, 'ON');
  assert.equal(onProps.disabled, true);
});

test('symbioteToggleLogic: toggles on Space and Enter keys only', () => {
  assert.equal(shouldToggleOnKey(' '), true);
  assert.equal(shouldToggleOnKey('Enter'), true);
  assert.equal(shouldToggleOnKey('Tab'), false);
  assert.equal(shouldToggleOnKey('Escape'), false);
  assert.equal(shouldToggleOnKey('a'), false);
});

test('shared/symbiote.css: defines required brand tokens and reduced-motion rules', () => {
  const css = fs.readFileSync(cssPath, 'utf8').toLowerCase();
  assert.ok(css.includes('#171717'), 'missing charcoal black token #171717');
  assert.ok(css.includes('#2d493b'), 'missing forest green token #2D493B');
  assert.ok(css.includes('#a31c1b'), 'missing crimson red token #A31C1B');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'missing reduced-motion support');
  assert.ok(css.includes('.sym-toggle'), 'missing .sym-toggle class');
  assert.ok(css.includes(':focus-visible'), 'missing keyboard focus indicator');
});
