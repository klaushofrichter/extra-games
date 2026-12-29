// The tiles still to come, all kinds on one sheet: what an AI player at the strength Expert counts, for everybody (E-318).
import { esc } from "/shared/board-kit.js";
import { tileUrl } from "./shape.js";
import { partsOf, stayOut, tilesLeft } from "./about.js";

/** Who counts: the AI players at the strength Expert, by name. */
export const counters = (info) => info.players.filter((p) => p.seat !== null && p.kind === "ai" && p.aiOptions?.level === "expert").map((p) => p.name);

const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** The sheet, in `layer`, over the board. A tap anywhere puts it away. */
export function tilesSheet(layer) {
  let el = null;
  const close = () => { el?.remove(); el = null; };
  const draw = (v, info) => {
    const out = stayOut(v), who = counters(info), n = v.pile;
    const html = `<section role="dialog" aria-label="Tiles still to come"><header><h3>Tiles still to come: ${n}</h3><button type="button" aria-label="Close">✕</button></header>
      <div class="cq-kinds">${tilesLeft(v).map((t) => `<figure class="${t.left ? "" : "cq-none"}" data-tile="${t.id}"><img src="${tileUrl(t.id)}" alt="${esc(partsOf(t.id).map((p) => p.what).join(", "))}" draggable="false"><figcaption>${t.left ? `<b>${t.left}×</b>${t.left < t.count ? ` of ${t.count}` : ""}` : "gone"}</figcaption></figure>`).join("")}</div>
      <p>${esc(list(who))} ${who.length > 1 ? "count" : "counts"} the tiles, so everybody may.${out ? ` ${out} of these ${out > 1 ? "stay" : "stays"} out of this game; nobody knows which.` : ""}</p></section>`;
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  };
  return {
    show(v, info) {
      if (el) return close();
      el = document.createElement("div");
      el.className = "cq-tally";
      el.addEventListener("click", close);
      layer.append(el);
      draw(v, info);
    },
    /** It keeps count while it is open; without somebody who counts, or a game, it goes. */
    update(v, info, on) { if (el) on ? draw(v, info) : close(); },
    close,
  };
}
