# RPG Action Bar (Foundry VTT)

> **Work in progress: art to come.** The frame, background and button art included now are simple placeholders. Everything else works, but it hasn't been tried in a live world yet.

A video-game style bar at the bottom of the screen for **Pathfinder 1e**, and for D&D 3.5 through the **D35E** system.

- Shows the selected character's portrait, hit points (or wounds and vigor), spells left per day or spell points, and any other resource you pick.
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

The frame, background, button border and bar frame are all images the GM can replace in the module settings. The ones included are simple placeholders until the final art is done.

The frame is one painted picture. Open **9-slice frame tool** in the module settings, drag the guide lines onto the inside edge of the corners, and the bar cuts the picture into corners, edges and middle by itself. You don't need to cut it into nine files.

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
