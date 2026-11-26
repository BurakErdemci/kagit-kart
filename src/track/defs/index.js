import meadow from './meadow.js';
import bosphorus from './bosphorus.js';
import glacier from './glacier.js';
import desk from './desk.js';
import disco from './disco.js';

export const TRACKS = { meadow, bosphorus, glacier, desk, disco };
// Grand Prix order. Tracks outside the cup (disco, for now) still race in Single Race and Time Trial.
export const CUP = ['meadow', 'bosphorus', 'glacier', 'desk'];
