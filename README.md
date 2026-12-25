# Cat Splat Studios

The studio website at [catsplatstudios.com](https://catsplatstudios.com). Plain HTML, CSS
and JavaScript.

**No dependencies. No build step. No `node_modules`.** There is nothing to install and
nothing to compile. The `site/` directory *is* the website, byte for byte, exactly as it
gets served. That is deliberate: an eight page site does not need a toolchain, and a repo
with no package manifest has nothing for Dependabot to raise alerts about.

That still holds with the playground on it. The three demos there are hand written
JavaScript: 120 KB of source, 36 KB gzipped, which is less than the team photo on the
about page. That figure is not stated on any page and nothing checks it, so re-measure
before quoting it.

## Layout

```
site/                        everything in here is published, as-is
├── index.html               Home
├── games/index.html         Games
├── games/neon-keys/         NEON KEYS: index.html is the page, play/ is the game build
├── playground/index.html    Playground, the interactive demos
├── technology/index.html    Technology: the engine, SFX FORGE, the Content Studio, the Unity packages
├── services/index.html      Services
├── about/index.html         About
├── 404.html                 served by GitHub Pages on any unknown path
├── CNAME                    catsplatstudios.com
├── favicon.ico              browsers request this at the root regardless of link tags
├── robots.txt
├── sitemap.xml
├── .nojekyll                stops GitHub running the files through Jekyll
└── assets/
    ├── css/site.css         the stylesheet every page loads
    ├── css/playground.css   loaded only by /playground/
    ├── js/site.js           progressive enhancement only
    ├── js/hero.js           the live backdrop of the home page hero, loaded only there
    ├── js/game-frame.js     the Play button on a game page, loaded only there
    ├── js/playground/       the demos, loaded only by /playground/
    │   ├── debug-ui.js      a port of our Unity runtime debug UI package
    │   ├── wfc.js           wave function collapse
    │   ├── metroidvania.js  world generation and its progression validator
    │   ├── game.js          level carving, physics, the runner
    │   └── playground.js    glue: toolbars, panels, frame loops
    ├── fonts/               self-hosted, OFL licensed, see assets/fonts/LICENSES.md
    ├── img/                 photos, logos, icons and the social card
    └── media/               footage loops, their posters, and screenshots of our work

docs/playground.md             why the playground exists and what it owes upstream
tools/check.py                 pre-flight checks, also a deploy gate
.github/workflows/deploy.yml   checks, then uploads site/ to GitHub Pages
```

## Working on it

Open `site/index.html` in a browser. Every path is relative, so double clicking a file
works and you get the real thing with styling, fonts and scripts.

The one page that will not work that way is `404.html`, which deliberately uses
root-absolute paths. GitHub Pages serves it for unknown URLs at any depth, so a relative
path there would resolve against whatever directory the visitor happened to type. To see
it, or to check the site exactly as it will be served, run any static server from inside
`site/`:

```bash
python -m http.server 8000 --directory site
```

### Before you push

```bash
python tools/check.py
```

Because nothing compiles, this script is the only thing that catches a broken link or a
nav you updated on five pages out of six. It verifies that the duplicated header and
footer are still identical across pages, that `aria-current` is on the right link in both
navs, that tags nest and each page has exactly one `h1` with no skipped levels, that every
internal link and asset reference resolves, that every `#fragment` points at a real `id`,
that no page loads a subresource from another origin, that only `404.html` uses
root-absolute paths, that the canonical and `og:url` name the page's own served URL, that
the sitemap lists exactly the public pages, that the deploy-critical files exist, and that
no em dash has crept back in. It also holds footage to its rules: every `<video>` is a
silent `data-loop` with a poster and `preload="none"`, and nothing sits in `assets/media/`
that no page uses.

It also measures the one figure a page states that the repo can prove: a game page's
download size. The number sits in an element marked `data-download-size`, and the checker
adds up the files in the game's folder and fails if the page disagrees. The failure mode of
a hand-maintained number is silent staleness, and measuring it is what turns that into a
loud one. (The older `CLAIMS` list only checked that a number was still present, not that
it was true, and was retired.)

HTML that ships but is not a site page, such as a game build's own `index.html`, is listed
in `EMBEDS` instead of `PAGES`. Embeds skip the header, footer, nav, `h1`, canonical and
sitemap rules, and keep the rest. Any HTML file under `site/` that is in neither list
fails the check, so nothing ships unlooked at.

The em dash sweep and the external-subresource rule cover everything in the `ASSETS` list,
not just `site.css` and `site.js`. Add new stylesheets and scripts there when you add
them, or they ship unchecked.

It runs on every push as a deploy gate, so a failure blocks the deploy. Standard library
only, no dependencies.

## Deploying

Push to `main`. The workflow checks out the repo, runs the checker, and uploads `site/`.
No install, no build.

Two things have to stay true in repository settings: **Source: GitHub Actions**, and the
custom domain set to `catsplatstudios.com`. That setting is the authority for the domain
on an Actions based deploy. `site/CNAME` is kept alongside it as belt and braces, since it
costs nothing and means the domain survives if the deploy method ever changes back to a
branch. Leave it there.

DNS, for reference. The apex `A` records point at GitHub Pages:

```
185.199.108.153   185.199.109.153   185.199.110.153   185.199.111.153
```

## Conventions

**Paths are relative, so the site works off disk.** `assets/css/site.css` from the root,
`../assets/css/site.css` from a subdirectory. The single exception is `404.html`, for the
reason above, and the checker enforces the split in both directions.

**The header and footer are copied into each page.** There is no templating layer, so a
nav change is an eight file edit, and the footer nav makes it twenty-three individual
insertions. That is the honest cost of having no build step, and at eight pages it is
still cheaper than the alternative. Search for `<header class="site-header"` to find every
copy, then run the checker, which fails if they have drifted apart. If the site ever
outgrows this, that is the moment to reconsider, and not before. Eight is at the line.

The header has no Home item: the logo is the way home, and the footer's Explore list
still names it. So the home page marks no nav item current, the same as `404.html`.

**No em dashes.** A house rule, enforced by the checker across the HTML, the CSS and the
JavaScript. Every construction that wants one reads better as a comma, a colon, a full
stop, or a restructured sentence.

**Colours and fonts come from `:root` in `site.css`.** They are lifted from *Sentinels of
Gleamwood*'s in-game UI theme (`Assets/_Game/UI/Theme/GleamwoodTheme.tss` in the game
repo) so the site and the game read as one brand.

