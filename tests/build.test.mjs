import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { esc, validate, render, FIXED_PAGES } from '../tools/build.mjs';

const base = { id: 'demo', name: 'Demo', category: 'Apps', status: 'In progress', about: 'About it.', tags: ['Flutter'] };

test('privacy pages the app stores link to are still in place', () => {
  for (const page of FIXED_PAGES) assert.ok(existsSync(page), `${page} is missing`);
});

test('the real projects.json passes', () => {
  const { projects } = JSON.parse(readFileSync('projects.json', 'utf8'));
  assert.deepEqual(validate(projects), []);
});

test('a missing privacy page is caught', () => {
  const errors = validate([{ ...base, privacy: 'nothing-here/privacy-policy.html' }]);
  assert.ok(errors.some((e) => e.includes('does not exist')));
});

test('a repo outside vivekstudio is refused', () => {
  const errors = validate([{ ...base, repo: 'https://example.com/x' }]);
  assert.ok(errors.some((e) => e.includes('repo must be')));
});

test('download links are only for public repos and their own releases', () => {
  const repo = 'https://github.com/vivekstudio/pub';
  assert.deepEqual(validate([{ ...base, repo, download: `${repo}/releases/latest` }]), []);
  assert.ok(validate([{ ...base, download: `${repo}/releases/latest` }]).some((e) => e.includes('only for public repos')));
  assert.ok(validate([{ ...base, repo, download: 'https://github.com/vivekstudio/other/releases' }]).some((e) => e.includes('its own repo')));
});

test('unknown status and category are refused', () => {
  const errors = validate([{ ...base, status: 'Done', category: 'Toys' }]);
  assert.equal(errors.filter((e) => /status|category/.test(e)).length, 2);
});

test('text is escaped', () => {
  assert.equal(esc('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
  const html = '<!-- generated:stats:start -->\n<!-- generated:stats:end -->\n<!-- generated:projects:start -->\n<!-- generated:projects:end -->\n<!-- generated:apps:start -->\n<!-- generated:apps:end -->';
  const out = render(html, [{ ...base, name: '<b>x</b>', app: true }]);
  assert.ok(!out.includes('<b>x</b>'));
  assert.ok(out.includes('&lt;b&gt;x&lt;/b&gt;'));
});

test('private projects get no code link, public ones do', () => {
  const html = '<!-- generated:stats:start -->\n<!-- generated:stats:end -->\n<!-- generated:projects:start -->\n<!-- generated:projects:end -->\n<!-- generated:apps:start -->\n<!-- generated:apps:end -->';
  const out = render(html, [base, { ...base, id: 'pub', repo: 'https://github.com/vivekstudio/pub' }]);
  assert.equal((out.match(/View code/g) || []).length, 1);
  assert.equal((out.match(/Private code/g) || []).length, 1);
});

test('render is stable when run twice', () => {
  const { projects } = JSON.parse(readFileSync('projects.json', 'utf8'));
  const html = readFileSync('index.html', 'utf8');
  const once = render(html, projects);
  assert.equal(render(once, projects), once);
});
