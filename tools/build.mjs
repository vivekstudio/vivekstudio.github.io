// Writes the project cards, the apps table and the counters into index.html
// from projects.json. No dependencies.
//
//   node tools/build.mjs          update index.html
//   node tools/build.mjs --check  fail if index.html is out of date or a
//                                 privacy page the site links to is missing
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

// Addresses already given to the app stores. They must never move.
export const FIXED_PAGES = [
  'towcheck/privacy-policy.html',
  'chainstreak/privacy-policy.html',
  'keepreceipt/privacy-policy.html',
  'loopsandseeds/privacy-policy.html',
];

const CATEGORIES = ['Apps', 'Games', 'Web', 'Tools', 'Infra'];
const STATUSES = {
  'Live': 'ok',
  'Running': 'ok',
  'Store testing': 'warm',
  'In progress': 'plain',
  'Public code': 'cool',
  'Website': 'plain',
};

export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function validate(projects) {
  const errors = [];
  const ids = new Set();
  for (const p of projects) {
    const where = `project "${p.id ?? p.name ?? '?'}"`;
    for (const k of ['id', 'name', 'category', 'status', 'about']) {
      if (typeof p[k] !== 'string' || !p[k].trim()) errors.push(`${where}: ${k} is missing`);
    }
    if (!/^[a-z0-9-]+$/.test(p.id ?? '')) errors.push(`${where}: id must be lower-case letters, digits and dashes`);
    if (ids.has(p.id)) errors.push(`${where}: id is used twice`);
    ids.add(p.id);
    if (!CATEGORIES.includes(p.category)) errors.push(`${where}: category must be one of ${CATEGORIES.join(', ')}`);
    if (!(p.status in STATUSES)) errors.push(`${where}: status must be one of ${Object.keys(STATUSES).join(', ')}`);
    if (!Array.isArray(p.tags)) errors.push(`${where}: tags must be a list`);
    if (p.repo && !/^https:\/\/github\.com\/vivekstudio\/[A-Za-z0-9._-]+$/.test(p.repo)) {
      errors.push(`${where}: repo must be a github.com/vivekstudio address (only for public repos)`);
    }
    if (p.github !== undefined && !/^[A-Za-z0-9._-]+$/.test(p.github)) errors.push(`${where}: github must be a repo name, like slideshow_app`);
    if (p.download) {
      if (!p.repo) errors.push(`${where}: download is only for public repos (give repo too)`);
      else if (!p.download.startsWith(`${p.repo}/releases`)) errors.push(`${where}: download must be a releases page of its own repo`);
    }
    if (p.privacy) {
      if (!/^[a-z0-9-]+\/privacy-policy\.html$/.test(p.privacy)) errors.push(`${where}: privacy must look like name/privacy-policy.html`);
      else if (!existsSync(join(root, p.privacy))) errors.push(`${where}: ${p.privacy} does not exist`);
    }
    if (p.live && !p.live.startsWith('#')) errors.push(`${where}: live must point to a section on this page, like #live`);
  }
  for (const page of FIXED_PAGES) {
    if (!existsSync(join(root, page))) errors.push(`${page} is missing: app stores link to it`);
  }
  return errors;
}

function card(p) {
  const links = [];
  if (p.repo) links.push(`<a href="${esc(p.repo)}">View code</a>`);
  else links.push('<span class="private"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Private code</span>');
  if (p.download) links.push(`<a href="${esc(p.download)}">Download</a>`);
  if (p.privacy) links.push(`<a href="${esc(p.privacy)}">Privacy policy</a>`);
  if (p.live) links.push(`<a href="${esc(p.live)}">Try it live</a>`);
  return [
    `    <article class="card" id="${esc(p.id)}" data-category="${esc(p.category)}"${p.repo ? ` data-repo="${esc(p.repo)}"` : ''}>`,
    '      <div class="card-head">',
    `        <h3>${esc(p.name)}</h3>`,
    `        <span class="status status-${STATUSES[p.status]}">${esc(p.status)}</span>`,
    '      </div>',
    `      <p>${esc(p.about)}</p>`,
    `      <p class="tags">${p.tags.map(esc).join(' · ')}</p>`,
    `      <p class="updated" hidden></p>`,
    `      <div class="card-links">${links.join('')}</div>`,
    '    </article>',
  ].join('\n');
}

function appRow(p) {
  const platforms = p.tags.filter((t) => t !== 'Flutter' && t !== 'Unity').join(', ');
  const privacy = p.privacy
    ? `<a href="${esc(p.privacy)}">${esc(p.name)} privacy policy</a>`
    : '<span class="muted">Privacy policy coming soon</span>';
  return `        <tr><th scope="row">${esc(p.name)}</th><td>${esc(platforms)}</td><td>${esc(p.status)}</td><td>${privacy}</td></tr>`;
}

export function render(html, projects) {
  const demos = (html.match(/\sdata-demo="/g) || []).length;
  const appsComing = projects.filter((p) => p.app && p.status !== 'Live').length;
  const stats = [
    `    <div><dt>projects</dt><dd>${projects.length}</dd></div>`,
    `    <div><dt>live demos</dt><dd>${demos}</dd></div>`,
    `    <div><dt>apps on the way</dt><dd>${appsComing}</dd></div>`,
  ].join('\n');
  const parts = {
    stats,
    projects: projects.map(card).join('\n'),
    apps: projects.filter((p) => p.app).map(appRow).join('\n'),
  };
  let out = html;
  for (const [name, body] of Object.entries(parts)) {
    const re = new RegExp(`(<!-- generated:${name}:start -->\\n)[\\s\\S]*?(<!-- generated:${name}:end -->)`);
    if (!re.test(out)) throw new Error(`index.html has no generated:${name} markers`);
    out = out.replace(re, (_, a, b) => `${a}${body}\n${b}`);
  }
  return out;
}

function main() {
  const { projects } = JSON.parse(readFileSync(join(root, 'projects.json'), 'utf8'));
  const errors = validate(projects);
  if (errors.length) {
    console.error(errors.map((e) => `- ${e}`).join('\n'));
    process.exit(1);
  }
  const file = join(root, 'index.html');
  const html = readFileSync(file, 'utf8');
  const next = render(html, projects);
  if (check) {
    if (next !== html) {
      console.error('index.html is out of date: run node tools/build.mjs and commit the result.');
      process.exit(1);
    }
    console.log('index.html matches projects.json, and every privacy page is in place.');
  } else if (next !== html) {
    writeFileSync(file, next);
    console.log('index.html updated.');
  } else {
    console.log('index.html already up to date.');
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
