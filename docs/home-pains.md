# Home page pains

The "Sound familiar?" section sits right under the home page hero. The hero headline
names one pain; this section takes it up, so the visitor sees their own problem
before any feature. The sections below it then read as answers.

- Copy: [`data/pains.json`](../data/pains.json), checked against
  [`schemas/pains.schema.json`](../schemas/pains.schema.json) by `make check-schemas`.
- Layout: [`layouts/_partials/home/pains.html`](../layouts/_partials/home/pains.html),
  called from `layouts/_partials/home/signal.html`.
- Pictures: [`layouts/_partials/home/pain-art.html`](../layouts/_partials/home/pain-art.html)
  draws each pain's dock icon and both of its pictures, by the pain's `id`.
- Script: [`assets/js/pains.js`](../assets/js/pains.js), in the home page bundle
  (`make test-pains`).
- Styles: "Sound familiar?", "Pain art" and the stage in `assets/css/home-signal.css`.

## The stage

With motion allowed, the script turns the list into a stage: one pain at a time, a
floating picture of the pain that changes into a picture of the relief as the relief's
words arrive, over a soft glow that turns from warm to teal. A dock of tiles under the
stage picks the pain. It plays through the pains while the stage is in view and nobody
is pointing at it or focused in it, and the first pick stops it for good, until the
reader presses Play motion.

As served, with scripting off, or under `prefers-reduced-motion`, the section is a list
of every pain, each with both pictures and both texts, and no dock. Layout is decided by
CSS: the script only sets `data-live` on the stage, `is-on` on the pain shown and
`inert` on the rest, so every row stays in the page. Every row shares one grid cell, so
the stage is as tall as its tallest pain and nothing below it moves.

## A picture

- The pain side is a tired, generic tool: muted ink, coral where it hurts. Never a real
  competitor's interface or name.
- The relief side is the shared interface art (`interface-art.html`) wherever Blowhorn
  has a real surface for it, never a second drawing of that surface. Anything else is
  marked as an example ("Example data").
- Pictures are decorative (`aria-hidden`): the row's text says everything they show.
- A new pain needs its three drawings in `pain-art.html`; the build fails without them.

## A row

Each row is one pain and its relief, side by side (stacked on narrow screens):

| Field | What it says |
| --- | --- |
| `pain` | The pain, named in a few words. |
| `feels` | The pain in the visitor's own words, second person. A scene, not a claim about a competitor. |
| `relief` | What changes, in a few words. |
| `how` | What Blowhorn does about it. |
| `link` | Where the proof is: an on-page anchor (`#trust`) or a site path. A path that is not a page fails the build. |

`before_label` and `after_label` name the two sides. They show once above the list from
900px, and in every row below that; screen readers get them in every row.

## Writing a row

- Start from a pain the site already names: the hero variants in
  [`data/hero.json`](../data/hero.json) (their `identification` lines) and the `pains`
  of each role in [`data/roles.json`](../data/roles.json).
- Be on the visitor's side. Say what the day feels like, then what gets easier. Never
  blame the visitor, and never mock them.
- `how` states only what a public page already says, in the same words where it can.
  Sessions for some platforms stay on the computer, but not every sign-in does, so say
  where actions run ("in your own browser, on a computer you own"), not where every
  credential lives ([hero-variants.md](hero-variants.md)).
- No platform names, platform counts, plan names or prices: those are registry and
  pricing facts with their own sources.
- Marketing wording: "your own browser" and "computer", never a browser or operating
  system by name.
- Keep `feels` and `how` to about 30 words, three to six rows, and link each row to a
  different place.