| Token | Value | Role |
|---|---|---|
| `--bg` | `#100d14` | Page background |
| `--ember` | `#ff6a2a` | The run, and the build |
| `--ember-hot` | `#ffae3a` | Authored text and config |
| `--juggle` | `#86b4ff` | Tools, and the airborne state |
| `--perfect` | `#7ec88a` | Validators, and anything that passes |
| `--text` / `--text-dim` | `#cfc6dc` / `#8a8397` | Body and secondary text |
| `--rule` | `#2a2533` | Borders and dividers |

Those five accents have fixed meanings and there is no sixth.

**Tones are not accents.** The page is dark and quiet on purpose, and the light comes from
the work. A block can set a tone, two colours taken from that project's own art, with a
`tone-*` class: `tone-neon` for NEON KEYS, `tone-flux` for Shifter, `tone-sky` for the
engine, `tone-forge` for SFX FORGE, `tone-leaf` for the Playground's generators,
`tone-felt` for Twigspark and its Content Studio. Inside
it, eyebrows, tags, glows and gradient text pick the tone up through `--tone` and
`--tone-2`. Outside a tone everything is ember. A tone belongs to a project and is used
nowhere else, so the brand still has five colours, not eleven.

**Four typefaces, each with one job.** Game titles are **Pixelify Sans** (`.game-display`),
interface chrome such as the nav, eyebrows and tags is **Space Mono**, numerals are
**Pixel Operator Mono**. Those are the three faces the game uses. Headlines and prose use
the reader's own system font, because a pixel face at paragraph length is handsome and
tiring to read.

**JavaScript is optional, on seven of the eight pages.** `site.js` adds the ember field,
scroll reveals, the sticky header, the mobile menu, footage that plays while it is on
screen, the comparison slider and the light that follows the pointer across a card.
`hero.js` draws the home page's backdrop. With both blocked, those seven pages still
render and every link still works: a clip is its poster, the slider rests at half and
half, and the hero is its headline over a plain glow. Keep it that way: nothing that
produces content belongs in either file.

`/playground/` is the exception, and it is scoped so it stays one. Its demos genuinely
cannot exist without scripting, so each one ships a visible fallback paragraph and a
`hidden` stage, and the scripts swap them at startup. Blocked scripts leave three
explanatory paragraphs rather than three empty rectangles, and one demo throwing does not
take the other two down. The prose around them is plain HTML and reads fine on its own.

**Motion respects `prefers-reduced-motion`.** The ember canvas does not start, reveals
resolve immediately, footage stays on its poster, the hero paints one finished board and
stops, and page-to-page transitions are off. In the playground the solver paints its finished board instead of
animating the collapse, the world map skips the reveal, and the game cuts its particle
counts and screen shake. Test new animation against it.

