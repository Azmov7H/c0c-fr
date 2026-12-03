import { describe, expect, it } from 'vitest';
import arGeneration from '../../../messages/ar/generation.json';
import enGeneration from '../../../messages/en/generation.json';

/**
 * The dialect a generation is read in is a product decision, not a detail:
 * Egyptian is مصري and Modern Standard Arabic is فصحى. An unlabelled
 * "العربية" leaves the user unable to tell which voice they will hear, so the
 * label is pinned here.
 */
describe('generation dialect labels', () => {
    it('names Modern Standard Arabic فصحى in Arabic and in English', () => {
        expect(arGeneration.language.ar).toContain('فصحى');
        expect(enGeneration.language.ar).toContain('Modern Standard Arabic');
    });

    it('keeps Egyptian named as Egyptian in both locales', () => {
        expect(arGeneration.language.arEG).toContain('مصر');
        expect(enGeneration.language.arEG).toContain('Egypt');
    });
});
