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
exports.DEFAULT_GIT_DIFF_MAX_CHARS = void 0;
exports.getGitDiff = getGitDiff;
const node_child_process_1 = require("node:child_process");
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const node_util_1 = require("node:util");
const execFileAsync = (0, node_util_1.promisify)(node_child_process_1.execFile);
exports.DEFAULT_GIT_DIFF_MAX_CHARS = 16_000;
const GIT_MAX_BUFFER_BYTES = 10 * 1024 * 1024;
async function runGitCommand(cwd, args) {
    const { stdout } = await execFileAsync('git', args, {
        cwd,
        maxBuffer: GIT_MAX_BUFFER_BYTES,
        windowsHide: true,
        encoding: 'utf8',
    });
    return stdout;
}
/**
 * Runs `git status --short` and `git diff` (or `git diff --staged`) in `workspacePath`
 * with a safe character limit and clean handling when the path is not a Git repository.
 */
async function getGitDiff(options = {}) {
    const resolvedPath = path.resolve(options.workspacePath?.trim() || process.cwd());
    const stagedOnly = options.stagedOnly ?? false;
    const maxChars = typeof options.maxChars === 'number' && Number.isFinite(options.maxChars) && options.maxChars > 0
        ? Math.floor(options.maxChars)
        : exports.DEFAULT_GIT_DIFF_MAX_CHARS;
    if (!fs.existsSync(resolvedPath)) {
        return {
            isGitRepo: false,
            workspacePath: resolvedPath,
            stagedOnly,
            status: '',
            diff: '',
            truncated: false,
            totalChars: 0,
            error: `Workspace path does not exist: ${resolvedPath}`,
        };
    }
    try {
        const insideWorkTree = await runGitCommand(resolvedPath, [
            'rev-parse',
            '--is-inside-work-tree',
        ]);
        if (insideWorkTree.trim() !== 'true') {
            return {
                isGitRepo: false,
                workspacePath: resolvedPath,
                stagedOnly,
                status: '',
                diff: '',
                truncated: false,
                totalChars: 0,
                error: 'Path is not inside a Git working tree.',
            };
        }
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
            isGitRepo: false,
            workspacePath: resolvedPath,
            stagedOnly,
            status: '',
            diff: '',
            truncated: false,
            totalChars: 0,
            error: `Not a Git repository: ${message}`,
        };
    }
    const [rawStatus, rawDiff] = await Promise.all([
        runGitCommand(resolvedPath, ['status', '--short']),
        runGitCommand(resolvedPath, stagedOnly ? ['diff', '--staged'] : ['diff']),
    ]);
    const status = rawStatus.trimEnd();
    const totalChars = rawDiff.length;
    const truncated = totalChars > maxChars;
    const diff = truncated ? rawDiff.slice(0, maxChars) : rawDiff;
    return {
        isGitRepo: true,
        workspacePath: resolvedPath,
        stagedOnly,
        status,
        diff,
        truncated,
        totalChars,
    };
}
//# sourceMappingURL=gitDiff.js.map