**One stylesheet, with one exception.** `site.css` loads everywhere. `playground.css` is
loaded only by `/playground/`, because roughly fifteen kilobytes of rules that exactly one
page uses should not be paid for by the other seven. Do not grow that into a habit: a
second page wanting its own sheet is a sign the rules belong in `site.css` instead.

## The home page hero

The backdrop of the home page is not a video. `hero.js` runs the Playground's own wave
function collapse solver (`wfc.js`, loaded before it) over a grid the size of the hero,
draws each tile as it is decided, then sends sparks along the traces the solver laid.
Moving the pointer over the hero adds brighter ones. A caption in the corner says so,
shows the seed, and offers a new pattern. The caption is `hidden` in the HTML and only
`hero.js` reveals it, so it never describes a board that is not there.

It does no work while the hero is off screen or the tab is in the background.

## Footage and screenshots

`assets/media/` holds what the site shows of our own work.

- **Loops** are short, silent recordings of things on this site running: NEON KEYS, Ember
  Run, the tile generator, the world builder. One more, `studio-check`, is the Content
  Studio catching a mistake, recorded from the app. Each is an H.264 `.mp4` with a `.webp`
  poster of the same name. The markup is
  `<video data-loop muted loop playsinline preload="none" poster="...">`, with no controls.
  `site.js` plays a loop while it is on screen and pauses it when it leaves, so a page
  costs nothing until a clip is in view. The site's own loops were captured from the pages
  themselves. All of them were encoded with `ffmpeg -c:v libx264 -preset veryslow -crf 25 -pix_fmt yuv420p
  -movflags +faststart -an`. Keep them under about ten seconds and half a megabyte.
- **The comparison slider** on Home and Technology is two screenshots of one frame from
  the engine's platformer demo, one from each renderer, taken from the engine's own wiki.
  Replace them as a pair or the wipe stops lining up.
- **The Content Studio screenshots** (`studio-*`) are the Studio itself, open on a copy of
  Twigspark's real content, with the local folder path shortened and nothing else changed.
  The numbers in the test result are from a test that was really run. The story screenshot
  is cropped above the line of dialogue, because the game's words are still stand-ins.
  Retake them from the app when it changes; do not edit a screenshot to match.
- **The Twigspark pictures** (`twigspark-*`) are captures from the game, except
  `twigspark-leaders`, which is the twelve leader pictures laid out on one sheet. The art
  in them was drawn by code as a stand-in, and the page says so. The card illustrations
  are placeholders too and are not ready to show, so no picture here shows a card face
  or a match in play. Keep it that way until the real art exists, and never caption a
  stand-in as finished art.
- **Say what a picture is.** Captions name recordings as recordings and project artwork as
  artwork. Sentinels of Gleamwood has no art cleared to show, so it gets a title plate,
  type on a lit ground, and not a mock screenshot. Do not put a placeholder in a frame
  that looks like gameplay.

## Facts on the Technology page

That page states figures about the engine: its test count, its renderers, its scripting
languages. Each was counted in the engine's repository on the date the page prints beside
them, and nothing in this repo can check them. Recount before changing one, change the
date when you do, and keep the "what is not there yet" box as current as the other one.

The Content Studio section works the same way. Its card and rule counts come from
Twigspark's content, and the match count from running one full balance test in the Studio.
Its second list, "What still needs a programmer", matters more than the first: changing the
game without code is where the Studio is heading, not where it is, and the page should
never say otherwise until that list is empty.

If the game's name ever changes, it appears in the copy of four pages (Home, Games,
Technology, About), in three of the game pictures (the title screen, the open book and,
cut off at the edge, the table), in three of the Studio screenshots (rules, leader, story),
in the `twigspark-*` file names and in the `#twigspark` anchor.

## The playground

`/playground/` carries three interactive demos, all vanilla JS with no dependencies. See
[docs/playground.md](docs/playground.md) for why they exist and what the debug UI port
still owes upstream to the Unity package.

- **Wave function collapse** (`wfc.js`) is the real solver: per-cell bitmasks of possible
  tiles, lowest-entropy collapse, constraint propagation, and backtracking that snapshots
  the wave before each decision. Tilesets are data, so adjacency comes out of socket
  equality and the solver never learns what a tile means.
- **The world generator** (`metroidvania.js`) is two halves that do not trust each other.
  One builds a lock and key world that is solvable by construction; the other re-derives
  that from a cold start and reports what it actually reached. Keep them separate. A
  generator that grades its own homework always passes.
- **Ember Run** (`game.js`) carves a platformer level out of a collapsed wave, flood fills
  the open space, and puts the exit at the furthest point by travel distance. It is the
  tie that makes the solver above a level generator rather than an illustration.

