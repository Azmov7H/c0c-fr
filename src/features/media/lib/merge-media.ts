import type { MediaItem } from '../services/media.service';

/**
 * One list from several media queries: deduped by id and newest first.
 *
 * The library reads each project's media separately plus the account's media
 * that carries no project. A row can come back from more than one query, and
 * the same row twice would render two cards for one asset.
 */
export function mergeMediaItems(...lists: (MediaItem[] | undefined)[]): MediaItem[] {
    const seen = new Map<string, MediaItem>();
    for (const list of lists) {
        for (const item of list ?? []) {
            if (!seen.has(item._id)) seen.set(item._id, item);
        }
    }
    return [...seen.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
