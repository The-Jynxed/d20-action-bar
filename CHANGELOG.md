# Changelog

## 0.5.0
- A button for a feature with nothing to use (like a movement bonus) no longer shows two red errors. It plays a short sound, or opens a window that makes a macro for the button. Pick which under Buttons and keys, Features with nothing to use.
- A button with its own macro keeps its picture and runs the macro as the character on that bar. Right-click it to edit the macro or stop using it.
- Error log in the bar's menu: what went wrong with a button, what to try, where it came from and the technical details. Save it as a file to share it. Each player has their own, and it keeps the last 50.
- When Pathfinder already shows a message about a problem, the bar no longer adds a second one.
- Fixed: picking Side for a small bar you had dragged away did nothing if it was already set to Side.

## 0.4.0
- The small bar is smaller. Its health and second bar now sit in a thin strip over the buttons, instead of beside them. The name moved to the portrait's tooltip.
- New option, Place: put the small bar at the side (above the left end of the main bar, the new default) or in the center.
- The small bar's text and thin lines are drawn at their real size, so they stay sharp.
- A small bar you moved or resized yourself keeps that place and size.

## 0.3.0
- Each player can switch the bar on and off from the token tools, or with a key.
- Pick a default character to show when no token is selected, or show nothing.
- Optional second, smaller bar: Minion (your character stays on the main bar, whoever you select goes on the small one) or Two characters.
- Optional jump to the character whose turn it is.
- The sliders icon on the bar opens a menu with submenus for characters, bars, size, look and keys. Foundry's settings page is down to an on/off switch and a button for the menu. Settings you already changed carry over.
- GM art window: a picture of every piece, with Choose and Reset for each.
- New setting: Background under the frame, for frame pictures with see-through parts.
- Fixed: the art was missing until the map finished loading.
- Fixed: two buttons dropped in quick succession could lose the first one.
- Key numbers and charges no longer hide under the button's corners.
- Saving the bar picker without changing the ticks no longer fixes the choice of bars.

## 0.2.0
- New default art: a wood plate with a gold border, a matching button border, and a repeating wood background, all SVG.
- Health and mana (the first set of spells) can show as glass spheres with a liquid level. Straight bars are still there as an option.
- New settings for each layer of the spheres and for the portrait ring. SVG and PNG both work.
- Fixed: picture addresses were looked up from the wrong folder, which could keep the frame, wood and button art from showing.
- Fixed: picture names with spaces, picked with Browse, now load.

## 0.1.0
- First version, with placeholder art.
