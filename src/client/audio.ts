import { SOUNDS } from "./sounds.ts";
import type { Sound } from "./sounds.ts";

// Web Audio, because iPhones need a tap for every sound played through an <audio> element.
const context = new AudioContext();
const loaded = new Map<Sound, AudioBuffer>();

for (const name of SOUNDS) {
  void fetch(new URL(`../../static/${name}.mp3`, import.meta.url))
    .then((response) => response.arrayBuffer())
    .then((data) => context.decodeAudioData(data))
    .then((buffer) => loaded.set(name, buffer));
}

// Browsers stay silent until the player touches the page, and phones pause sound again after switching apps.
for (const event of ["click", "keydown"]) addEventListener(event, () => void context.resume());

/** Plays the sounds one after another. */
export function play(sounds: Sound[]): void {
  // Sounds started while paused would all play late.
  if (context.state !== "running") return;
  let at = context.currentTime;
  for (const name of sounds) {
    const buffer = loaded.get(name);
    if (!buffer) continue;
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(context.destination);
    source.start(at);
    at += buffer.duration;
  }
}
