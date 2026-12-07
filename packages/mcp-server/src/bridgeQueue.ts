import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { BridgeQueueItem } from '@botprogracraft/shared';
import { getBotPrograCraftHome } from './stateReader';

const BRIDGE_QUEUE_FILENAME = 'bridge-queue.json';

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && 'code' in error;
}

function getBridgeQueuePath(homeDir?: string): { home: string; filePath: string } {
  const home = getBotPrograCraftHome(homeDir);
  return {
    home,
    filePath: path.join(home, BRIDGE_QUEUE_FILENAME),
  };
}

function writeBridgeQueueAtomic(homeDir: string | undefined, items: BridgeQueueItem[]): void {
  const { home, filePath } = getBridgeQueuePath(homeDir);
  fs.mkdirSync(home, { recursive: true });

  const tempPath = path.join(
    home,
    `${BRIDGE_QUEUE_FILENAME}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );

  try {
    fs.writeFileSync(tempPath, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

/**
 * Reads all items from `<BOTPROGRACRAFT_HOME>/bridge-queue.json`.
 * Returns an empty array when the queue file does not exist yet.
 */
export function readBridgeQueue(homeDir?: string): BridgeQueueItem[] {
  const { filePath } = getBridgeQueuePath(homeDir);

  let raw: string;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (isNodeError(error) && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  if (!raw.trim()) {
    return [];
  }

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed as BridgeQueueItem[];
}

/**
 * Appends a question item to `<BOTPROGRACRAFT_HOME>/bridge-queue.json` atomically.
 */
export function enqueueQuestion(
  homeDir: string | undefined,
  item: BridgeQueueItem,
): BridgeQueueItem {
  const queue = readBridgeQueue(homeDir);
  const entry: BridgeQueueItem = { ...item };
  queue.push(entry);
  writeBridgeQueueAtomic(homeDir, queue);
  return entry;
}

/**
 * Returns all `pending` items from `<BOTPROGRACRAFT_HOME>/bridge-queue.json`.
 */
export function getPendingQuestions(homeDir?: string): BridgeQueueItem[] {
  return readBridgeQueue(homeDir).filter((item) => item.status === 'pending');
}

/**
 * Marks a queued question as `answered` with the tutor's reply atomically.
 * Returns `null` if no item with the given `id` exists.
 */
export function postTutorReply(
  homeDir: string | undefined,
  id: string,
  reply: string,
): BridgeQueueItem | null {
  const queue = readBridgeQueue(homeDir);
  const index = queue.findIndex((item) => item.id === id);
  if (index === -1) {
    return null;
  }

  const updated: BridgeQueueItem = {
    ...queue[index],
    status: 'answered',
    reply,
    answeredAt: Date.now(),
  };
  queue[index] = updated;
  writeBridgeQueueAtomic(homeDir, queue);
  return updated;
}
