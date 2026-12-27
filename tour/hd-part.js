// A place's HD part as its kit imports it: hd-part.js?part=<asset id> hands on that part's HD module, already loaded by
// hd.js (loadHdParts), with its windows and lamps made ready for the kit to light (hdPartModule). A module of its own
// because a kit's buildKit takes its parts by URL.
import { hdPartModule } from './hd.js';

const m = hdPartModule(new URL(import.meta.url).searchParams.get('part'));
export const { createAsset, params, presets, rig, detach, night, decals } = m;
export default m.createAsset;
