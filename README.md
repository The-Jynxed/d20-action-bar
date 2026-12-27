# RPG Action Bar (Foundry VTT)

> **Work in progress.** The wood, gold and glass art included now is a stand-in until the final art is done.
>
> Human art is still intended to come, but the artist is disabled and is limited, so please be patient. Feel free to use your own art. I encourage funding human artists.

A video-game style bar at the bottom of the screen for **Pathfinder 1e**, and for D&D 3.5 through the **D35E** system.

- Shows the selected character's portrait, hit points (or wounds and vigor), spells left per day or spell points, and any other resource you pick.
- Health and mana (your first set of spells or spell points) are glass spheres at the ends of the bar, and the liquid drops as you use them up. Temporary hit points show as a gold arc on the left edge, nonlethal damage as a lilac arc on the right edge. Turn off **Health and mana as spheres** to get straight bars instead.
- Drag items, attacks, spells, skills, saves and macros from the character sheet onto the buttons. Click a button to use it.
- Buffs toggle on and off from the bar.
- Each player keeps their own buttons for each character.
- Right-click a button to open its sheet, post it to chat, or remove it.
- Each player can switch the bar on and off for themselves: with the button in the token tools on the left of the screen, with a key set under **Configure Controls**, or on Foundry's settings page.
- Drop macros on it too, so it can stand in for Foundry's macro bar.
- Drag the bar by its handle to move it, or lock it in place.

## Settings

Click the sliders icon on the bar. A short menu opens, and each line has its own submenu. Changes show at once, and they're yours only.

| Submenu | What's in it |
|---|---|
| **Characters** | Your default character, the second bar, and jumping to whoever's turn it is |
| **Health and resources** | Which health, spell and resource bars show for this character |
| **Size and layout** | How many buttons, how big, and a button that puts the bars back in place |
| **Look** | Spheres, portrait, key numbers, fading |
| **Buttons and keys** | Replacing Foundry's macro bar, locking the bar, features with nothing to use, setting keys |
| **Art** (GM only) | Opens the art window, where every player's art is set |
| **Error log** | Opens a list of what went wrong with your buttons |

Foundry's own settings page has the on/off switch and a button that opens the same menu, so you can reach it with no bar on screen.

## Which character the bar shows

The bar shows the token you select. With nothing selected it shows your default character. These are each player's own choices, under **Characters** in the bar's menu:

| Setting | What it does | Normally |
|---|---|---|
| **Show them when nothing is selected** | Keeps your character up. Your default is the one assigned to you, or any other you pick: select them, open the menu on their bar and click **Use** under **My default character**. | On |
| **Jump to whoever's turn it is** | In combat, shows the character whose turn it is, if you control them. Selecting a token yourself wins until the next turn. A GM's bar skips characters whose player is online. | Off |
| **Second bar** | Adds a smaller bar above the main one (see below). | Off |

### The second bar

- **Minion:** your default character never leaves the main bar. Select a pet, summon or anyone else you control and their buttons show on the small bar.
- **Two characters:** the main bar follows what you select. The small bar keeps another character up: select them, open the menu on their bar and click **Use** under **Kept on the small bar**. Without one, it shows a second selected token, or your default character.

Clicking a button always acts as the character on that bar, whichever token is selected. The number keys drive the main bar. Keys for the second bar are blank until you set them under **Configure Controls**. The small bar sits above the left end of the main bar, close to where WoW has its pet bar. **Place** under **Size and layout** moves it to the center. Its buttons are a little over half the size of the main bar's, and it shows health and one more bar until you pick others under **Health and resources**. Change its size under **Size and layout**. Drag the small bar by its handle to put it somewhere else, and use **Put the bars back in place** under **Size and layout** to undo that.

Both bars use the same saved buttons for a character. Copies of the same unlinked token share their buttons, and each shows its own hit points.

## Features with nothing to use

Some features have no attack or use on them, like a movement bonus, and Pathfinder refuses to use them. **Features with nothing to use** under **Buttons and keys** decides what their buttons do:

- **Play a short sound:** only you hear it, at your own Interface volume.
- **Open a window to make a macro:** give the macro a name and what it does, and the button runs it from then on. It starts out posting the feature's description to chat. This needs your GM's permission to make macros.

Right-click the button to make a macro at any time, edit it, or stop using it.

## When something goes wrong

