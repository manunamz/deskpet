// The ghost, when it is here. The real one is the wisp, which is the author's (© manunamz, all rights reserved)
// and lives in vendor/wisp/, never committed; the build uses it in place of this file. Without it there is no ghost.
import type { Art } from '../renderer/art.ts';
import type { Character } from './characters.ts';

export interface Wisp { character: Character; art: Omit<Art, 'eye'>; tail: string }
export const wisp: Wisp | null = null;
