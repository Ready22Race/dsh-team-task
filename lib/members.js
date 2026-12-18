/**
 * Member subagent runtime: spawn durable continuable children with a role
 * profile, deliver messages/assignments, observe real activity.
 *
 * A member is a *role*, not a clone of the lead (design.md §5): its route
 * defaults to a snapshot of the lead's current provider/model, but the role
 * profile may override provider/model and name a role playbook the member
 * loads on demand (progressive loading, design.md §4).
 *
 * DSH 0.2 note: subagent persona and per-child tool filters were replaced by
 * Agent Preset composition. Members therefore join the lead's current preset;
 * the role persona is injected into the first assignment prompt, and the
 * lead-only `teamwork_*` tools are hidden from each live member through
 * `ctx.tools.restrict()` on that member's agent context.
 * @module team-task/members
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import { LEAD_KEY } from "./types.js";
/** Lead-only tools hidden from members at spawn time. */
const MEMBER_DENIED_TOOLS = [
    'teamwork_create',
    'teamwork_add_member',
    'teamwork_plan',
    'teamwork_dispatch',
    'teamwork_await',
    'teamwork_review',
    'teamwork_finish',
];
/**
 * DSH 0.2's built-in Agent Teams management tools. They are hidden from a
 * team-task member when they are registered, so a worker cannot start its
 * own native team task by accident. Dynamic on purpose: a profile without
 * the built-in team tools must not fail `tools.restrict()` on unknown names.
 */
const NATIVE_TEAM_TOOLS = [
    'team_task_create',
    'team_task_list',
    'team_task_get',
    'team_task_update',
];
/** Restore the SessionId brand on an id round-tripped through the log. */
export function brandedSessionId(value) {
    return value;
}
/** The compact member persona — a pointer, not a policy dump (design.md §4). */
export function memberPersona(state, member, stateDir) {
    const playbookHint = member.playbook === undefined
        ? 'teamwork_playbook with role "member"'
        : `teamwork_playbook with role "member" and again with role "${member.playbook}"`;
    const effortLine = member.effort === undefined ? '' : `\nEffort guidance for your role (apply to every node unless the assignment overrides it): ${member.effort}.`;
    return `You are ${member.name}, a member of team-task "${state.name}" (goal: ${state.goal}). Your role: ${member.role}. The lead plans and reviews; you execute assigned plan nodes.${effortLine}

Before your first node, call ${playbookHint} to load your working protocol. Non-negotiable rules even before loading it:
1. Assignments carry a node key and a fence number. Include that exact fence in every teamwork_complete call; a stale-fence rejection means the node was reassigned — stop that work immediately.
2. When you finish a node, call teamwork_complete (fence, output) BEFORE ending your turn. If you end your turn without it, the runtime settles your run as unclaimed and the lead reviews whatever is on disk.
3. Message the lead or teammates with teamwork_send; check your situation with teamwork_status.
4. ${stateDir}/tasks/${state.id}/ is read-only diagnostics (log.jsonl = truth); mutate task state only through teamwork_* tools.
5. You are a worker: never plan, dispatch, review, or finish the task.`;
}
// Members spawn LAZILY: there is no welcome turn. The first prompt a member
// ever sees is its first node assignment (spawnMember's firstPrompt), so no
// tokens are spent before real work exists and there is no idle window for
// the member to freelance in.
/** Build the assignment prompt for a dispatch ticket. */
export function assignmentPrompt(node, state, stateDir, effortHint) {
    const goal = node.goal === undefined ? '' : `\n\n${node.goal}`;
    const feedback = node.feedback === undefined
        ? ''
        : `\n\nLead feedback on the previous attempt (attempt ${node.attempts - 1}) — address every point:\n${node.feedback}`;
    const effort = effortHint ?? node.effortHint ?? node.effort;
    const effortLine = effort === undefined ? '' : `\nEffort guidance: ${effort}.`;
    return `team-task assignment from the shared plan.

Node: ${node.key} — ${node.title}${goal}${feedback}
Fence: ${node.fence} (attempt ${node.attempts})${effortLine}

Work only this node this turn. When done, call teamwork_complete with node_key=${node.key}, fence=${node.fence}, and a self-contained output. Then report anything the lead must know via teamwork_send (to=${LEAD_KEY}) and end your turn.

State policy: ${stateDir}/tasks/${state.id}/ is read-only diagnostics; mutate task state only through teamwork_* tools.`;
}
/**
 * Lead-only tools are hidden from a live member's agent scope. The harness
 * keeps the restriction for as long as that Agent instance lives; this map
 * also tears them down when the plugin unloads. Restrictions are keyed by
 * session id so a cold-resumed member gets a fresh restriction applied.
 */
