"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.readBridgeQueue = readBridgeQueue;
exports.enqueueQuestion = enqueueQuestion;
exports.getPendingQuestions = getPendingQuestions;
exports.postTutorReply = postTutorReply;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const stateReader_1 = require("./stateReader");
const BRIDGE_QUEUE_FILENAME = 'bridge-queue.json';
function isNodeError(error) {
    return error instanceof Error && 'code' in error;
}
function getBridgeQueuePath(homeDir) {
    const home = (0, stateReader_1.getBotPrograCraftHome)(homeDir);
    return {
        home,
        filePath: path.join(home, BRIDGE_QUEUE_FILENAME),
    };
}
function writeBridgeQueueAtomic(homeDir, items) {
    const { home, filePath } = getBridgeQueuePath(homeDir);
    fs.mkdirSync(home, { recursive: true });
    const tempPath = path.join(home, `${BRIDGE_QUEUE_FILENAME}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
    try {
        fs.writeFileSync(tempPath, JSON.stringify(items, null, 2), 'utf8');
        fs.renameSync(tempPath, filePath);
    }
    catch (error) {
        try {
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
        }
        catch {
            // Ignore cleanup errors
        }
        throw error;
    }
}
/**
 * Reads all items from `<BOTPROGRACRAFT_HOME>/bridge-queue.json`.
 * Returns an empty array when the queue file does not exist yet.
 */
function readBridgeQueue(homeDir) {
    const { filePath } = getBridgeQueuePath(homeDir);
    let raw;
    try {
        raw = fs.readFileSync(filePath, 'utf8');
    }
    catch (error) {
        if (isNodeError(error) && error.code === 'ENOENT') {
            return [];
        }
        throw error;
    }
    if (!raw.trim()) {
        return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
        return [];
    }
    return parsed;
}
/**
 * Appends a question item to `<BOTPROGRACRAFT_HOME>/bridge-queue.json` atomically.
 */
function enqueueQuestion(homeDir, item) {
    const queue = readBridgeQueue(homeDir);
    const entry = { ...item };
    queue.push(entry);
    writeBridgeQueueAtomic(homeDir, queue);
    return entry;
}
/**
 * Returns all `pending` items from `<BOTPROGRACRAFT_HOME>/bridge-queue.json`.
 */
function getPendingQuestions(homeDir) {
    return readBridgeQueue(homeDir).filter((item) => item.status === 'pending');
}
/**
 * Marks a queued question as `answered` with the tutor's reply atomically.
 * Returns `null` if no item with the given `id` exists.
 */
function postTutorReply(homeDir, id, reply) {
    const queue = readBridgeQueue(homeDir);
    const index = queue.findIndex((item) => item.id === id);
    if (index === -1) {
        return null;
    }
    const updated = {
        ...queue[index],
        status: 'answered',
        reply,
        answeredAt: Date.now(),
    };
    queue[index] = updated;
    writeBridgeQueueAtomic(homeDir, queue);
    return updated;
}
//# sourceMappingURL=bridgeQueue.js.map