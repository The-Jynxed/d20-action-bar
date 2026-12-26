# RPG Action Bar (Foundry VTT)

> **Work in progress.** The wood, gold and glass art included now is a stand-in until the final art is done.

A video-game style bar at the bottom of the screen for **Pathfinder 1e**, and for D&D 3.5 through the **D35E** system.

- Shows the selected character's portrait, hit points (or wounds and vigor), spells left per day or spell points, and any other resource you pick.
- Health and mana (your first set of spells or spell points) are glass spheres at the ends of the bar, and the liquid drops as you use them up. Temporary hit points show as a gold arc on the left edge, nonlethal damage as a lilac arc on the right edge. Turn off **Health and mana as spheres** to get straight bars instead.
- Drag items, attacks, spells, skills, saves and macros from the character sheet onto the buttons. Click a button to use it.
- Buffs toggle on and off from the bar.
- Each player keeps their own buttons for each character.
- Right-click a button to open its sheet, post it to chat, or remove it.
- Drop macros on it too, so it can stand in for Foundry's macro bar.
- Drag the bar by its handle to move it, or lock it in place.

## Replacing the macro bar

On Foundry v14 the bar takes the macro bar's place by default. Number keys 1–0 use its first ten buttons, and each button shows its key in the corner. Foundry's macro bar comes back whenever there's no character to show, for example a GM with no token selected. Turn this off with **Replace Foundry's macro bar** in the module settings. It's off by default on v12 and v13, where buttons have no keys until you set them under **Configure Controls**.

The bar stays on screen by default. **Fade the bar** in the module settings can make it fade along with the rest of Foundry's interface, or whenever the mouse isn't over it.

## Art

Every picture is an image the GM can replace in the module settings, one at a time. SVG and PNG both work, so a scanned drawing with a see-through background is fine. The included art is in `assets/default`; the older placeholders are still in `assets/placeholder`.

### Using your own art

The GM sets the art, and every player sees the same art.

1. **Upload your images.** In Foundry, open any file picker (for example the folder button next to a setting) and upload your files into a folder of your own, such as `action-bar-art/`. Don't put them inside the module's own folder (`modules/d20-action-bar/`): updating the module replaces that folder and your files would be lost. PNG and WebP work for everything; SVG is best for the button border.
2. **Point the settings at them.** Go to **Game Settings → Configure Settings → RPG Action Bar (PF1 / 3.5)** and use the folder button next to each image setting to pick your file.
3. **Set the frame cuts.** For the panel frame and bar frame, click **Open tool** next to **9-slice frame tool** in the same settings window (see below).

| Setting | What it is | What to make |
|---|---|---|
| **Frame image (9-slice)** | The border around the whole bar | One picture of a complete frame: four corners, four edges. The middle isn't drawn, so it can be anything; the background shows there instead. The included one is 240×240 with corners 72px in. For a PNG, 480×480 with corners 144px in works well. |
| **Panel background** | The texture behind the bars and buttons, inside the frame | A seamless tile (its left edge matches its right, its top matches its bottom). It repeats at **Background tile size**, 384px by default; 0 uses the image's own size. |
| **Button border (SVG or PNG)** | Drawn on top of every button, stretched to the button's size | A square border with a transparent middle so the icon shows through. **Icon inset** sets how far in the icon sits, so it doesn't poke out under the border. An SVG stays sharp at any button size. |
| **Bar frame image (9-slice)** | The border around each health, spell and resource bar | A small frame, cut the same way as the panel frame. The middle isn't drawn; the bar's fill shows there. The included one is 96×48 with corners 16px in. |
| **Health / Spell / Resource fill texture** | Optional pattern for the coloured part of each bar | A strip that tiles left to right and is stretched to the bar's height. Leave blank to use the built-in red, blue and gold. |
| **Sphere: empty glass** | The bottom layer of both spheres, where the liquid has run out | A dark circle in a square picture, 512×512 for a PNG. |
| **Sphere: health liquid / mana liquid** | The liquid in each sphere. The bar hides the top part as the value drops | A full circle in a square picture, 82% of the picture's width and centered. |
| **Sphere: glass highlight** | The white shine, on top of the liquid at every level | Just the shine, the rest see-through. |
| **Sphere: ring / Portrait ring** | The ring around both spheres and the portrait | A ring in a square picture with a see-through middle. |

### The 9-slice frame tool

A 9-slice image is one picture that the bar cuts into nine pieces: four corners that never stretch, four edges that stretch or repeat along each side, and a middle. That's how one picture fits a bar of any width. You don't need to cut it into nine files yourself.

1. Open **Game Settings → Configure Settings → RPG Action Bar (PF1 / 3.5)** and click **Open tool** next to **9-slice frame tool**.
2. Choose **Panel frame** or **Bar frame**, then **Browse** to your image.
3. Drag the four pink lines onto the inside edge of your corners. Everything outside the lines is a corner or an edge.
4. Watch the two previews. If a corner looks stretched, move its line further in.
5. Set **Thickness** (how thick the frame is drawn on screen) and **Edges** (stretch, tile, tile to fit whole copies, or tile with gaps), then **Save**.

The same numbers can be typed in directly in the settings: **Frame slice insets** and **Bar slice insets** take one number for all sides, or four as `top right bottom left` in pixels of your image.

To go back to the included art, set an image back to its original path:

- Frame: `modules/d20-action-bar/assets/default/frame-9slice.svg` (slice `72`, thickness `28`)
- Background: `modules/d20-action-bar/assets/default/wood-tile.svg`
- Button border: `modules/d20-action-bar/assets/default/slot-border.svg`
- Bar frame: `modules/d20-action-bar/assets/default/bar-9slice.svg` (slice `16`, thickness `4`)
- Spheres: `orb-back.svg`, `orb-health.svg`, `orb-mana.svg`, `orb-glass.svg` and `orb-ring.svg` in the same folder

Leaving an image setting empty draws nothing for that part.

## Install

In Foundry's setup screen, go to **Add-on Modules → Install Module**, paste this into **Manifest URL**, and click **Install**:

```
https://github.com/The-Jynxed/d20-action-bar/releases/latest/download/module.json
```

Then open your world and enable **RPG Action Bar (PF1 / 3.5)** in *Manage Modules*.

## Compatibility

- **Foundry v14** with Pathfinder 1e **v12**
- **Foundry v12 or v13** with Pathfinder 1e **v11**
- D35E support is untested.
