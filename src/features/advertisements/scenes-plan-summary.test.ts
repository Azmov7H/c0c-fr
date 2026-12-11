import { describe, expect, it } from 'vitest';

import { scenesPlanSummary } from './scenes-plan-summary';

describe('scenesPlanSummary', () => {
    it('says nothing when there is no plan', () => {
        expect(scenesPlanSummary(null)).toBeNull();
        expect(scenesPlanSummary({ sceneCount: 0, scenes: [] })).toBeNull();
    });

    it('counts the kinds a plan will draw, most common first', () => {
        const line = scenesPlanSummary({
            sceneCount: 9,
            scenes: [
                { components: ['figure'] },
                { components: ['kinetic'] },
                { components: ['figure'] },
                { components: ['kinetic'] },
                { components: ['kinetic'] },
                { components: ['kinetic'] },
                { components: ['kinetic'] },
                { components: ['kinetic'] },
                { components: ['kinetic'] },
            ],
        });
        expect(line).toEqual({ count: 9, kinds: 'kinetic 7 · figure 2' });
    });

    it('reports a scene that draws nothing as nothing, because that is what it draws', () => {
        const line = scenesPlanSummary({
            sceneCount: 2,
            scenes: [{ components: [] }, { components: ['board'] }],
        });
        expect(line?.kinds).toBe('nothing 1 · board 1');
    });
});