All three are gated on an `IntersectionObserver` and do no work off screen. All three take
a seed and are reproducible from it.

## Game builds

`/games/neon-keys/` hosts NEON KEYS, a Unity 6 WebGL build. `index.html` there is an
ordinary site page about the game. The game itself is in `play/`, exactly as Unity built
it: the build's own `index.html`, `favicon.ico` and `Build/`.

- **Nothing downloads until Play.** `game-frame.js` swaps the start panel for an iframe of
  `play/index.html`. Without scripts, Play is a plain link to that page, which is the same
  game filling the window.
- **Tab leaves the game.** Unity swallows the Tab key, so `game-frame.js` listens inside
  the frame and moves focus to the link after it (Shift+Tab: the section heading).
  Otherwise a keyboard user could never get out. Keep the motion warning above the Play
  button, so it is read and reached first.
- **`Build/` is engine output.** Do not edit or rename its files, and do not add them to
  `ASSETS`. To update the game, replace `play/` with the new build as a whole, run the
  checker, and correct the download size on the page if it says the figure is off. Check
  that the credits quoted on the page still match the ones the new build shows.
- **Check a rebuild in a private window,** or with DevTools' "Disable cache" on. GitHub
  Pages lets browsers reuse files for 10 minutes, and the build's file names never change,
  so a browser that loaded the old game shortly before the push can mix old code with new
  data until that runs out. Unity's "Name Files As Hashes" option would avoid it in future
  builds.
- **`robots.txt` keeps `play/` out of search results,** so searchers land on the page with
  the warning and the credits, not on the bare game.
- **No server settings needed.** The `.unityweb` files are gzip compressed and the build
  has Unity's decompression fallback on, so GitHub Pages serves them as plain files and the
  loader unpacks them in JavaScript. `.gitattributes` marks them binary.
- **It will not start off disk.** Browsers refuse the requests the game makes to load its
  own files from `file://`. To try it before pushing, run the `python -m http.server` line
  above and open `http://localhost:8000/games/neon-keys/`.
- **Every rebuild adds the full build to the git history**, since the files are binary and
  change completely. Fine at this size, but worth knowing before shipping many builds.

## Editing content

It is HTML. Open the page and change the words.

- **Add a nav item.** Edit the `.nav` list, the `.mobile-nav` list and the footer's
  Explore list, in all eight pages, then run the checker. Remember that `404.html` keeps
  root-absolute paths and that its footer is deliberately stripped.
- **Add a page.** Copy an existing one, replace the `<main>`, update the `<title>`, the
  meta description, the canonical and the `og:url`, add it to the nav and to
  `sitemap.xml`, and register it in both `PAGES` and `EXPECTED_CURRENT` in
  `tools/check.py`. Missing the second one is the easy mistake: the page still passes the
  link checks and silently skips its own aria-current check.
- **Add an image.** Drop it in `site/assets/img/`, or `site/assets/media/` if it shows
  our work, and reference it relatively. Prefer
  WebP, export **lossy**, and always set `width` and `height` so the layout does not shift
  while loading. The previous version of this site shipped lossless WebP photos that were
  four to seven times larger than their JPEG originals.

The icons and the social card (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`,
`icon-512.png`, `og-card.png`) were generated with Pillow rather than drawn by hand, so
they are quick to regenerate if the brand shifts.

### Known optional improvement

The three fonts ship as TTF, about 165 KB together. Converting them to WOFF2 would roughly
halve that. It needs `fonttools` and `brotli` installed locally, one time, to produce files
that then get committed. The site itself stays dependency-free either way.

## Browser support

Current Chrome, Edge, Firefox and Safari, plus their mobile equivalents. The CSS uses
`color-mix()`, `clamp()`, `aspect-ratio` and `:has()`, all baseline supported since 2023.
Nothing here needs a polyfill.

Two things are extras that a browser either has or quietly goes without: the cross-fade
between pages (`@view-transition`) and the progress hairline under the header (a
scroll-driven animation, behind `@supports`). Neither is needed to use the site.

## History

Through 2026 this was a React 19, Vite, Tailwind 4 and shadcn/ui application: 47 Radix
component wrappers, Framer Motion, Recharts, Embla and a patched router, all to render four
pages of static text. It was rebuilt as flat files in August 2026 to cut the dependency
surface to zero. In December 2026 it was redesigned around showing the work: footage of
the browser games, a live hero, a Technology page, and one stylesheet again in place of
two. Later that month Twigspark and its Content Studio were added. The old implementation is in the git history if it is ever wanted back.

## License

Site code is MIT. Studio brand assets, logos and game art are copyright Cat Splat Studios
Inc and are not covered by that licence.
