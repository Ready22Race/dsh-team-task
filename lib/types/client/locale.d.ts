/**
 * Team-task browser copy (English + Simplified Chinese). Registered into the
 * host locale service; the active locale is resolved per read, so the UI
 * follows the Settings language switch without a reload.
 * @module team-task/client/locale
 */
export declare const NS: "team.task";
/** English dictionary — the key set every other dictionary must cover. */
export declare const en: {
    readonly panelLabel: "Team task board";
    readonly openBoard: "Open board";
    readonly minimize: "Minimize";
    readonly close: "Close";
    readonly openLead: "Open lead session";
    readonly switchTask: "Switch task";
    readonly filterAll: "All";
    readonly filterActive: "Active";
    readonly filterIssues: "Issues";
    readonly live: "Live";
    readonly waiting: "Waiting";
    readonly finished: "Finished";
    readonly elapsed: "{time} elapsed";
    readonly needsReview: "{count} to review";
    readonly mailQueued: "{from} → {to} · queued";
    readonly emptyFilter: "Nothing here";
    readonly stateQueued: "queued";
    readonly stateBlocked: "blocked";
    readonly stateDispatched: "dispatched";
    readonly stateRunning: "running";
    readonly stateReview: "review";
    readonly stateUnclaimed: "unclaimed";
    readonly stateDone: "done";
    readonly stateCancelled: "cancelled";
    readonly waitsFor: "waits {deps}";
    readonly attemptN: "attempt {n}";
    readonly membersCount: "{n} members";
    readonly membersRunning: "{n} running";
    readonly inheritedRoute: "inherited route";
    readonly openMember: "Open {name}";
    readonly copy: "Copy";
    readonly copied: "Copied";
    readonly reworkFeedback: "Rework feedback";
    readonly runOpen: "open";
    readonly runCompleted: "completed";
    readonly runTurnEnded: "turn ended";
    readonly runFailed: "failed";
    readonly inspectMeta: "{status} · attempt {attempt} · fence {fence}";
    readonly stageApproved: "{done} of {total} approved";
    readonly noTask: "No team task yet";
    readonly leadUnavailable: "This lead session is not available in the current workspace.";
    readonly reviewKeys: "Needs review: {keys}";
    readonly noOutput: "No output yet";
    readonly noRuns: "No runs yet";
    readonly workspaceFallback: "Workspace";
    readonly nodesPlanned: "{n} nodes planned";
    readonly reviewStatus: "Needs review";
};
/** Every key the UI may translate. */
export type TeamTaskKey = keyof typeof en;
/** Simplified Chinese dictionary, key-for-key with English. */
export declare const zh: Record<TeamTaskKey, string>;
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface LocaleNamespaceMap {
        /** Team-task board and conversation card copy. */
        'team.task': TeamTaskKey;
    }
}
