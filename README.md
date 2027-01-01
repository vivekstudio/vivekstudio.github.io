# vivekstudio.github.io

My profile page and the home of my apps' privacy policies, served by GitHub Pages
at <https://vivekstudio.github.io/>. Plain HTML, CSS and a little JavaScript, with
no build step on GitHub's side.

## Privacy policy addresses

These are linked from the app stores, so they must never move:

- `towcheck/privacy-policy.html`
- `chainstreak/privacy-policy.html`
- `keepreceipt/privacy-policy.html`
- `setaside/privacy-policy.html`

New ones follow the same pattern: `<app>/privacy-policy.html`.

`setaside/rates.json` is the tax rates file the SetAside app downloads each week, so its address must not move either. Update it each July from the SetAside repo's `docs/rates.json`.

## Add or change a project

1. Edit `projects.json`. Only public repos get a `repo` link; private ones show
   without code links. Give `privacy` only once that page exists. A public repo
   with releases can also have `download`, pointing at its own releases page.
2. Run `node tools/build.mjs` to write the cards, the apps table and the counters
   into `index.html`.
3. Run `node --test` and `node tools/build.mjs --check`, then commit both
   files. The pull request check runs the same two commands.

## Live demos

The "Try it live" cards open pages from public repos that have GitHub Pages turned
on, such as `https://vivekstudio.github.io/Static-HTMLs/`. Until a demo's page is
live, its Try buttons hide themselves and the card says the demo is on its way.

## Daily sync with the repos

`.github/workflows/sync-projects.yml` runs every day (and from **Actions → Sync
projects → Run workflow**). It runs `tools/sync.mjs`, which compares every repo on
github.com/vivekstudio with `projects.json`:

- A repo that went public gets its **View code** link; one that went private
  loses its code and download links.
- A public repo with a release gets a **Download** link to its latest release.
- A new repo gets a draft card. A private repo's description is never copied
  onto the page, so write its about text yourself.
- A missing (deleted or renamed) or archived repo is only reported.

A project is matched to its repo by `github` (the repo name) when given,
otherwise by its `id`. When something changed, the workflow runs the tests and
the build check, then opens or updates one pull request from the branch
`auto/sync-projects`.

**Auto-merge.** When that sync pull request has gone more than 2 days without a
new change and nobody requested changes on it, the next daily run checks it
again and merges it. To stop it, request changes on the pull request or close
it. The workflow never merges any other pull request.

### One-time setup

1. Make a fine-grained token at
   <https://github.com/settings/personal-access-tokens/new>: owner
   `vivekstudio`, **Repository access: All repositories**, and under
   **Repository permissions** only **Contents: Read-only** (Metadata read-only
   is added by itself). Pick an expiry and note when to renew it.
2. In this repo, **Settings → Secrets and variables → Actions → New repository
   secret**: name `PROJECTS_READ_TOKEN`, value the token.
3. In this repo, **Settings → Actions → General → Workflow permissions**: tick
   **Allow GitHub Actions to create and approve pull requests**, then Save.

Pull requests opened by the workflow don't start the **Check site** workflow,
so the sync job runs the same checks itself before opening one.
