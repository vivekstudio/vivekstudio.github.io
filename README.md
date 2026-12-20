# vivekstudio.github.io

My profile page and the home of my apps' privacy policies, served by GitHub Pages
at <https://vivekstudio.github.io/>. Plain HTML, CSS and a little JavaScript, with
no build step on GitHub's side.

## Privacy policy addresses

These are linked from the app stores, so they must never move:

- `towcheck/privacy-policy.html`
- `chainstreak/privacy-policy.html`

New ones follow the same pattern: `<app>/privacy-policy.html`.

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
