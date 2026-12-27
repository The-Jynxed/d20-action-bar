// Settings. Art settings are world settings (the GM sets them, every player sees the same art).
// Layout settings are client settings (each player sets their own size, position and slot count).
// Only "enabled" is listed on Foundry's settings page. The rest are in the bar's own menu (menu.js) and the
// GM's art window (artwindow.js), which both read and write these same settings.
import { MODULE_ID, ART, MAX_SLOTS, t } from "./constants.js";

export function registerSettings(onArtChange, onLayoutChange, onToggle) {
  const art = (key, def, extra = {}) =>
    game.settings.register(MODULE_ID, key, {
      name: t(`Settings.${key}.Name`),
      hint: t(`Settings.${key}.Hint`),
      scope: "world",
      config: false,
      default: def,
      onChange: onArtChange,
      ...extra,
    });
  const image = (key, def) => art(key, def, { type: String, filePicker: "image" });
  const px = (key, def, max = 128) => art(key, def, { type: Number, range: { min: 0, max, step: 1 } });

  const repeatChoices = {
    stretch: t("Repeat.stretch"),
    repeat: t("Repeat.repeat"),
    round: t("Repeat.round"),
    space: t("Repeat.space"),
  };

  // Main panel frame: one 9-slice image (corners, edges, middle in a single picture).
  image("frameImage", `${ART}/frame-9slice.svg`);
  // Slice insets in pixels of the source image, CSS order: "top right bottom left" or one number for all.
  art("frameSlice", "72", { type: String });
  px("frameWidth", 28);
  art("frameRepeat", "stretch", { type: String, choices: repeatChoices });
  // Panel background: a seamless tile drawn behind everything inside the frame.
  image("backgroundImage", `${ART}/wood-tile.svg`);
  px("backgroundTile", 384, 1024);
  // How far the wood runs under the frame, for frame pictures with see-through parts.
  px("backgroundUnder", 0, 64);

  // Icon border: drawn over each action button at full size. An SVG stays sharp at any size.
  image("slotBorder", `${ART}/slot-border.svg`);
  px("slotInset", 5, 24);
  // Resource bar frame (9-slice, same idea as the panel frame).
  image("barImage", `${ART}/bar-9slice.svg`);
  art("barSlice", "16", { type: String });
  px("barWidth", 4, 32);

  // Optional fill textures. Blank = built-in color gradient.
  image("hpFill", `${ART}/fill-health.svg`);
  image("spellFill", `${ART}/fill-mana.svg`);
  image("resourceFill", `${ART}/fill-resource.svg`);

  // Glass spheres. Four square pictures stacked on each other; only the liquid is cut off at the current level.
  image("orbBack", `${ART}/orb-back.svg`);
  image("orbHealth", `${ART}/orb-health.svg`);
  image("orbMana", `${ART}/orb-mana.svg`);
  image("orbGlass", `${ART}/orb-glass.svg`);
  image("orbRing", `${ART}/orb-ring.svg`);
  // Ring drawn over the round portrait.
  image("portraitRing", `${ART}/orb-ring.svg`);

  // ---- Client (per player) ----
  const client = (key, type, def, extra = {}) =>
    game.settings.register(MODULE_ID, key, {
      name: t(`Settings.${key}.Name`),
      hint: t(`Settings.${key}.Hint`),
      scope: "client",
      config: false,
      type,
      default: def,
      onChange: onLayoutChange,
      ...extra,
    });

  client("enabled", Boolean, true, { config: true, onChange: onToggle });
  // Which character shows. The default and second characters themselves are picked with the sliders icon on a bar.
  client("showDefault", Boolean, true);
  client("followTurn", Boolean, false);
  client("secondBar", String, "off", {
    choices: { off: t("Second.off"), minion: t("Second.minion"), two: t("Second.two") },
  });
  // "side" is above the left end of the main bar, where WoW Forever has its pet bar.
  client("secondPlace", String, "side", { choices: { side: t("Place.side"), center: t("Place.center") } });
  client("secondSlots", Number, 10, { range: { min: 1, max: 12, step: 1 } });
  // Buttons a little over half the size of the main bar's.
  client("secondScale", Number, 0.58, { range: { min: 0.4, max: 1.5, step: 0.01 } });
  client("slotCount", Number, 12, { range: { min: 1, max: MAX_SLOTS, step: 1 } });
  client("slotsPerRow", Number, 12, { range: { min: 1, max: MAX_SLOTS, step: 1 } });
  client("slotSize", Number, 48, { range: { min: 28, max: 96, step: 2 } });
  client("scale", Number, 1, { range: { min: 0.5, max: 2, step: 0.05 } });
  client("showOrbs", Boolean, true);
  client("orbSize", Number, 144, { range: { min: 64, max: 220, step: 4 } });
  client("showPortrait", Boolean, true);
  client("showNumbers", Boolean, true);
  // Take the macro bar's place. On by default from Foundry v14, where the bottom of the screen was redesigned.
  // Needs a reload, because number keys 1-0 are only handed to this bar when it replaces the macro bar.
  client("replaceHotbar", Boolean, (game.release?.generation ?? 12) >= 14);
  // Fading: "off" keeps the bar on screen (default); "foundry" fades it along with Foundry's own interface
  // (Foundry v13+); "hover" fades it whenever the mouse isn't over it.
  client("fadeMode", String, "off", {
    choices: { off: t("Fade.off"), foundry: t("Fade.foundry"), hover: t("Fade.hover") },
  });
  client("fadeOpacity", Number, 0.25, { range: { min: 0, max: 1, step: 0.05 } });
  client("lockBar", Boolean, false);
  // What a button does when its feature has nothing to use.
  client("emptyUse", String, "sound", { choices: { sound: t("Empty.sound"), macro: t("Empty.macro") }, onChange: () => {} });

  // Errors from using the bar, per world and player. log.js reads and writes it.
  game.settings.register(MODULE_ID, "errorLog", { scope: "client", config: false, type: Object, default: {} });

  // Where the player dragged each bar to. Not shown in the settings window.
  for (const key of ["position", "secondPosition"]) {
    game.settings.register(MODULE_ID, key, {
      scope: "client",
      config: false,
      type: Object,
      default: {},
      onChange: onLayoutChange,
    });
  }
}
