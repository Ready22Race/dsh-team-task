/**
 * One polling store shared by the conversation card and the board floating
 * panel. Both surfaces render the same task snapshot, so one poller is
 * enough: the store starts when the first subscriber arrives, pauses while
 * the document is hidden, and stops when the last subscriber leaves.
 * @module team-task/client/store
 */
import type { BoardTask } from './board-model.ts';
/** Read-only polled snapshot shared across team-task surfaces. */
export interface TaskBoardStore {
    subscribe(listener: () => void): () => void;
    /** Stable array reference between publications (useSyncExternalStore-safe). */
    getSnapshot(): readonly BoardTask[];
    /** Force one refresh (e.g. after the panel regains focus). */
    refresh(): Promise<void>;
    dispose(): void;
}
/** Create the shared poller (one per client plugin instance). */
export declare function createTaskBoardStore(options?: {
    intervalMs?: number;
    fetchImpl?: typeof fetch;
}): TaskBoardStore;
