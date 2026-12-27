// The error log: what went wrong when a button was used, in plain words, with the technical details underneath.
// It belongs to one player on one computer (a client setting) and holds the newest entries only.
// Nothing here may ever stop a button from working, so everything that writes to the log goes through safely().
import { MODULE_ID, t, setting } from "./constants.js";

const CAP = 50;               // entries kept
const TECH = 3000;            // characters of technical details kept for one entry
const PENDING_MS = 2 * 60000; // a message this long after a press is no longer put down to that button

const pending = []; // presses still running, newest last: { ctx, started, entry, red }
let quiet = false;  // true while the bar shows a message about something it has already logged
let cache = null;
let onNew = () => {};

export const onLogChange = fn => { onNew = fn; };

function safely(fn) {
  try { return fn(); } catch (err) {
    try { console.warn(`${MODULE_ID} | The error log had a problem of its own`, err); } catch (e) { /* nothing more to do */ }
    return undefined;
  }
}

/* ---------------- Keeping entries ---------------- */

const owner = () => `${game.world.id}/${game.user.id}`;

export function logEntries() {
  cache ??= safely(() => {
    const list = setting("errorLog")?.[owner()];
    return Array.isArray(list) ? [...list] : null;
  }) ?? [];
  return cache;
}

function save() {
  safely(() => {
    const saving = game.settings.set(MODULE_ID, "errorLog", { ...setting("errorLog"), [owner()]: foundry.utils.deepClone(logEntries()) });
    saving?.catch?.(err => console.warn(`${MODULE_ID} | The error log could not be saved`, err)); // e.g. storage full
  });
  safely(onNew);
}

export function clearLog() {
  cache = [];
  save();
}

/** Adds an entry. The same thing going wrong again on the same button only raises its count. */
function add(entry) {
  const list = logEntries();
  const last = list[0];
  if (last && last.button === entry.button && last.actor === entry.actor && last.what === entry.what) {
    Object.assign(last, entry, { count: (last.count ?? 1) + 1 });
  } else {
    list.unshift({ ...entry, count: 1 });
    list.length = Math.min(list.length, CAP);
  }
  save();
  return list[0];
}

/* ---------------- Plain words ---------------- */

/** Server addresses don't belong in a file people may post when they ask for help. */
const tidy = text => String(text ?? "").replaceAll(globalThis.location?.origin || "\0", "").slice(0, TECH);

const plain = message => {
  const text = typeof message === "string" ? message : message?.message ?? String(message ?? "");
  const div = document.createElement("template");
  div.innerHTML = text;
  return (div.content.textContent || text).trim();
};

