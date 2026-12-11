// Compatibility entry point for the original bell audition and Node callers.
import { BELL_SAMPLES, loadRecordedSamples } from './recorded-samples.mjs';
export { BELL_SAMPLES };
export function loadBellSamples(tracks) {
  return loadRecordedSamples(tracks.filter(track => Object.hasOwn(BELL_SAMPLES, track.instrument)));
}
