/**
 * team-task for DeepSeek Harness — long-horizon multi-agent tasks.
 *
 * Lead/member orchestration with an event-log source of truth,
 * runtime-owned settlement, a reviewed plan DAG (approve/rework gate),
 * fence-guarded execution, a resident reconciler, and progressive
 * playbook loading. See docs/design.md.
 *
 * Install (bundle): `dsh plugin --profile <name> add @ready22race/dsh-team-task`
 * @module team-task
 */
import z from '@deepseek-ai/schemastery';
import { installBoardRoutes } from "./board-server.js";
import { registerTeamTaskCommand } from "./command.js";
import { disposeMemberToolPolicies } from "./members.js";
import { installScheduler } from "./scheduler.js";
import { registerTeamTaskTools } from "./tools.js";
export const name = 'team-task';
export const inject = ['tools', 'llm', 'subagents', 'systemPrompt', 'agents', 'commands'];
export const Config = z.object({
    stateDir: z.string().default('.team-task'),
    memberProvider: z.string().default('spawn'),
    memberMaxDepth: z.natural().default(1),
    maxMembers: z.natural().min(1).default(8),
    reconcileIntervalMs: z.natural().min(5000).default(30000),
    promptSectionOrder: z.natural().default(118),
});
/**
 * The resident trigger — deliberately tiny (design.md §4). The full protocol
 * loads on demand through `teamwork_playbook`.
 */
const TRIGGER_SECTION = `team-task runs a goal as a lead/member team: a reviewed plan DAG, durable members, runtime settlement and crash recovery. The user can also start one explicitly with /team-task <goal>.
USE IT when the goal (a) needs 3+ distinct deliverables that different roles should own, or (b) has steps that must be reviewed before later steps build on them, or (c) is expected to outlive one turn — e.g. multi-source research reports, repo-wide audits, staged analysis→synthesis→writeup pipelines.
DO NOT use it for single-file edits, one lookup, a quick question, or anything you can finish well in one turn — the plan/review overhead is not free.
When it applies, say so in one line and call teamwork_playbook role="lead" FIRST; the playbook owns the rest. Members load role "member" themselves.
Loop: teamwork_create → add_member → plan → dispatch/auto-flow → await → review (approve unlocks dependents; rework returns feedback) → finish.`;
export function apply(ctx, config) {
    const resolved = {
        stateDir: config.stateDir ?? '.team-task',
        memberProvider: config.memberProvider ?? 'spawn',
        memberMaxDepth: config.memberMaxDepth ?? 1,
        maxMembers: config.maxMembers ?? 8,
        reconcileIntervalMs: config.reconcileIntervalMs ?? 30000,
    };
    ctx.systemPrompt.section({
        name: 'team-task:trigger',
        order: config.promptSectionOrder ?? 118,
        text: TRIGGER_SECTION,
    });
    const scheduler = installScheduler(ctx, {
        stateDir: resolved.stateDir,
        reconcileIntervalMs: resolved.reconcileIntervalMs,
        memberRuntime: {
            provider: resolved.memberProvider,
            ...resolved.memberMaxDepth === undefined ? {} : { maxDepth: resolved.memberMaxDepth },
        },
    });
    registerTeamTaskTools(ctx, resolved, scheduler);
    // Deterministic entry point, independent of model judgement.
    registerTeamTaskCommand(ctx, resolved.stateDir);
    // Board data plane (design.md §6): projection bootstrap + incremental log.
    // Optional composition: the web server and workspace registry may bind
    // after this plugin, and headless profiles never mount them (the plugin
    // stays tool-only there). `ctx.inject` activates the routes only when both
    // are present and disposes them when either goes away.
    ctx.inject(['webServer', 'workspaceRegistry'], (webCtx) => {
        const dispose = installBoardRoutes(webCtx, {
            stateDir: resolved.stateDir,
            trackWorkspace: workspace => scheduler.trackWorkspace(workspace),
        });
        webCtx.effect(() => dispose, 'team-task: board routes');
    });
    // Member tool restrictions live on each member Agent's context. Their
    // session ids can outlive this plugin instance, so lift them on unload.
    ctx.effect(() => () => disposeMemberToolPolicies(), 'team-task: member tool policies');
}
