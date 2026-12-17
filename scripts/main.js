// Entry point: settings, keybindings, and the hooks that keep the bar up to date.
import { MODULE_ID, MAX_SLOTS, t } from "./constants.js";
import { registerSettings } from "./settings.js";
import { applyArt } from "./art.js";
import { ActionBar } from "./bar.js";
import { openSlicer, slicerMenuClass } from "./slicer.js";
import { getAdapter } from "./adapters.js";

const bar = new ActionBar();

Hooks.once("init", () => {
  registerSettings(
    () => { applyArt(); bar.refresh(); },
    async () => {
      // "Reset position" is a one-shot checkbox: clear the saved spot, then untick it.
      if (game.settings.get(MODULE_ID, "resetPosition")) {
        await game.settings.set(MODULE_ID, "position", {});
        await game.settings.set(MODULE_ID, "resetPosition", false);
      }
      applyArt();
      bar.refresh();
    }
  );

  game.settings.registerMenu(MODULE_ID, "slicer", {
    name: t("Slicer.menuName"),
    label: t("Slicer.menuLabel"),
    hint: t("Slicer.menuHint"),
    icon: "fas fa-border-all",
    type: slicerMenuClass(),
    restricted: true,
  });

  // One keybinding per slot, with no keys assigned, so nothing clashes with Foundry's own 1-0 macro bar.
  // Assign keys under Configure Controls.
  for (let i = 0; i < MAX_SLOTS; i++) {
    game.keybindings.register(MODULE_ID, `slot${i + 1}`, {
      name: t("Keys.slot", { n: i + 1 }),
      editable: [],
      onDown: () => { bar.useSlot(i, null); return true; },
    });
  }

  game.modules.get(MODULE_ID).api = { bar, openSlicer, refresh: () => bar.refresh() };
});

Hooks.once("ready", () => {
  if (!getAdapter()) {
    console.warn(`${MODULE_ID} | System "${game.system.id}" is not supported; the bar stays hidden.`);
    return;
  }
  applyArt();
  bar.render();
});

const refresh = () => bar.refresh();
const isShown = actor => !!actor && !!bar.actor && (actor === bar.actor || actor.uuid === bar.actor.uuid);

Hooks.on("canvasReady", refresh);
Hooks.on("controlToken", refresh);
Hooks.on("updateActor", actor => { if (isShown(actor)) refresh(); });
Hooks.on("updateToken", tokenDoc => { if (isShown(tokenDoc.actor)) refresh(); });
for (const h of ["createItem", "updateItem", "deleteItem"]) {
  Hooks.on(h, item => { if (isShown(item.parent)) refresh(); });
}
Hooks.on("updateUser", user => { if (user.isSelf) refresh(); });
Hooks.on("updateMacro", refresh);
