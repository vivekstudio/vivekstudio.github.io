import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plan, format, report } from '../tools/sync.mjs';
import { validate } from '../tools/build.mjs';

const repo = (name, extra = {}) => ({ name, private: true, archived: false, fork: false, description: null, hasRelease: false, ...extra });
const card = (id, extra = {}) => ({ id, name: id, category: 'Apps', status: 'In progress', about: 'About.', tags: [], ...extra });

test('nothing changes when the list already matches', () => {
  const r = plan([card('app'), card('tool', { repo: 'https://github.com/vivekstudio/tool' })],
    [repo('app'), repo('tool', { private: false })]);
  assert.deepEqual(r.changes, []);
  assert.deepEqual(r.flags, []);
});

test('a repo that went public gets its code link, and a download when it has a release', () => {
  const r = plan([card('app')], [repo('App', { private: false, hasRelease: true })]);
  assert.equal(r.projects[0].repo, 'https://github.com/vivekstudio/App');
  assert.equal(r.projects[0].download, 'https://github.com/vivekstudio/App/releases/latest');
});

test('a repo that went private loses its code and download links', () => {
  const r = plan([card('app', { repo: 'https://github.com/vivekstudio/app', download: 'https://github.com/vivekstudio/app/releases/latest' })], [repo('app')]);
  assert.equal(r.projects[0].repo, undefined);
  assert.equal(r.projects[0].download, undefined);
  assert.equal(r.changes.length, 2);
});

test('a project is matched by its github name when it differs from the id', () => {
  const r = plan([card('portfolio', { github: 'me' })], [repo('me')]);
  assert.deepEqual(r.flags, []);
  assert.equal(r.projects.length, 1);
});

test('a missing or archived repo is reported, not changed', () => {
  const r = plan([card('gone'), card('old')], [repo('old', { archived: true })]);
  assert.equal(r.projects.length, 2);
  assert.equal(r.flags.length, 2);
});

test('a new private repo gets a draft card without its private description', () => {
  const r = plan([], [repo('New_Thing', { description: 'secret plans' })]);
  const p = r.projects[0];
  assert.equal(p.id, 'new-thing');
  assert.equal(p.github, 'New_Thing');
  assert.ok(!p.about.includes('secret'));
  assert.equal(p.repo, undefined);
  assert.deepEqual(validate([p]), []);
});

test('a new public repo uses its description and links', () => {
  const r = plan([], [repo('pub', { private: false, description: 'Does a thing.', hasRelease: true })]);
  assert.equal(r.projects[0].about, 'Does a thing.');
  assert.deepEqual(validate(r.projects), []);
});

test('the site repo and forks are skipped', () => {
  const r = plan([], [repo('vivekstudio.github.io', { private: false }), repo('copy', { fork: true })]);
  assert.equal(r.projects.length, 0);
});

test('format keeps projects.json byte for byte', () => {
  const text = readFileSync('projects.json', 'utf8');
  assert.equal(format(JSON.parse(text)), text);
});

test('the report says how auto-merge can be stopped', () => {
  assert.match(report({ changes: ['a'], flags: ['b'] }), /request changes or close it/);
});
