import type { SceneTransition } from '../types';

/**
 * The backend's closed transition enum (`cut | fade | dissolve | slide | zoom |
 * none`). These are literal labels, not translations of the stored wire value:
 * the stored value stays English in the JSON and is rendered bidi-isolated
 * beside its label. `zoom in` / `zoom out` are deliberately absent — no such
 * wire value exists until the backend contract is extended.
 */
export const SCENE_TRANSITION_LABELS: Record<SceneTransition, string> = {
    cut: 'Cut',
    fade: 'Fade',
    dissolve: 'Dissolve',
    slide: 'Slide',
    zoom: 'Zoom',
    none: 'None',
};

export const SCENE_TRANSITIONS = [
    'cut',
    'fade',
    'dissolve',
    'slide',
    'zoom',
    'none',
] as const satisfies readonly SceneTransition[];
