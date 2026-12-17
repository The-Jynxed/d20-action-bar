// The 9-slice tool: pick one painted frame image, drag four guide lines onto it,
// and watch the frame redraw at two sizes. Saving stores the numbers; nothing is cut or exported,
// because the browser slices the image itself (CSS border-image) every time the bar is drawn.
import { MODULE_ID, t, setting, escape, FilePickerClass } from "./constants.js";
import { parseSlice } from "./art.js";

const TARGETS = {
  frame: { image: "frameImage", slice: "frameSlice", width: "frameWidth", repeat: "frameRepeat" },
  bar: { image: "barImage", slice: "barSlice", width: "barWidth", repeat: null },
};

export async function openSlicer(target = "frame") {
  if (!game.user.isGM) return ui.notifications.warn(t("Slicer.gmOnly"));
  const keys = TARGETS[target] ?? TARGETS.frame;
  const uid = `d20ab-slicer-${foundry.utils.randomID()}`;
  const state = {
    target,
    image: setting(keys.image),
    slice: parseSlice(setting(keys.slice)),
    width: setting(keys.width),
    repeat: keys.repeat ? setting(keys.repeat) : "stretch",
  };

  const content = `
    <div id="${uid}" class="d20ab-slicer">
      <div class="row">
        <label>${escape(t("Slicer.target"))}
          <select name="target">
            <option value="frame" ${target === "frame" ? "selected" : ""}>${escape(t("Slicer.frame"))}</option>
            <option value="bar" ${target === "bar" ? "selected" : ""}>${escape(t("Slicer.bar"))}</option>
          </select>
        </label>
      </div>
      <div class="row">
        <input type="text" name="image" value="${escape(state.image)}">
        <button type="button" data-act="browse"><i class="fas fa-file-import"></i> ${escape(t("Slicer.browse"))}</button>
      </div>
      <p class="hint">${escape(t("Slicer.hint"))}</p>
      <div class="source">
        <img alt="">
        <div class="guide v" data-side="3"></div>
        <div class="guide v" data-side="1"></div>
        <div class="guide h" data-side="0"></div>
        <div class="guide h" data-side="2"></div>
      </div>
      <div class="row nums">
        <label>${escape(t("Slicer.top"))} <input type="number" min="0" data-side="0"></label>
        <label>${escape(t("Slicer.right"))} <input type="number" min="0" data-side="1"></label>
        <label>${escape(t("Slicer.bottom"))} <input type="number" min="0" data-side="2"></label>
        <label>${escape(t("Slicer.left"))} <input type="number" min="0" data-side="3"></label>
      </div>
      <div class="row nums">
        <label>${escape(t("Slicer.width"))} <input type="number" min="0" name="width" value="${state.width}"></label>
        <label>${escape(t("Slicer.repeat"))}
          <select name="repeat">
            ${["stretch", "repeat", "round", "space"].map(r => `<option value="${r}" ${state.repeat === r ? "selected" : ""}>${escape(t(`Repeat.${r}`))}</option>`).join("")}
          </select>
        </label>
      </div>
      <p class="hint">${escape(t("Slicer.previewHint"))}</p>
      <div class="previews">
        <div class="preview small"></div>
        <div class="preview wide"></div>
      </div>
    </div>`;

  const DialogV2 = foundry.applications?.api?.DialogV2;
  const done = DialogV2.wait({
    window: { title: t("Slicer.title"), resizable: true },
    position: { width: 560 },
    content,
    buttons: [
      { action: "save", label: t("Ui.save"), default: true, callback: () => "save" },
      { action: "cancel", label: t("Slicer.cancel"), callback: () => "cancel" },
    ],
    rejectClose: false,
  });

  // DialogV2 renders after wait() starts, so find our markup once it is on the page.
  const root = await waitFor(uid);
  if (root) wire(root, state);

  const result = await done;
  if (result !== "save") return;
  const k = TARGETS[state.target];
  await game.settings.set(MODULE_ID, k.image, state.image);
  await game.settings.set(MODULE_ID, k.slice, state.slice.join(" "));
  await game.settings.set(MODULE_ID, k.width, Number(state.width) || 0);
  if (k.repeat) await game.settings.set(MODULE_ID, k.repeat, state.repeat);
  ui.notifications.info(t("Slicer.saved"));
}

