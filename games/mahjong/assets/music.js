// The solo game's background music on the board (E-189): plays the style and volume the solo view says
// (`view.music`, set from the phone), through the board kit's shared AudioContext, on a bus of its own below the
// tile sounds. Silent when the table's sound is off, at volume 0, when the deal is over, and when the board is gone (a
// four-player game). Fades in, out and across on every change. A board nobody has touched yet may not play sound
// (the browser keeps its audio suspended): then a small note asks for a tap, and the music starts with it.
import { audio } from "/shared/board-kit.js";
import { makeVoice, pickStyle, RANDOM, RANDOM_EVERY, seedOf, validMusic, volumeGain } from "/games/mahjong/assets/music-gen.js";

const AHEAD = 2, STEP = 250, FADE_IN = 4, FADE_OUT = 2.5, CROSS = 3;

export function musicPlayer(box) {
  const hint = document.createElement("div");
  hint.className = "mjs-music-hint";
  hint.hidden = true;
  hint.textContent = "♪ Tap the board for music";
  box.appendChild(hint);
  let want = null, voice = null, bus = null, vol = null, ac = null, timer = 0, gone = false, period = 0, startedAt = 0, deal = null;
  let listening = false;

  const debug = () => {
    try {
      window.__mjMusic = {
        choice: want?.style ?? null, volume: want?.volume ?? 0, playing: voice?.style ?? null, seed: voice?.seed ?? null,
        context: ac?.state ?? null, hint: !hint.hidden, ...(voice ? voice.stats() : { nodes: 0, sources: 0, events: 0 }),
      };
    } catch {}
  };

  function ensureBus() {
    if (bus && bus.context === ac) return;
    vol = ac.createGain();
    vol.gain.value = 0;
    vol.connect(ac.destination);
    bus = vol;
  }

  /** A touch on the board lets its audio run: the music starts then. */
  function wake() {
    if (listening) return;
    listening = true;
    const go = () => {
      listening = false;
      box.removeEventListener("pointerdown", go, true);
      audio();
      setTimeout(apply, 50);
    };
    box.addEventListener("pointerdown", go, true);
  }

  function stopVoice(fade = FADE_OUT) {
    voice?.stop(fade);
    voice = null;
  }

  function apply() {
    if (gone) return;
    const on = !!want && want.volume > 0 && want.on;
    if (!on) {
      hint.hidden = true;
      stopVoice();
      clearInterval(timer);
      timer = 0;
      return debug();
    }
    ac = audio();
    if (!ac) return debug();
    if (ac.state !== "running") {
      hint.hidden = false;
      ac.onstatechange = () => ac.state === "running" && apply();
      wake();
      return debug();
    }
    hint.hidden = true;
    ensureBus();
    vol.gain.setTargetAtTime(volumeGain(want.volume), ac.currentTime, 0.4);
    if (deal !== want.deal) (deal = want.deal), (period = 0), (startedAt = ac.currentTime);
    const style = pickStyle(want.style, want.deal, want.style === RANDOM ? period : 0);
    const seed = seedOf(style, want.deal, want.style === RANDOM ? period : 0);
    if (!voice || voice.style !== style || voice.seed !== seed) {
      const crossing = !!voice;
      stopVoice(crossing ? CROSS : FADE_OUT);
      voice = makeVoice(ac, style, seed, bus, { t0: ac.currentTime + 0.05, fadeIn: crossing ? CROSS : FADE_IN });
      voice.advance(ac.currentTime + AHEAD);
    }
    timer ||= setInterval(tick, STEP);
    debug();
  }

  function tick() {
    if (!voice || !ac) return;
    // Random: another style every RANDOM_EVERY seconds
    if (want?.style === RANDOM && ac.currentTime - startedAt > (period + 1) * RANDOM_EVERY) {
      period++;
      return apply();
    }
    voice.advance(ac.currentTime + AHEAD);
    debug();
  }

  return {
    /** Call with every update of the solo view. */
    update(view, info) {
      const m = validMusic(view?.music);
      want = m ? { ...m, deal: view.deal, on: !view.over && info?.sound !== false } : null;
      apply();
    },
    destroy() {
      gone = true;
      clearInterval(timer);
      stopVoice(1.5);
      if (vol && ac) {
        const v = vol;
        v.gain.setTargetAtTime(0, ac.currentTime, 0.4);
        setTimeout(() => v.disconnect(), 2500);
      }
      hint.remove();
      try {
        window.__mjMusic = { ...(window.__mjMusic ?? {}), playing: null, gone: true };
      } catch {}
    },
  };
}
