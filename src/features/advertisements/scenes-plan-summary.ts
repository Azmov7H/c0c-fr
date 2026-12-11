/**
 * One line describing what a drawn plan intends.
 *
 * A person should be able to see a plan that draws nine kinetic scenes without paying a render to
 * find out, so the count and the kinds are stated plainly. A scene with no components is reported
 * as "nothing", because that is what it draws and it is the state worth catching.
 */
export const scenesPlanSummary = (
    plan:
        | { sceneCount: number; scenes: Array<{ components: string[] }> }
        | null
        | undefined
): { count: number; kinds: string } | null => {
    if (!plan || plan.sceneCount === 0) return null;
    const counts = new Map<string, number>();
    for (const scene of plan.scenes) {
        const kinds = scene.components.length > 0 ? scene.components : ['nothing'];
        for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    const kinds = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([kind, n]) => `${kind} ${n}`)
        .join(' · ');
    return { count: plan.sceneCount, kinds };
};
