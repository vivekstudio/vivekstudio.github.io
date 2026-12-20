// Brings projects.json in line with the repos on github.com/vivekstudio.
// Run by .github/workflows/sync-projects.yml once a day. No dependencies.
//
//   GH_TOKEN=... node tools/sync.mjs [--report sync-report.md]
//
// What it changes by itself:
//   - a repo that went public gets its "View code" link; one that went
//     private loses its code and download links
//   - a public repo with a release gets a "Download" link to its latest
//     release, and loses it when it has none
//   - a new repo gets a draft card (its about text and category need a look;
//     a private repo's description is never copied onto the public page)
// What it only reports, because it can't tell what you meant:
//   - a listed project whose repo can't be found (deleted, renamed, or the
//     token can't see it)
//   - a repo that was archived
//
// A project is matched to its repo by "github" (the repo name) if given,
// otherwise by its id, ignoring upper and lower case.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OWNER = 'vivekstudio';
// Repos that are not projects on the page.
export const SKIP = ['vivekstudio.github.io'];

const repoUrl = (name) => `https://github.com/${OWNER}/${name}`;
const key = (s) => String(s).toLowerCase();

export function repoKey(p) {
  return key(p.github ?? p.id);
}

// projects: the list from projects.json
// repos: [{ name, private, archived, fork, description, hasRelease }]
// Returns { projects, changes, flags }: changes were applied, flags need a person.
export function plan(projects, repos) {
  const byName = new Map(repos.filter((r) => !r.fork && !SKIP.includes(r.name)).map((r) => [key(r.name), r]));
  const changes = [];
  const flags = [];
  const seen = new Set();
  const out = projects.map((orig) => {
    const p = { ...orig };
    const r = byName.get(repoKey(p));
    if (!r) {
      flags.push(`${p.name}: no repo called "${p.github ?? p.id}" was found. It may have been deleted or renamed, or the token can't see it. If it was renamed, set "github" on this project to the new name.`);
      return p;
    }
    seen.add(key(r.name));
    if (r.archived) flags.push(`${p.name}: the repo is archived. Change its status or remove the card if it's finished.`);
    if (r.private) {
      if (p.repo) { delete p.repo; changes.push(`${p.name}: the repo is now private, so the "View code" link is gone.`); }
      if (p.download) { delete p.download; changes.push(`${p.name}: the repo is now private, so the "Download" link is gone.`); }
    } else {
      const url = repoUrl(r.name);
      if (p.repo !== url) { p.repo = url; changes.push(`${p.name}: the repo is public, so the card links to ${url}.`); }
      const dl = `${url}/releases/latest`;
      if (r.hasRelease && p.download !== dl) { p.download = dl; changes.push(`${p.name}: added a "Download" link to its latest release.`); }
      if (!r.hasRelease && p.download) { delete p.download; changes.push(`${p.name}: the repo has no release any more, so the "Download" link is gone.`); }
    }
    return p;
  });
  for (const r of byName.values()) {
    if (seen.has(key(r.name)) || r.archived) continue;
    const id = key(r.name).replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    const p = {
      id,
      name: r.name,
      category: 'Apps',
      status: 'In progress',
      // A private repo's description stays private until you write the card.
      about: (!r.private && r.description?.trim()) || 'A new project. More about it soon.',
      tags: [],
    };
    if (key(r.name) !== id) p.github = r.name;
    if (!r.private) {
      p.repo = repoUrl(r.name);
      if (r.hasRelease) p.download = `${p.repo}/releases/latest`;
    }
    out.push(p);
    changes.push(`${r.name}: new repo, so it has a draft card. Check its name, category, about text and tags before you merge.`);
  }
  return { projects: out, changes, flags };
}

// Same layout as the hand-written file: two-space indent, short lists on one line.
export function format(data) {
  return JSON.stringify(data, null, 2).replace(/\[\n\s+((?:"(?:[^"\\]|\\.)*",?\n\s+)+)\]/g, (_, items) =>
    '[' + items.trim().split('\n').map((s) => s.trim().replace(/,$/, '')).join(', ') + ']') + '\n';
}

export function report({ changes, flags }) {
  const lines = ['Daily check of the repos on github.com/vivekstudio against `projects.json`.', ''];
  if (changes.length) lines.push('**Changed in this pull request**', '', ...changes.map((c) => `- ${c}`), '');
  if (flags.length) lines.push('**Needs a look (not changed)**', '', ...flags.map((f) => `- ${f}`), '');
  lines.push('Tests and `node tools/build.mjs --check` passed before this pull request was opened.', '',
    'If nobody requests changes, the daily run merges this pull request once 2 days pass without a new change on it. To stop that, request changes or close it.');
  return lines.join('\n') + '\n';
}

async function api(path, token) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function listRepos(token) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const batch = await api(`/user/repos?affiliation=owner&per_page=100&page=${page}`, token);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  const mine = all.filter((r) => r.owner?.login?.toLowerCase() === OWNER);
  return Promise.all(mine.map(async (r) => {
    let hasRelease = false;
    if (!r.private) {
      const rel = await api(`/repos/${OWNER}/${r.name}/releases?per_page=20`, token);
      hasRelease = rel.some((x) => !x.draft && !x.prerelease);
    }
    return { name: r.name, private: r.private, archived: r.archived, fork: r.fork, description: r.description, hasRelease };
  }));
}

async function main() {
  const token = process.env.GH_TOKEN;
  if (!token) {
    console.error('GH_TOKEN is not set. Add the PROJECTS_READ_TOKEN secret to the repo (see README).');
    process.exit(1);
  }
  const file = join(root, 'projects.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const repos = await listRepos(token);
  if (!repos.length) {
    console.error('The token sees no vivekstudio repos, so nothing was changed. Check that it has access to all repositories.');
    process.exit(1);
  }
  const result = plan(data.projects, repos);
  const next = format({ ...data, projects: result.projects });
  if (next !== readFileSync(file, 'utf8')) writeFileSync(file, next);
  const i = process.argv.indexOf('--report');
  if (i > 0) writeFileSync(process.argv[i + 1], report(result));
  console.log(`Checked ${repos.length} repos: ${result.changes.length} changes, ${result.flags.length} to look at.`);
  for (const f of result.flags) console.log(`::warning::${f}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
