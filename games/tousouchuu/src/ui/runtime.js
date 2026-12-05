import { Renderer } from "../renderer.js";
import { loadProgress } from "../progress.js";
import { GameAudio } from "../audio.js";
export const progress = loadProgress();
export const audio = new GameAudio(progress.settings);
export const renderer = new Renderer(
  document.querySelector("#world"),
  document.querySelector("#minimap"),
);
