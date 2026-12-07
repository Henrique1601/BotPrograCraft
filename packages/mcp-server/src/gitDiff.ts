import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const DEFAULT_GIT_DIFF_MAX_CHARS = 16_000;
const GIT_MAX_BUFFER_BYTES = 10 * 1024 * 1024;

export interface GetGitDiffOptions {
  workspacePath?: string;
  stagedOnly?: boolean;
  maxChars?: number;
}

export interface GetGitDiffResult {
  isGitRepo: boolean;
  workspacePath: string;
  stagedOnly: boolean;
  status: string;
  diff: string;
  truncated: boolean;
  totalChars: number;
  error?: string;
}

async function runGitCommand(cwd: string, args: string[]): Promise<string> {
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
export async function getGitDiff(options: GetGitDiffOptions = {}): Promise<GetGitDiffResult> {
  const resolvedPath = path.resolve(options.workspacePath?.trim() || process.cwd());
  const stagedOnly = options.stagedOnly ?? false;
  const maxChars =
    typeof options.maxChars === 'number' && Number.isFinite(options.maxChars) && options.maxChars > 0
      ? Math.floor(options.maxChars)
      : DEFAULT_GIT_DIFF_MAX_CHARS;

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
  } catch (error) {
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
