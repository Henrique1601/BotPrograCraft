import type { BridgeQueueItem } from '@botprogracraft/shared';
/**
 * Reads all items from `<BOTPROGRACRAFT_HOME>/bridge-queue.json`.
 * Returns an empty array when the queue file does not exist yet.
 */
export declare function readBridgeQueue(homeDir?: string): BridgeQueueItem[];
/**
 * Appends a question item to `<BOTPROGRACRAFT_HOME>/bridge-queue.json` atomically.
 */
export declare function enqueueQuestion(homeDir: string | undefined, item: BridgeQueueItem): BridgeQueueItem;
/**
 * Returns all `pending` items from `<BOTPROGRACRAFT_HOME>/bridge-queue.json`.
 */
export declare function getPendingQuestions(homeDir?: string): BridgeQueueItem[];
/**
 * Marks a queued question as `answered` with the tutor's reply atomically.
 * Returns `null` if no item with the given `id` exists.
 */
export declare function postTutorReply(homeDir: string | undefined, id: string, reply: string): BridgeQueueItem | null;
//# sourceMappingURL=bridgeQueue.d.ts.map