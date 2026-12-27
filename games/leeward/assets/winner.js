// The end: whoever wins is celebrated over the finished sea. A sign of wood with the winners' names and flags, rays that
// turn behind it; several winners stand on it together. A tap ends it early, and it can be seen again.
import { esc, useStyles } from "/shared/board-kit.js";
import { banner } from "./mapview.js";

export const SHOW = 8200;
const names = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);

/** Those with the most points. */
export function winnersOf(houses) { const best = Math.max(...houses.map((h) => h.score)); return houses.filter((h) => h.score === best); }

/**
 * @param {HTMLElement} box  what it lies over
 * @param {{ name: string, score: number, color: string }[]} winners
 * @param {number} players  how many played
 * @param {{ onEnd: () => void }} o
 * @returns {{ stop: () => void }}
 */
export function celebrate(box, winners, players, { onEnd }) {
  useStyles("/games/leeward/assets/winner.css");
  const el = document.createElement("div"), n = winners.length, score = winners[0].score, quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.className = `cqw${quiet ? " cqw-still" : ""}`;
  const title = n === players ? "The sea belongs to all" : n > 1 ? "The winners" : "The winner";
  el.innerHTML = `<div class="cqw-shade"></div><div class="cqw-rays"></div>
    <div class="cqw-sign" role="status"><span class="cqw-rope"></span><h2>${title}</h2>
      <div class="cqw-who">${winners.map((w, i) => `<div style="--c:${esc(w.color)};--n:${i}">${banner(w.color)}<b>${esc(w.name)}</b></div>`).join("")}</div>
      <p><strong data-score>${quiet ? score : 0}</strong> points${n > 1 ? " each" : ""}</p></div>`;
  el.setAttribute("aria-label", `${names(winners.map((w) => w.name))} ${n > 1 ? "win" : "wins"} with ${score} points`);
  box.appendChild(el);
  let over = false, frame = 0;
  const stop = (soft = true) => {
    if (over) return;
    over = true;
    clearTimeout(timer); cancelAnimationFrame(frame);
    if (soft) { el.classList.add("cqw-out"); setTimeout(() => el.remove(), 600); } else el.remove();
    onEnd();
  };
  const timer = setTimeout(stop, SHOW), began = performance.now(), out = el.querySelector("[data-score]");
  el.addEventListener("click", () => performance.now() - began > 700 && stop());
  // The points are counted up.
  const count = (now) => { const p = Math.min(1, Math.max(0, (now - began - 1300) / 1500)); out.textContent = String(Math.round(score * (1 - (1 - p) ** 3))); if (p < 1 && !over) frame = requestAnimationFrame(count); };
  if (!quiet) frame = requestAnimationFrame(count);
  return { stop: () => stop(false) };
}
