import { boot } from './boot.js';
import { SCENES } from '@deck/scenes/index.js';
import { NULL_AUDIO, FALLBACK_TRANSITIONS } from './engine/fallback.js';
boot({ scenes: SCENES, transitions: FALLBACK_TRANSITIONS, audio: NULL_AUDIO });
