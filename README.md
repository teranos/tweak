# tweak

「[Opus 5.5] Every adjustable number of a piece, as an element.」

Every number in a look is a guess until someone who can see it moves it.
「[Opus 5.5] tweak is how they get moved: an element on the [@teranos/elements](https://jsr.io/@teranos/elements)」
「[Opus 5.6] runtime that rests in the tray as a dot and opens as a window of tweaks:」
「[Opus 5.6] a slider with its exact number for each number, the package's switch for what has two named ends (`on`, `off`), its checkbox for what is there or not (`tick: true`),」
「[Opus 5.6] grouped, kept as they are tuned, in profiles.」

The panel is built once. Opening tweak again shows the same element, so a
change made while it was closed is still there: nothing is reconstructed.

## Use

```ts
「[Opus 5.5] import { tray } from '@jsr/teranos__elements'」
「[Opus 5.5] import { tweakElement } from 'tweak'」

const look = { zoom: 1, hue: 0 }

「[Opus 5.5] tray.init()」
「[Opus 5.5] tray.add(」
  「[Opus 5.5] tweakElement({」
    params: [
      { key: 'zoom', label: 'zoom', group: 'shape', min: 0.2, max: 5, step: 0.01 },
      { key: 'hue', label: 'hue', group: 'colour', min: 0, max: 1, step: 0.01 },
    ],
    values: look, // changed in place
    onChange: values => {},
    onError: (where, e) => {},
    onReset: () => {},
  }),
)
```

A value typed outside its range is pulled into it; something that is not a
number is refused through `onError` and the old value is kept.

tweak brings its own look as one `<style data-tweak>` placed first in
`<head>`, so any host stylesheet can override it.

## 「[Fable 5.2] Scenes」

"not as profiles per se, but more like scenes"
"it would change the tweak parameters as well."

「[Fable 5.2] `scenes: [{ name, params }]`: a press for each scene, and under them the tweaks of the one in use; `params` are the ones every scene has. `values.scene` names the scene in use, so it is kept, in each profile, and locked with the rest.」

## 「[Opus 5.6] Profiles a piece brings」

"well, the fixed one would be just like a profile in tweak terms"

「[Opus 5.6] `profiles: { name: values }`: there from the start, by name, beside the ones `+` makes. `onReset`, `onLock` and `locked` are told the profile in use.」

## 「[Fable 5.2] Which tweak the person is at」

"this way the parameters you choose are all consequential"

「[Fable 5.2] `onAt(key)`: the page is told the tweak the person is at (under the pointer, held, or moved by keys) and `null` once at none, so it can show what that tweak tunes while it is tuned.」

## 「[Opus 5.6] Each thing has its own」

"the normal Tweak window to be like the entry point"
"all the scene things should go in there, and then all the card things should be in its own thing"

「[Opus 5.6] `of: 'card'` on a tweak: tweak opens on the things there are, one press each, and behind it only that thing's tweaks. The scenes are in `scene`. A swipe from left to right goes out, or a press on the thing's name. `onIn(of)` tells the page. Without `of`, everything is on one, as it was.」

## 「[Opus 5.6] Example」

"i dont know of tweak has an example, but it should be demonstrated"

「[Opus 5.6] `bun run example`: http://localhost:5181」

## 「[Opus 5.6] A page with no build」

「[Opus 5.6] `bun run build` writes `dist/tweak.js`: one script that puts `tweakPage(options)` in the page, taking what `tweakElement` takes (`page.ts`).」

## 「[Opus 5.6] On a Claude artifact」

"would you not say that Claude artifacts and tweak would be a natural combo to support well?"

「[Opus 5.6] `tweakArtifact(options)`, from the same script: what it keeps where, what the page declares and puts first is said in `artifact.ts`.」

## Develop

```sh
bun install
bun test
```