**Error log** in the bar's menu lists each problem with a button: the character, what went wrong, what to try and where it came from. **Save as file** writes it all to a text file with the technical details, without your server's address. It does have your character and item names in it. The list is yours alone, stays on your computer and keeps the last 50.

It covers the bar's own buttons, including messages from Pathfinder, Foundry or another module while a button is working. It doesn't list problems elsewhere in Foundry.

## Replacing the macro bar

On Foundry v14 the bar takes the macro bar's place by default. Number keys 1–0 use its first ten buttons, and each button shows its key in the corner. Foundry's macro bar comes back whenever there's no character to show, for example a GM with no token selected. Turn this off with **Replace Foundry's macro bar** under **Buttons and keys**. It's off by default on v12 and v13, where buttons have no keys until you set them under **Configure Controls**.

The bar stays on screen by default. **Fade the bar** under **Look** can make it fade along with the rest of Foundry's interface, or whenever the mouse isn't over it.

## Art

Every picture is an image the GM can replace in the art window, one at a time. Open it with **Art** in the bar's menu, or from Foundry's settings page. SVG and PNG both work, so a scanned drawing with a see-through background is fine. The included art is in `assets/default`; the older placeholders are still in `assets/placeholder`.

### Using your own art

The GM sets the art, and every player sees the same art.

1. **Upload your images.** In Foundry, open any file picker (for example **Choose** in the art window) and upload your files into a folder of your own, such as `action-bar-art/`. Don't put them inside the module's own folder (`modules/d20-action-bar/`): updating the module replaces that folder and your files would be lost. PNG and WebP work for everything; SVG is best for the button border.
2. **Pick them.** In the art window, click **Choose** on a piece and pick your file. **Reset** puts the included picture back.
3. **Set the frame cuts.** For the panel frame and bar frame, click **Cut lines** on that piece (see below).

| Piece | What it is | What to make |
|---|---|---|
| **Frame** | The border around the whole bar | One picture of a complete frame: four corners, four edges. The middle isn't drawn, so it can be anything; the background shows there instead. The included one is 240×240 with corners 72px in. For a PNG, 480×480 with corners 144px in works well. |
| **Wood** | The texture behind the bars and buttons, inside the frame | A seamless tile (its left edge matches its right, its top matches its bottom). It repeats at **Background tile size**, 384px by default; 0 uses the image's own size. If your frame picture has see-through parts, raise **Background under the frame** so no gap shows. |
| **Button border** | Drawn on top of every button, stretched to the button's size | A square border with a transparent middle so the icon shows through. **Icon inset** sets how far in the icon sits, so it doesn't poke out under the border. An SVG stays sharp at any button size. |
| **Bar frame** | The border around each health, spell and resource bar | A small frame, cut the same way as the panel frame. The middle isn't drawn; the bar's fill shows there. The included one is 96×48 with corners 16px in. |
| **Health / Spell / Resource fill** | Optional pattern for the coloured part of each bar | A strip that tiles left to right and is stretched to the bar's height. Leave blank to use the built-in red, blue and gold. |
| **Empty glass** | The bottom layer of both spheres, where the liquid has run out | A dark circle in a square picture, 512×512 for a PNG. |
| **Health liquid / Mana liquid** | The liquid in each sphere. The bar hides the top part as the value drops | A full circle in a square picture, 82% of the picture's width and centered. |
| **Highlight** | The white shine, on top of the liquid at every level | Just the shine, the rest see-through. |
| **Sphere ring / Portrait ring** | The ring around both spheres and the portrait | A ring in a square picture with a see-through middle. |

The numbers in bold, like **Icon inset**, are under **Fine-tuning** at the bottom of the art window.

### The 9-slice frame tool

A 9-slice image is one picture that the bar cuts into nine pieces: four corners that never stretch, four edges that stretch or repeat along each side, and a middle. That's how one picture fits a bar of any width. You don't need to cut it into nine files yourself.

1. In the art window, click **Cut lines** on **Frame** or **Bar frame**.
2. **Browse** to your image if you haven't picked it yet.
3. Drag the four pink lines onto the inside edge of your corners. Everything outside the lines is a corner or an edge.
4. Watch the two previews. If a corner looks stretched, move its line further in.
5. Set **Thickness** (how thick the frame is drawn on screen) and **Edges** (stretch, tile, tile to fit whole copies, or tile with gaps), then **Save**.

To go back to the included art, click **Reset** on a piece, or **Reset all art** at the bottom of the window. Your own files stay where they are.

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
