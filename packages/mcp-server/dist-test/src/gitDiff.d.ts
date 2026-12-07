export declare const DEFAULT_GIT_DIFF_MAX_CHARS = 16000;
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
/**
 * Runs `git status --short` and `git diff` (or `git diff --staged`) in `workspacePath`
 * with a safe character limit and clean handling when the path is not a Git repository.
 */
export declare function getGitDiff(options?: GetGitDiffOptions): Promise<GetGitDiffResult>;
//# sourceMappingURL=gitDiff.d.ts.map