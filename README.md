<div align="center">

<img src="site/icon.svg" width="88" height="88" alt="">

# Shadow Cutout

A Photoshop script that lifts your subject off a plain background and keeps its real shadow.

**[See it and download](https://projects.skrabek.com/shadow-cutout/)** · [More projects](https://projects.skrabek.com/) · Made by [Skrabek](https://skrabek.com/)

<a href="https://projects.skrabek.com/shadow-cutout/"><img src=".github/readme/shadow-layers.gif" alt="A photo of a pomegranate comes apart into a Subject layer and a Subject Shadow layer, then sits on a new colour, followed by a bearded dragon, a gecko and a bunch of lychees"></a>

</div>

## The shadow in the photo, not a copy of it

| The photo | **Shadow Cutout** | Remove Background | Remove Background + Drop Shadow |
| :---: | :---: | :---: | :---: |
| <img src=".github/readme/compare/apple-photo.jpg" alt="An apple with a long, flat shadow: the photo"> | <img src=".github/readme/compare/apple-shadow-cutout.jpg" alt="An apple with a long, flat shadow: Shadow Cutout"> | <img src=".github/readme/compare/apple-remove-background.jpg" alt="An apple with a long, flat shadow: Remove Background"> | <img src=".github/readme/compare/apple-drop-shadow.jpg" alt="An apple with a long, flat shadow: Remove Background and a Drop Shadow"> |
| <img src=".github/readme/compare/gecko-photo.jpg" alt="A gecko in mid-step: the photo"> | <img src=".github/readme/compare/gecko-shadow-cutout.jpg" alt="A gecko in mid-step: Shadow Cutout"> | <img src=".github/readme/compare/gecko-remove-background.jpg" alt="A gecko in mid-step: Remove Background"> | <img src=".github/readme/compare/gecko-drop-shadow.jpg" alt="A gecko in mid-step: Remove Background and a Drop Shadow"> |
| <img src=".github/readme/compare/lychee-photo.jpg" alt="A hand holding a bunch of lychees: the photo"> | <img src=".github/readme/compare/lychee-shadow-cutout.jpg" alt="A hand holding a bunch of lychees: Shadow Cutout"> | <img src=".github/readme/compare/lychee-remove-background.jpg" alt="A hand holding a bunch of lychees: Remove Background"> | <img src=".github/readme/compare/lychee-drop-shadow.jpg" alt="A hand holding a bunch of lychees: Remove Background and a Drop Shadow"> |

A Drop Shadow can only repeat the subject’s outline. The real one follows the light.

## Use it

Download `Studio Subject Photography/CutoutWithShadow.jsx`. In Photoshop, choose **File > Scripts > Browse** and pick it.

- **With a photo open**, you get two new layers: `Subject` and `Subject Shadow`. The photo is hidden, not changed, and one undo removes everything. If you select the subject first, it uses your selection. Otherwise it runs Select Subject.
- **With nothing open**, it asks for a folder and saves a transparent PNG of every photo in a new `Cutouts` folder inside it.

To keep it in the Scripts menu, put it in Photoshop's `Presets/Scripts` folder and restart Photoshop.

You don't pick any colours. The script works out the backdrop from the photo, whether it is white, grey, coloured or unevenly lit.

Four settings are at the top of the file: how strong the shadow is, how much paper colour to take out of edges and hair, how far below the paper's brightness still counts as paper, and which backdrops to expect. Set `BACKDROP` to `"white"` to skip the backdrop step.

## The scripts

| File | What it does |
| --- | --- |
| `CutoutWithShadow.jsx` | The full cutout: a solid subject over its own soft shadow |
| `IsolateSubject.jsx` | An earlier script: copies the subject out by brightness |
| `ShadowOnlyTransparency.jsx` | An earlier script: turns the photo into a transparent shadow |

## How it works

The subject comes from your selection or Select Subject, cleaned with Decontaminate Colors. The shadow is a black layer whose opacity comes from how dark the photo is at each point, measured against the paper. If the backdrop isn't plain white, the script first fits a smooth surface to the empty parts and divides the photo by it, which turns the backdrop white and leaves the shadow. The subject covers the shadow, so it stays solid.

## Limits

- The backdrop needs to be plain, with some of it showing around the subject. Texture and patterns of light count as shadow, and a busy background is refused.
- The backdrop should be one colour. Where two meet, the darker one or the join can stay as a faint tint. Pools of light and strong falloff can too.
- Clear or tinted parts, such as sunglasses lenses, keep the backdrop colour that shows through them.
- Tested on ten real photos on mustard, yellow, orange, pink, purple, blue and red. The one on red, half in bright sun and half in shade, was refused.
- Select Subject can miss loose powder or a white plate on white. Strongly coloured parts that were missed set off a warning.
- Shadows come out black, so coloured light turns grey.
- Tested on Windows in Photoshop 2026 (27.9) and the 28.2 beta. Not tested on a Mac.
- Photoshop may use Adobe's cloud for Select Subject, depending on Preferences > Image Processing.

## The page

`site/` is the page. The projects site copies it, with the script, when it builds. Its photos are from Unsplash, credited on the page. The comparison pictures were made in the Photoshop 28.2 beta with Remove Background, and with Remove Background plus a hand-matched Drop Shadow.

Not made or endorsed by Adobe.
