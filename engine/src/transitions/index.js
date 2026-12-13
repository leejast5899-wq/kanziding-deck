// Transition registry. Interface: { dur, create(ctx) -> { start?(), render({ A, B, p, out, a, b, sa, sb, time }) } }
import { fade } from './fade.js';
import { dip } from './dip.js';
import { portal } from './portal.js';
import { cloud } from './cloud.js';
import { thread } from './thread.js';
import { shatter } from './shatter.js';
import { page } from './page.js';
import { dawn } from './dawn.js';
import { peel } from './peel.js';
import { flare } from './flare.js';
import { iris } from './iris.js';
import { wash } from './wash.js';
import { blackout } from './blackout.js';
import { match } from './match.js';
import { wipe } from './wipe.js';
import { mist } from './mist.js';
import { tilt } from './tilt.js';
import { dissolve } from './dissolve.js';

export const TRANSITIONS = { fade, dip, portal, cloud, thread, shatter, page, dawn, peel, flare, iris, wash, blackout, match, wipe, mist, tilt, dissolve };
export { fade, dip, portal, cloud, thread, shatter, page, dawn, peel, flare, iris, wash, blackout, match, wipe, mist, tilt, dissolve };
