// Decides which character each bar shows. The rules themselves (resolveTargets) use nothing from Foundry,
// so they can be tested on their own; barTargets() below gathers the facts from the running game.
import { MODULE_ID, setting } from "./constants.js";

const same = (a, b) => !!a && !!b && (a === b || (!!a.uuid && a.uuid === b.uuid));

/**
 * @param {object} o
 * @param {object[]} o.selected   actors of the selected tokens, in the order they were selected
 * @param {object} [o.home]       the player's default character, or their assigned one
 * @param {object} [o.pinned]     the character kept on the second bar
 * @param {object} [o.turn]       whose turn it is, if the bars should follow turns
 * @param {string} o.mode         second bar: "off", "two" or "minion"
 * @param {boolean} o.showHome    show the home character when nothing is selected
 * @returns {{main: object|null, second: object|null}}
 */
export function resolveTargets({ selected = [], home = null, pinned = null, turn = null, mode = "off", showHome = true }) {
  // Minion: your own character never leaves the main bar. Everyone else you control goes on the second one.
  if (mode === "minion" && home) {
    const second = [turn, ...selected, pinned].find(a => a && !same(a, home)) ?? null;
    return { main: home, second };
  }
  const main = turn ?? selected[0] ?? (showHome ? home : null) ?? null;
  if (mode !== "two" || !main) return { main, second: null };
  // Two characters: the kept one, else a second selected token, else your own character.
  const second = [pinned, ...selected, home].find(a => a && !same(a, main)) ?? null;
  return { main, second };
}

/* ---------------- From the running game ---------------- */

const owned = actor => (actor?.isOwner ? actor : null);

function flagActor(key) {
  const uuid = game.user.getFlag(MODULE_ID, key);
  if (!uuid) return null;
  try { return owned(fromUuidSync(uuid)); } catch (err) { return null; }
}

/** The character this player picked as their default, else the one assigned to them. */
export const homeActor = () => flagActor("defaultActor") ?? owned(game.user.character);

let turnKey = null;
let turnDismissed = false;

/** Selecting a token during a turn beats the turn jump, until the next turn starts. */
export function dismissTurn() {
  turnDismissed = true;
}

function turnActor() {
  if (!setting("followTurn")) return null;
  const combat = game.combat;
  const combatant = combat?.started ? combat.combatant : null;
  const key = combatant ? `${combat.id}.${combat.round}.${combat.turn}.${combatant.id}` : null;
  if (key !== turnKey) {
    turnKey = key;
    turnDismissed = false;
  }
  if (!combatant || turnDismissed) return null;
  const actor = owned(combatant.actor);
  // A GM owns everyone, so leave out characters whose own player is online.
  if (actor && game.user.isGM && game.users.some(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"))) return null;
  return actor;
}

export function barTargets() {
  const selected = (canvas?.tokens?.controlled ?? []).map(tk => owned(tk.actor)).filter(Boolean);
  return resolveTargets({
    selected,
    home: homeActor(),
    pinned: flagActor("secondActor"),
    turn: turnActor(),
    mode: setting("secondBar"),
    showHome: setting("showDefault"),
  });
}