function waitFor(id, tries = 120) {
  return new Promise(resolve => {
    const step = n => {
      const el = document.getElementById(id);
      if (el || n <= 0) return resolve(el);
      requestAnimationFrame(() => step(n - 1));
    };
    step(tries);
  });
}

function wire(root, state) {
  const img = root.querySelector(".source img");
  const box = root.querySelector(".source");
  const inputs = [...root.querySelectorAll(".nums input[data-side]")];
  const guides = [...root.querySelectorAll(".guide")];
  const previews = [...root.querySelectorAll(".preview")];

  const loadTarget = target => {
    const k = TARGETS[target];
    state.target = target;
    state.image = setting(k.image);
    state.slice = parseSlice(setting(k.slice));
    state.width = setting(k.width);
    state.repeat = k.repeat ? setting(k.repeat) : "stretch";
    root.querySelector('input[name="image"]').value = state.image;
    root.querySelector('input[name="width"]').value = state.width;
    root.querySelector('select[name="repeat"]').value = state.repeat;
    img.src = state.image;
  };

  const draw = () => {
    inputs.forEach(i => { i.value = state.slice[Number(i.dataset.side)]; });
    const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
    const sx = img.clientWidth / nw, sy = img.clientHeight / nh;
    const [top, right, bottom, left] = state.slice;
    for (const g of guides) {
      const side = Number(g.dataset.side);
      if (side === 3) g.style.left = `${left * sx}px`;
      if (side === 1) g.style.left = `${img.clientWidth - right * sx}px`;
      if (side === 0) g.style.top = `${top * sy}px`;
      if (side === 2) g.style.top = `${img.clientHeight - bottom * sy}px`;
    }
    for (const p of previews) {
      p.style.borderStyle = "solid";
      p.style.borderWidth = `${Number(state.width) || 0}px`;
      p.style.borderImageSource = `url("${encodeURI(state.image)}")`;
      p.style.borderImageSlice = `${state.slice.join(" ")} fill`;
      p.style.borderImageRepeat = state.repeat;
    }
    root.querySelector(".source").dataset.size = `${nw} × ${nh}px`;
  };

  img.addEventListener("load", draw);
  img.src = state.image;

  root.querySelector('select[name="target"]').addEventListener("change", e => loadTarget(e.target.value));
  root.querySelector('input[name="image"]').addEventListener("change", e => { state.image = e.target.value.trim(); img.src = state.image; });
  root.querySelector('input[name="width"]').addEventListener("input", e => { state.width = Number(e.target.value) || 0; draw(); });
  root.querySelector('select[name="repeat"]').addEventListener("change", e => { state.repeat = e.target.value; draw(); });
  inputs.forEach(i => i.addEventListener("input", () => {
    state.slice[Number(i.dataset.side)] = Math.max(0, Math.round(Number(i.value) || 0));
    draw();
  }));
  root.querySelector('[data-act="browse"]').addEventListener("click", ev => {
    ev.preventDefault();
    new (FilePickerClass())({
      type: "image",
      current: state.image,
      callback: path => {
        state.image = path;
        root.querySelector('input[name="image"]').value = path;
        img.src = path;
      },
    }).render(true);
  });

  // Drag a guide line: converts screen pixels back to the source image's pixels.
  for (const g of guides) {
    g.addEventListener("pointerdown", ev => {
      ev.preventDefault();
      const side = Number(g.dataset.side);
      const move = e => {
        const r = img.getBoundingClientRect();
        const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
        const x = Math.min(Math.max(e.clientX - r.left, 0), r.width) * (nw / r.width);
        const y = Math.min(Math.max(e.clientY - r.top, 0), r.height) * (nh / r.height);
        const v = { 0: y, 1: nw - x, 2: nh - y, 3: x }[side];
        state.slice[side] = Math.round(v);
        draw();
      };
      const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
  }
  new ResizeObserver(draw).observe(box);
}

/** Settings-menu entry. Foundry builds and renders this class; it just opens the tool. */
export function slicerMenuClass() {
  const AppV2 = foundry.applications.api.ApplicationV2;
  return class D20abSlicerMenu extends AppV2 {
    render() {
      openSlicer("frame");
      return this;
    }
  };
}
