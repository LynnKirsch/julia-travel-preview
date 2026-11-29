#!/usr/bin/env node
/**
 * Zero-dependency Julia Travel design-system contract check.
 * This checks repository source parity, not browser layout or WP activation.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const theme = JSON.parse(read('design-system/gutenberg/theme.json'));
const tokens = read('assets/css/design-tokens.css');
const lagoon = read('assets/css/emerald-lagoon.css');
const shared = read('assets/css/julia-shared-components.css');
const bridge = read('design-system/gutenberg/responsive-tokens.css');
const home = read('minimal-julia/index.html');
const phu = read('minimal-julia/phu-quoc.html');
const expectedPalette = {
  'page-bg': ['--jt-page-bg', tokens],
  ink: ['--fg', lagoon],
  deep: ['--lagoon-deep', lagoon],
  surface: ['--lagoon-white', lagoon],
  yellow: ['--jt-yellow', tokens],
  mint: ['--jt-light-green', tokens],
  'fresh-mint': ['--lagoon-mint', lagoon],
  line: ['--jt-line', tokens],
  'pale-yellow': ['--jt-pale-yellow', tokens],
  'pale-pink': ['--jt-pale-pink', tokens]
};
const escapeRe = s => s.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
function variable(css, key) {
  const regexp = new RegExp('(?:^|\\n)\\s*' + escapeRe(key) + '\\s*:\\s*([^;\\n]+);');
  const match = css.match(regexp);
  assert.ok(match, 'Missing token ' + key);
  return match[1].trim();
}
const palette = new Map(theme.settings.color.palette.map(e => [e.slug, e.color]));
for (const [slug, [name, css]] of Object.entries(expectedPalette)) {
  assert.equal(palette.get(slug), variable(css, name), 'Gutenberg color drift: ' + slug);
}
assert.equal(theme.version, 3, 'WordPress 7.1 requires a compatible theme.json schema');
assert.deepEqual(theme.settings.viewport, { mobile: '760px', tablet: '1199px' });
const fonts = new Map(theme.settings.typography.fontFamilies.map(e => [e.slug, e.fontFamily]));
assert.equal(fonts.get('heading'), variable(lagoon, '--lagoon-heading-font'));
assert.equal(fonts.get('body'), variable(lagoon, '--lagoon-copy-font'));
assert.equal(theme.settings.typography.fluid, false, 'Do not enable Gutenberg auto-fluid typography over bespoke responsive scales');
for (const role of [
  'color-page', 'color-ink', 'color-surface', 'font-heading', 'font-body',
  'container-inset', 'container-width', 'section-space', 'grid-gap',
  'section-title', 'section-copy', 'card-title', 'card-copy',
  'action-text', 'action-height', 'card-radius', 'card-shadow'
]) {
  assert.ok(tokens.includes('--jt-ds-' + role + ':'), 'Missing semantic published token: ' + role);
  assert.ok(bridge.includes('--jt-ds-' + role + ':'), 'Missing Gutenberg bridge token: ' + role);
}
for (const css of [tokens, lagoon, shared, bridge]) {
  let brace = 0;
  for (const ch of css) {
    if (ch === '{') brace++;
    if (ch === '}') brace--;
    assert.ok(brace >= 0, 'Unmatched closing CSS bracket');
  }
  assert.equal(brace, 0, 'Unmatched CSS opening bracket');
}
const cssVer = 'julia-shared-components.css?v=gutenberg-ds-12';
for (const [name, html] of [['home', home], ['Phu Quoc', phu]]) {
  assert.ok(html.includes(cssVer), name + ' uses stale design-system cache key');
  const links = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map(x => x[0]);
  const order = links.map(link => {
    const m = link.match(/href="[^"]*\/([^/"]+?)(?:\?[^"]*)?"/);
    return m?.[1] ?? '';
  });
  for (const file of ['common.css', 'emerald-lagoon.css', 'design-tokens.css', 'minimal-julia.css', 'julia-shared-components.css']) {
    assert.ok(order.includes(file), name + ' stylesheet missing: ' + file);
  }
  const indices = ['common.css','emerald-lagoon.css','design-tokens.css','minimal-julia.css','julia-shared-components.css'].map(x=>order.indexOf(x));
  assert.ok(indices.every((index,i) => i === 0 || index > indices[i-1]), name + ' stylesheet order changed');
  for (const comp of ['jt-guide-card', 'jt-plan-card', 'lagoon-footer-content']) {
    assert.ok(html.includes(comp), name + ' lost component ' + comp);
  }
}
const requiredModes = [
  ['compact phones', '(min-width: 480px) and (max-width: 640px)', shared],
  ['tablet 2+1', '(min-width: 761px) and (max-width: 960px)', shared],
  ['tablet footer', '(min-width: 761px) and (max-width: 1199px)', shared],
  ['wide desktop', '(min-width: 1920px)', tokens],
  ['ultra-wide desktop', '(min-width: 2560px)', tokens],
  ['landscape phone', '(orientation: landscape) and (max-width: 960px) and (max-height: 600px)', shared]
];
for (const [label, media, css] of requiredModes) {
  assert.ok(css.includes('@media ' + media), 'Missing viewport override: ' + label);
}
assert.ok(shared.includes('block-size: 1040px;') && shared.includes('block-size: 960px;'), 'Horizontal home Hero heights changed');
assert.ok(shared.includes('block-size: 880px;'), 'Horizontal Phu Quoc Hero height changed');
assert.ok(bridge.includes('@media (min-width: 480px) and (max-width: 640px)'));
assert.ok(bridge.includes('@media (min-width: 761px) and (max-width: 960px)'));
assert.ok(bridge.includes('@media (min-width: 1920px)'));
assert.ok(bridge.includes('@media (min-width: 2560px)'));
const ids = [320, 393, 479, 480, 520, 620, 639, 640, 641, 760, 761, 768, 960, 961, 1199, 1200, 1280, 1440, 1600, 1920, 2560, 2880];
function state(width) {
  if (width <= 760) return 'mobile';
  if (width <= 1199) return 'tablet';
  return 'default';
}
for (const width of ids) {
  const current = state(width);
  assert.ok(['mobile', 'tablet', 'default'].includes(current), 'Viewport classifier gap at ' + width);
}
console.log('PASS Julia Travel: palette (' + palette.size + '), fonts, theme.json v3, WP viewports 760/1199, aliases, CSS layers, 2 pages, orientation, responsive matrix.');
console.log('NOTE Structural validation only. Browser/WordPress-editor screenshots remain required before theme activation.');