const memberRestrictions = new Map();
/** Hide lead-only tools from one live member agent (idempotent). */
export function restrictMemberAgent(agent) {
    if (memberRestrictions.has(agent.id))
        return;
    try {
        const deny = [...MEMBER_DENIED_TOOLS];
        for (const name of NATIVE_TEAM_TOOLS) {
            if (agent.ctx.tools.get(name) !== undefined)
                deny.push(name);
        }
        const dispose = agent.ctx.effect(() => {
            const unrestrict = agent.ctx.tools.restrict({ deny });
            return () => {
                unrestrict();
                memberRestrictions.delete(agent.id);
            };
        }, 'team-task: member tool policy');
        memberRestrictions.set(agent.id, dispose);
    }
    catch (error) {
        // Restrictions are a prompt-budget and least-privilege nicety; every
        // lead-only tool still refuses a member at execution time.
        agent.ctx.logger.warn(`team-task: could not restrict member tools for ${agent.id}: ${String(error)}`);
    }
}
/** Apply the member restriction to a live session, when one exists. */
export function ensureMemberToolPolicy(ctx, sessionId) {
    if (sessionId === '')
        return;
    const live = ctx.agents.get(brandedSessionId(sessionId));
    if (live !== undefined)
        restrictMemberAgent(live);
}
/** Lift every restriction this plugin installed (called on plugin unload). */
export function disposeMemberToolPolicies() {
    for (const dispose of [...memberRestrictions.values()]) {
        try {
            void dispose();
        }
        catch { /* agent already gone */ }
    }
    memberRestrictions.clear();
}
/**
 * Spawn one member as a durable continuable subagent of the lead and return
 * its child session id. Route resolution (design.md §5): explicit profile
 * fields win; otherwise the child inherits the lead's current route. The
 * member joins the lead's Agent Preset; the role persona is delivered in its
 * first assignment prompt.
 */
export async function spawnMember(ctx, config, lead, state, member, stateDir, workspace, firstPrompt, signal) {
    // Fail loud at first use: provider registration is a sibling plugin row's
    // effect and may settle after mount (loader activates rows concurrently).
    const provider = ctx.subagents.getProvider(config.provider);
    if (provider === undefined) {
        throw new Error(`team-task: no subagent provider "${config.provider}" is registered`);
    }
    if (provider.prepareContinuable === undefined) {
        throw new Error(`team-task: provider "${config.provider}" does not support continuable members`);
    }
    const agentOptions = {};
    if (member.provider !== undefined)
        agentOptions.provider = member.provider;
    if (member.model !== undefined)
        agentOptions.model = member.model;
    const hasRouteOverride = Object.keys(agentOptions).length > 0;
    if (hasRouteOverride && !provider.capabilities.agentOptions) {
        throw new Error(`team-task: provider "${config.provider}" cannot apply a member route override`);
    }
    if (config.maxDepth !== undefined && !provider.capabilities.depthLimit) {
        throw new Error(`team-task: provider "${config.provider}" cannot enforce a member depth limit`);
    }
    if (config.maxDepth !== undefined && config.maxDepth < 1) {
        throw new Error('team-task: memberMaxDepth is 0 — this task may not spawn members');
    }
    const persona = memberPersona(state, { ...member, sessionId: '', addedAt: Date.now() }, stateDir);
    const activation = await ctx.subagents.startActivation({
        provider: config.provider,
        label: `team-task:${state.id}:${member.name}`,
        prompt: [{ type: 'text', text: `${persona}\n\n${firstPrompt}` }],
        parent: lead,
        cwd: workspace,
        signal,
        delivery: 'caller',
        ...hasRouteOverride ? { agentOptions } : {},
        ...config.maxDepth !== undefined ? { maxDepth: config.maxDepth } : {},
    });
    // The member is published by the time startActivation settles.
    ensureMemberToolPolicy(ctx, activation.childId);
    // Caller delivery means no parent completion notice; infrastructure
    // failures are still worth a log line. The scheduler settles node state.
    void activation.result.catch((error) => {
        ctx.logger.warn(`team-task: member ${member.name} activation failed: ${String(error)}`);
    });
    return activation.childId;
}
/**
 * Deliver one message into a member's inbox (the member's next step or a new
 * turn). Best-effort: failure is reported as false; the durable log already
 * holds the message (design.md A4).
 */
export async function deliverToMember(ctx, lead, childId, text, signal) {
    try {
        // A cold-resumed member gets a fresh Agent instance and loses the old
        // instance's restriction, so re-apply before waking it.
        ensureMemberToolPolicy(ctx, childId);
        await ctx.subagents.sendMessage(lead, brandedSessionId(childId), [{ type: 'text', text }], { signal });
        return true;
    }
    catch (error) {
        ctx.logger.warn(`team-task: delivery to member ${childId} failed: ${String(error)}`);
        return false;
    }
}
/**
 * Deliver a durable report at the lead's nearest model boundary. `steer`
 * targets the next step while the lead runs and wakes a turn when idle.
 */
export function steerLead(lead, from, content, form = 'relay') {
    try {
        lead.steer(createUserMessage({
            content: [{ type: 'text', text: `team-task message from ${from}:\n\n${content}` }],
            source: form === 'notice'
                ? { kind: 'team-task', form: 'notice', summary: `team-task: ${from} update` }
                : { kind: 'team-task', form: 'relay' },
        }));
        return true;
    }
    catch {
        return false;
    }
}
/** Request cancellation of one live member's current turn (best effort). */
export function interruptMember(ctx, lead, childId) {
    try {
        ctx.subagents.interrupt(brandedSessionId(childId), { kind: 'ancestor', agent: lead });
    }
    catch (error) {
        ctx.logger.warn(`team-task: interrupt of member ${childId} failed: ${String(error)}`);
    }
}
/** Real activity of one member session: running / idle / ready (cold). */
export function memberActivity(ctx, sessionId) {
    if (sessionId === '')
        return 'ready';
    const live = ctx.agents.get(brandedSessionId(sessionId));
    return live === undefined ? 'ready' : live.status;
}
