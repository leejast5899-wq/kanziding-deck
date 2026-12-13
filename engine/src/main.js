import { boot } from './boot.js';
import { SCENES } from '@deck/scenes/index.js';
import { TRANSITIONS } from './transitions/index.js';
import { createAudio } from './audio/audio.js';
const beats = {}, beds = {}; for (const s of SCENES) { beats[s.id] = s.beats.length; beds[s.id] = s.bed || s.id; }
boot({ scenes: SCENES, transitions: TRANSITIONS, audio: createAudio({ beats, beds, scenes: SCENES.map((s) => s.id), files: () => window.__AUDIO, sfx: () => window.__SFX, slideBeat: Object.fromEntries(SCENES.map((s) => [s.id, s.beats.findIndex((b) => b.phone)])), musicCfg: (window.__DECK || {}).music }) });
