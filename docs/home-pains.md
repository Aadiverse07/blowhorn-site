# Home page pains

The "Sound familiar?" section sits right under the home page hero. The hero headline
names one pain; this section takes it up, so the visitor sees their own problem
before any feature. The sections below it then read as answers.

- Copy: [`data/pains.json`](../data/pains.json), checked against
  [`schemas/pains.schema.json`](../schemas/pains.schema.json) by `make check-schemas`.
- Layout: [`layouts/_partials/home/pains.html`](../layouts/_partials/home/pains.html),
  called from `layouts/_partials/home/signal.html`.
- Styles: "Sound familiar?" in `assets/css/home-signal.css`.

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
