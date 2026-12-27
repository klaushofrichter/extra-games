import { atWork } from "./studio.js";
const paint = atWork((m, move) => self.postMessage(m, move));
self.onmessage = (e) => paint(e.data);
