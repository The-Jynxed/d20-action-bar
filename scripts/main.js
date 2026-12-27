// Entry point: settings, keybindings, and the hooks that keep the bar up to date.
import { MODULE_ID, MAX_SLOTS, t } from "./constants.js";
import { registerSettings } from "./settings.js";
import { applyArt } from "./art.js";
import { ActionBar } from "./bar.js";
import { openSlicer } from "./slicer.js";
import { openMenu, menuClass } from "./menu.js";
import { openArt, artWindowClass, refreshArt } from "./artwindow.js";
import { getAdapter } from "./adapters.js";
import { barTargets, dismissTurn } from "./targets.js";
import { readMessages } from "./log.js";
import { openLog } from "./logwindow.js";

const bar = new ActionBar({ id: "d20ab", target: () => barTargets().main });
const second = new ActionBar({ id: "d20ab-second", target: () => barTargets().second, above: bar });

/** Redraws both bars at most once per animation frame. The main bar goes first, because the second one sits on it. */
let queued = false;
const refresh = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    bar.render();
    second.render();
  });
};

Hooks.once("init", () => {
  registerSettings(
    () => { applyArt(); refresh(); refreshArt(); },
    refresh,
    () => {
      refresh();
      // Keep the toolbar button in step when the bar is switched somewhere else.
      if ((game.release?.generation ?? 12) >= 13) ui.controls?.render?.({ reset: true });
      else ui.controls?.initialize?.();
    }
  );

  // Two buttons on Foundry's settings page: the bar's menu for everyone, and the art window for the GM.
  game.settings.registerMenu(MODULE_ID, "menu", {
    name: t("Panel.title"),
    label: t("Panel.open"),
    hint: t("Panel.entryHint"),
    icon: "fas fa-sliders",
    type: menuClass(() => bar),
    restricted: false,
  });
  game.settings.registerMenu(MODULE_ID, "art", {
    name: t("Art.title"),
    label: t("Art.open"),
    hint: t("Art.entryHint"),
    icon: "fas fa-palette",
    type: artWindowClass(),
    restricted: true,
  });

  // One keybinding per slot. When this bar replaces the macro bar, buttons 1-10 take the number keys 1-0 the
  // macro bar used. They run first, and only while the bar is showing; with no character on the bar the keys
  // fall through to Foundry's macros as usual. Otherwise no keys are assigned. Change them under Configure Controls.
  const replacing = game.settings.get(MODULE_ID, "replaceHotbar");
  const DIGITS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"];
  for (let i = 0; i < MAX_SLOTS; i++) {
    game.keybindings.register(MODULE_ID, `slot${i + 1}`, {
      name: t("Keys.slot", { n: i + 1 }),
      editable: replacing && DIGITS[i] ? [{ key: DIGITS[i] }] : [],
      precedence: CONST.KEYBINDING_PRECEDENCE.PRIORITY,
      onDown: () => {
        if (!bar.actor) return false;
        bar.useSlot(i, null);
        return true;
      },
    });
  }

  // Keys for the small second bar, and one to switch the bars on and off. None are set until the player picks them.
  for (let i = 0; i < 12; i++) {
    game.keybindings.register(MODULE_ID, `second${i + 1}`, {
      name: t("Keys.second", { n: i + 1 }),
      editable: [],
      precedence: CONST.KEYBINDING_PRECEDENCE.PRIORITY,
      onDown: () => {
        if (!second.actor || i >= second.slotCount) return false;
        second.useSlot(i, null);
        return true;
      },
    });
  }
  game.keybindings.register(MODULE_ID, "toggle", {
    name: t("Keys.toggle"),
    editable: [],
    onDown: () => {
      toggleBars();
      return true;
    },
  });

  game.modules.get(MODULE_ID).api = { bar, second, openMenu: group => openMenu({ bar, group }), openArt, openSlicer, openLog, refresh, toggle: toggleBars };
});

/** Each player's own switch. Off gives Foundry's macro bar back. */
const toggleBars = (on = !game.settings.get(MODULE_ID, "enabled")) => game.settings.set(MODULE_ID, "enabled", !!on);

/** A switch in the token tools on the left of the screen, for every player. */
Hooks.on("getSceneControlButtons", controls => {
  if (!getAdapter()) return;
  const tool = {
    name: "d20ab-toggle",
    title: t("Ui.toggle"),
    icon: "fas fa-grip",
    toggle: true,
    active: game.settings.get(MODULE_ID, "enabled"),
  };
  if (Array.isArray(controls)) {
    // Foundry v12
    controls.find(c => c.name === "token")?.tools.push({ ...tool, onClick: on => toggleBars(on) });
  } else if (controls.tokens?.tools) {
    controls.tokens.tools[tool.name] = { ...tool, order: 90, onChange: (event, on) => toggleBars(on) };
  }
});

// Load the art as soon as the settings can be read. "ready" only comes once the map has loaded, which can take
// a minute, and the bar is already on screen by then.
Hooks.once("setup", () => {
  if (getAdapter()) applyArt();
});

Hooks.once("ready", () => {
  if (!getAdapter()) {
    console.warn(`${MODULE_ID} | System "${game.system.id}" is not supported; the bar stays hidden.`);
    return;
  }
  readMessages();
  applyArt();
  refresh();
});

const isShown = actor => !!actor && [bar, second].some(b => b.actor && (actor === b.actor || actor.uuid === b.actor.uuid));

Hooks.on("canvasReady", refresh);
Hooks.on("controlToken", (token, controlled) => {
  if (controlled) dismissTurn();
  refresh();
});
// Turns, for "jump to whoever's turn it is".
for (const h of ["combatStart", "updateCombat", "deleteCombat", "updateCombatant", "deleteCombatant"]) Hooks.on(h, refresh);
Hooks.on("updateActor", actor => { if (isShown(actor)) refresh(); });
Hooks.on("updateToken", tokenDoc => { if (isShown(tokenDoc.actor)) refresh(); });
// A shown character can go away.
Hooks.on("deleteActor", refresh);
Hooks.on("deleteToken", refresh);
for (const h of ["createItem", "updateItem", "deleteItem"]) {
  Hooks.on(h, item => { if (isShown(item.parent)) refresh(); });
}
Hooks.on("updateUser", user => { if (user.isSelf) refresh(); });
Hooks.on("updateMacro", refresh);
// When Foundry redraws its macro bar, put this bar back in its place.
Hooks.on("renderHotbar", refresh);