/** Who the error came from: the first module or system in the list of calls that led to it. */
function origin(stack, ctx) {
  for (const line of String(stack ?? "").split("\n")) {
    if (line.includes(`/${MODULE_ID}/scripts/log.js`)) continue;
    const hit = line.match(/\/(modules|systems)\/([^/]+)\//);
    if (!hit) continue;
    if (hit[2] === MODULE_ID) break;
    const name = hit[1] === "systems" ? game.system.title : game.modules.get(hit[2])?.title;
    return { kind: hit[1], name: name ?? hit[2] };
  }
  if (ctx.macro) return { kind: "macro", name: t("Log.from.macro", { name: ctx.macro }) };
  if (String(stack ?? "").includes(`/${MODULE_ID}/`)) return { kind: "bar", name: t("Log.from.bar") };
  return { kind: "foundry", name: t("Log.from.foundry") };
}

function advice(text, from) {
  if (/permission/i.test(text)) return t("Log.try.permission");
  if (from.kind === "macro") return t("Log.try.macro");
  if (from.kind === "bar") return t("Log.try.bar");
  return t("Log.try.other");
}

const baseEntry = ctx => ({ time: Date.now(), button: ctx.button, actor: ctx.actor ?? "" });

/** Errors whose own text only means something to a programmer. */
const isCrash = err => ["TypeError", "ReferenceError", "RangeError", "SyntaxError"].includes(err?.name) || !err?.message;

/* ---------------- Watching a button ---------------- */

/**
 * Runs what a button does and writes down anything that goes wrong.
 * @param {{button: string, actor: string, macro: string}} ctx  how the log names what was pressed
 * @param {Function} fn
 */
export async function watch(ctx, fn) {
  const press = { ctx, started: Date.now(), entry: null, red: false };
  pending.push(press);
  try {
    return await fn();
  } catch (err) {
    console.error(`${MODULE_ID} | ${ctx.button} failed`, err);
    safely(() => logError(press, err));
    // The system or Foundry usually shows its own red message. If nothing did, the bar says so.
    if (!press.red) {
      quiet = true;
      try { ui.notifications.error(t("Warn.useFailed", { name: ctx.button })); } finally { quiet = false; }
    }
  } finally {
    pending.splice(pending.indexOf(press), 1);
  }
}

function logError(press, err) {
  const tech = tidy(err?.stack ?? err);
  // A message about this same error is already in the log: give it the technical details as well.
  if (press.entry) {
    press.entry.tech = tidy(`${tech}\n\n${press.entry.tech}`);
    return save();
  }
  const from = origin(err?.stack, press.ctx);
  const what = isCrash(err) ? t("Log.crash", { name: from.name }) : plain(err.message);
  press.entry = add({ ...baseEntry(press.ctx), what, hint: advice(what, from), from: from.name, tech });
}

/** A button for something that can't be used. No error is raised for this, so it is written down here. */
export function logNothing(ctx, item) {
  safely(() => add({
    ...baseEntry(ctx),
    what: t("Log.nothing", { name: item.name }),
    hint: t("Log.try.nothing"),
    from: game.system.title,
    tech: tidy(`No error was raised. The bar looked first and found no actions on this item.\nItem type: ${item.type}, id: ${item.id}`),
  }));
}

/** Foundry, the system and other modules often report a problem only as a message on screen. Read along, change nothing. */
export function readMessages() {
  safely(() => {
    const box = ui.notifications;
    const notify = box?.notify;
    if (typeof notify !== "function") return;
    box.notify = function (message, type, ...rest) {
      const result = notify.call(this, message, type, ...rest);
      safely(() => {
        if (quiet || (type !== "error" && type !== "warning")) return;
        const press = pending.findLast(p => Date.now() - p.started < PENDING_MS);
        if (!press) return;
        if (type === "error") press.red = true;
        const raw = plain(message);
        const text = rest[0]?.localize ? game.i18n.localize(raw) : raw;
        const stack = new Error("Shown on screen").stack;
        const from = origin(stack, press.ctx);
        // The bar's own messages already say what to do.
        const hint = from.kind === "bar" ? "" : advice(text, from);
        press.entry = add({ ...baseEntry(press.ctx), what: text, hint, from: from.name, tech: tidy(stack) });
      });
      return result;
    };
  });
}

/* ---------------- As a file ---------------- */

export function logText() {
  const row = (key, value) => (value ? `${t(`Log.${key}`)}: ${value}` : null);
  const head = [
    t("Log.fileTitle"),
    new Date().toLocaleString(),
    `Foundry ${game.version ?? game.release?.version ?? "?"}, ${game.system.id} ${game.system.version}, ${MODULE_ID} ${game.modules.get(MODULE_ID)?.version}`,
  ].join("\n");
  const body = logEntries().map(e => [
    new Date(e.time).toLocaleString() + (e.count > 1 ? ` (${t("Log.times", { n: e.count })})` : ""),
    row("button", e.button),
    row("actor", e.actor),
    row("what", e.what),
    row("hint", e.hint),
    row("source", e.from),
    `${t("Log.tech")}:\n${e.tech}`,
  ].filter(Boolean).join("\n"));
  return [head, ...body].join("\n\n----------------------------------------\n\n") + "\n";
}

export function saveLog() {
  const write = foundry.utils.saveDataToFile ?? globalThis.saveDataToFile;
  const d = new Date(), two = n => String(n).padStart(2, "0");
  return write(logText(), "text/plain", `action-bar-errors-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.txt`);
}
