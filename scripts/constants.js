// Shared constants and small helpers.
export const MODULE_ID = "d20-action-bar";
export const ART = `modules/${MODULE_ID}/assets/placeholder`;

/** Highest number of action slots the settings allow. Keybindings are registered for this many. */
export const MAX_SLOTS = 24;

export const t = (key, data) =>
  data ? game.i18n.format(`D20AB.${key}`, data) : game.i18n.localize(`D20AB.${key}`);

export const setting = key => game.settings.get(MODULE_ID, key);

/** The actor the bar shows: the first selected token's actor, else the user's assigned character. */
export function currentActor() {
  const token = canvas?.tokens?.controlled?.[0];
  const actor = token?.actor ?? game.user.character ?? null;
  if (!actor || !actor.isOwner) return null;
  return actor;
}

/** Token document to pass to item use, so chat cards and templates come from the right token. */
export function currentTokenDoc(actor) {
  const token = canvas?.tokens?.controlled?.find(t => t.actor === actor);
  return token?.document ?? actor.token ?? actor.getActiveTokens?.(true, true)?.[0] ?? null;
}

/**
 * Per-actor storage key. Unlinked tokens share their base actor's id, so a bar set up
 * on a goblin works on every goblin token. Slots store item ids, not full uuids, for the same reason.
 */
export const actorKey = actor => actor.id;

export function escape(s) {
  return foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}

export function renderTpl(path, data) {
  const fn = foundry.applications?.handlebars?.renderTemplate ?? globalThis.renderTemplate;
  return fn(path, data);
}

export function FilePickerClass() {
  return foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
}
