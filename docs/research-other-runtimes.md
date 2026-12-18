# DSH × other agent runtimes: capabilities, plugins, and team-task feasibility

**Date:** 2026-12-18 (Asia/Shanghai) · **Researched against:** DSH 0.2.2-rc.5 · **Re-checked against:** DSH 0.3.0-rc.4 (`/tmp/dsh-0.3-rc4`) · **Plugin under study:** `/Users/river/Documents/self/dsh-team-task` (now migrated to the 0.3.0-rc.4 APIs).

**Evidence tags:** `[V]` verified against the installed 0.2.2-rc.5 sources/docs or local files; the core mechanism findings were re-checked against 0.3.0-rc.4 (see the note below and the 0.3 review); `[W]` verified from fetched public READMEs/design notes/npm metadata, not installed here; `[I]` inference or unverified claim. Section 5 is `[W]` unless noted.

## 中文摘要

1. **能唤醒，但“唤醒一个外部 Agent 做一件事”和“把外部 Agent 变成 durable 团队成员”是两回事。** DSH 0.2.2（0.3.0-rc.4 复核结论相同）通过 `ctx.subagents` 的 external providers 可以把一次性任务交给 Claude Code、Codex、任意 ACP agent，或一个嵌套的 DSH SDK runtime；它们都会**每次新建子进程、执行一轮、返回最终文本**，然后结束。
2. **外部 provider 明确不支持后续消息、续聊、cold resume。** 官方文档原话是 “External executions reject follow-ups”；external child 在父会话中没有本地 Session，也不能被打开或继续。ACP 包的 Dev Note 直接把 “Continuable ACP children” 列为未来工作 `[V][W]`。
3. **官方集成共有四个 provider 包：** `@deepseek-ai/dsh-subagent-acp`（provider `acp`）、`dsh-subagent-claude-code`（`claude-code`）、`dsh-subagent-codex`（`codex`）、`dsh-subagent-dsh-sdk`（`dsh-sdk`）。其中 Claude Code 与 Codex 是官方 on-demand bundle，自带工具 `subagent_claude_code` / `subagent_codex`；ACP 与 DSH SDK 是普通 provider 包，需要手工在 profile patch 中挂载 `[V][W]`。
4. **反向能力也存在：** DSH 可以作为 ACP server（profile `acp`）或 SDK JSON-RPC server（profile `sdk`）被外部 orchestrator、编辑器、OpenClaw、脚本创建/恢复 Session、发 prompt、用审批和事件流控制。这是“其他 runtime 唤醒 DSH”，不是“DSH 唤醒其他 runtime” `[V][W]`。
5. **第三方插件主要分三类：** (a) ACP agent 当 LLM 路由，在普通对话里直接与 Claude Code/Codex 等对话（Fleey `deepseek-harness-acp`、`dsh-acp-agents`）；(b) 多轮外部 agent / 子代理（`dsh-plugin-external-agents` 的 `threadId`、`dsh-acp-agents` 的 `acp_delegate`）；(c) 唤醒/自动化（`dsh-automation`、`dsh-webhook`、`dsh-sentinel`，以及核心 `schedule`、experimental `webhook`）。它们解决的分别是“用别人的模型/订阅/工具”“多轮外部会话”“事件/定时唤醒”，而不是“外部 agent 成为持久团队成员” `[W]`。
6. **team-task 当前只支持本地可续接 subagent。** `spawnMember` 还要求 provider 有 `prepareContinuable`（`src/members.ts` 的 `spawnMember`）；成员生命周期依赖本地 Session、`sendMessage`、`ctx.agents` 和 `agent/status` idle edge（`src/members.ts` 的 `deliverToMember` / `memberActivity`，`src/scheduler.ts` 的 `onStatus`）。外部 provider 这些都没有。
7. **要支持外部成员必须改成员模型而不是改一个配置项：** 增加 member kind 与 per-member provider；每个节点/续派都新建 activation；按 `activation.result` 结算；团队消息不再可用；注入完整的 role/playbook 文本；处理“重启后运行中任务丢失、重试可能重复产生副作用”；权限/认证静态落在 provider 配置上。
8. **0.3.0-rc.4 复核：** `SubagentProvider` 仍以 `continuable?: true` 区分本地可续接 provider 与外部一次性 provider；ACP / Claude Code / Codex / DSH SDK 的 0.3 README 仍明确写明“每次 activation 执行一次、不接受后续输入或续聊”，官方 bundle 列表仍提供 Claude Code 与 Codex。本文关于“一次性、非 durable 成员”的结论不变，变化的是 team-task 侧的 provider 判断改为 `provider.continuable`。
9. **推荐分阶段：** 立即使用 **Option 0**（不改 team-task：节点派给 lead，由 lead 调用官方外部 subagent 工具）；随后做 **Option A**（“一次性外部成员”）；**Option B**（把 ACP agent 当作本地成员的 LLM 路由）改动小但破坏 team-task 工具协议，不建议作为核心方案；**Option C**（team-task 自己或第三方维护多轮外部成员）成本/风险高，只有在确实需要多轮外部 worker 时再做。
10. **关键安全点：** 官方外部 provider 不经过 DSH 审批桥，也不支持 DSH 的 persona/toolFilter/preset 约束；权限是部署静态模式（ACP `allow|reject`；Codex/Claude 各几种 mode），子 agent 用自己的工具和沙箱。team-task 不能假定外部成员遵守 DSH 的工具白名单或工作区策略 `[V][W]`。

## 1. Executive summary

- **Outbound delegation exists and is first-class** in DSH 0.2.2-rc.5: named `ctx.subagents` providers, unified `startActivation`, process isolation, credential-scrubbed environments, cancellation, capacity accounting, completion notices, and provider packages for ACP, Claude Code, Codex, and a nested DSH SDK runtime.
- **It is intentionally one-shot.** External providers implement `start()` only; local spawn/fork implement `prepareContinuable()`. External runs have no parent-side DSH Session, no inbox, no `sendMessage`/follow-up, no cold resume, and no access to the parent's DSH tool registry/policy (a DSH SDK child has its own isolated runtime and tools). Calls to `sendMessage` target local children only `[V]`.
- **DSH itself is callable from other runtimes** over ACP (`dsh-acp`, profile `acp`) and the SDK JSON-RPC server (`dsh-sdk-jsonrpc-server`, profile `sdk`): external clients can create/resume sessions, prompt, stream events, approve, and wait `[V]`.
- **Wake/automation seams** exist but target DSH Sessions: the shipped host-wide `schedule` service (durable reminders, host must be running), an experimental core `webhookRuntime` (fire-and-forget Session creation, no queue/retry/dedupe/result), process-local `jobs`, plus third-party durable automation (`dsh-automation`, `dsh-webhook`, `dsh-sentinel`) `[V][W]`.
- **Third-party bridges are active** but most are small, single-maintainer plugins that do not provide team-task's durable member semantics. The closest are ACP-as-LLM and ACP subagent plugins in section 5.
- **For team-task, the blocker is the member lifecycle, not the transport.** No official or third-party plugin turns an external agent into a continuable member of a DSH subagent tree. That layer must be added by team-task (Option A) or owned by a dedicated external-member manager (Option C).
- **No A2A transport yet:** the ACP design note calls A2A a future sibling transport `[W]`.

## 2. Mechanism inventory (DSH 0.2.2-rc.5)

| Mechanism | Direction | What it does | Status | Key limit |
|---|---|---|---|---|
| `ctx.subagents` local providers (`spawn`, `fork`) | DSH → DSH | Durable child Agents with a local Session, inbox, follow-ups, cold resume (`prepareContinuable`) | Installed (`dsh-subagent-spawn-in-process`, `-fork-in-process`) `[V]` | Local in-process only |
| External subagent providers: ACP, Claude Code, Codex, DSH SDK | DSH → other runtime | One execution per activation; final text returned; no continuation | Packages published at 0.2.2-rc.5; Claude Code/Codex are on-demand bundles, ACP/DSH SDK are manual rows `[V][W]` | One-shot; no Session, inbox, follow-ups, or resume |
| `dsh-tool-subagent` + control tools | DSH → subagents | Model-facing delegation; returns child name/activation; `send_message`, interrupt, `list_agents` | Installed `[V]` | Control tools apply to local continuable children only |
| Workflow / PTC (`ctx.workflowEngine`, PTC) | DSH → subagents | Scripted orchestration; can choose `subagentProvider` and await results with `delivery: 'caller'` | Installed `[V]` | External children still one-shot; no new continuation |
| ACP server (`dsh-acp`, profile `acp`) | other → DSH | External ACP client drives DSH Sessions: initialize, newSession, prompt, list/resume/close, config options, MCP servers, permissions | Installed (`dsh-acp-app`, `~/.dsh/profiles/acp`) `[V]` | Automation-only surface; local stdio trust; no DSH presentation cards |
| SDK JSON-RPC server (`dsh-sdk-jsonrpc-server`, profile `sdk`) | other → DSH | Stdio JSON-RPC; sessions, prompt queue, event stream, resume, wait, approvals, shutdown | Installed (`dsh-sdk-app`, profile `sdk`) `[V]` | Stdout is protocol-only; no GUI; host owns workspace, credentials, permissions |
| MCP client (`dsh-mcp-client`) | DSH → tools | Connect MCP servers; their tools appear as `mcp__<server>__<tool>` | Installed `[V]` | Tools/resources, **not agents**; no agent-as-MCP adapter shipped |
| Schedule (`ctx.schedule`) | host → DSH Session | Durable host-wide reminders; targets existing/new Sessions; 7 timing kinds | Installed `[V]` | Host must run; delivery receipt means inbox write, not completion; only prompts DSH Sessions |
| Core Webhook runtime (`ctx.webhookRuntime`) + GitHub adapter | external HTTP → DSH Session | Trusted rules turn verified deliveries into new Sessions; fire-and-forget | Experimental; referenced in docs/config catalog; package not installed but `0.2.2-rc.5` is on npm `[V][W]` | No queue/retry/dedupe/status/completion; trusted callback code |
| Jobs (`ctx.jobs`) | DSH internal | Process-local background work owned by a live Agent/Session | Installed `[V]` | Not durable; not external-agent execution |
| Plugin seams: `ctx.subprocess`, `registerProvider`, tools, events (`subagent/start|end`, `agent/status`) | build-your-own | Spawn/own processes with scrubbed env and process-tree teardown; register a SubagentProvider; observe lifecycle | Installed `[V]` | You own protocol, sessions, permissions, retries, persistence, and UI |
| A2A | — | Proposed transport | **Not implemented**; noted as future work `[W]` | — |

References: `$DSH/docs/subsystems/subagent.md:198,253,342`; `$DSH/node_modules/@deepseek-ai/dsh-subagent/README.md:59`; `$DSH/docs/config-catalog.md:3754-3890`; `$DSH/node_modules/@deepseek-ai/dsh-official-bundles/src/bundles.ts:76-79`; `$DSH/node_modules/@deepseek-ai/dsh-acp/README.md`; `$DSH/node_modules/@deepseek-ai/dsh-sdk-jsonrpc-server/README.md`; `$DSH/docs/subsystems/schedule.md`; `$DSH/docs/architecture.md:157`; `$DSH/node_modules/@deepseek-ai/dsh-mcp-client/README.md`; `$DSH/node_modules/@deepseek-ai/dsh-subprocess/README.md`.

## 3. The official external-runtime providers

### 3.1 Shared contract

`startActivation({ provider, label, name?, prompt, parent, signal, delivery })` returns `{ childId, name, messageId?, result, dispose }`. Giving `childId` selects a local backend and guarantees `messageId`; local children accept later messages and can cold-resume. External children expose one execution and reject continuation. `delivery: 'parent'` writes the model-facing completion notice and a catalog fact; `delivery: 'caller'` returns the result to the caller and emits no notice/catalog entry. `SubagentResult` carries `output`, optional `structured`, `stopReason`; external providers report `error` as a resolved stop reason, not a rejected result `[V]`.

Capability flags are exactly `agentOptions`, `agentPreset`, `outputSchema`, `depthLimit`; unsupported requested options reject before start with `UNSUPPORTED_CAPABILITY`. Claude Code, Codex and ACP advertise none; DSH SDK advertises `agentOptions` only. `maxActiveSubagents` (default 8) counts external activations too; cold resume and new starts reserve a slot, and external provider processes use the shared subprocess seam's credential scrub and process-tree teardown `[V]`.

External creation with parent delivery appends a `mode: 'external'` catalog entry (a leaf, no local Session, cannot be opened or continued); external caller-delivery runs do not enter the catalog at all. External run identity is a fresh provider-minted Session id; no product session id is persisted in the parent Session, and the provider owns the private thread/turn ids `[V][W]`.

Local children are the only ones backed by durable Session persistence: local parent delivery requires persistence, and cold resume additionally requires Session query. External providers run one execution and retain nothing resumable on the parent side, so a DSH restart loses in-flight external work even though the parent Session log survives `[V][W]`.

### 3.2 Provider comparison

| Package (default provider) | Drives | Per-run shape | Auth / permissions | Notable limits |
|---|---|---|---|---|
| `dsh-subagent-acp` (`acp`) | A configured ACP command/args (any ACP agent, including `dsh --profile acp`) | Fresh process per run; `initialize` → `newSession` → `prompt`; collects `agent_message_chunk`; child self-serves fs/terminal | Child env = credential-scrubbed parent + explicit `env`; `permission: reject` (default) or `allow` chooses first allow option; no human prompt | One process per run, no pooling; final text only; no remote workspace mapping; cwd from parent Session; no optional capabilities `[V][W]` |
| `dsh-subagent-claude-code` (`claude-code`) | Official `@anthropic-ai/claude-agent-sdk` 0.3.263 + bundled Claude Code 2.1.263 | Fresh SDK `query()` per run; `persistSession: false`; one result (`subtype: success`, nonblank) | Native Claude user/project/local settings and login; `permissionMode`: `dontAsk` (default), `acceptEdits`, `auto`, `plan`, `bypassPermissions`; remaining prompts denied; no DSH approval UI | No continuation/resume/pooling; no host `claude` fallback; platform payload required; optional model only; adds global tool `subagent_claude_code` (chat preset excludes it); on-demand bundle `[W]` |
| `dsh-subagent-codex` (`codex`) | Official `@openai/codex` 0.153.4 wrapper, `app-server --stdio` | Fresh app-server, ephemeral thread, one `turn`; selects `final_answer` message | Native Codex login/config; `permissionMode`: `never` (default), `approve-for-me`, `dangerously-bypass-approvals-and-sandbox`; approvals denied unattended | One fresh process/thread/turn; no resume/pooling/progress; no DSH approval UI; optional model only; adds `subagent_codex`; on-demand bundle `[W]` |
| `dsh-subagent-dsh-sdk` (`dsh-sdk`) | A fresh DSH runtime subprocess over the SDK stdio protocol (`profile`, ordered `patches`, isolated `dshHome`, provider/model/maxTokens) | Fresh runtime per run; SDK `initialize`, prompt, `session/wait`; extracts final assistant text | Child env = scrubbed parent + explicit `env`; child profile owns tools, permissions, credentials inside its isolated home | Highest spawn cost (full plugin tree); requires child runtime `session/wait`; `agentOptions` accepted but no preset/outputSchema/depth; one-shot; not an on-demand bundle `[V][W]` |

Install facts: only `dsh-subagent-claude-code` and `dsh-subagent-codex` are in `ON_DEMAND_BUNDLES`; the ACP and DSH SDK packages have no `dsh.bundle` and must be inserted manually with `- insert: ... name: '@deepseek-ai/dsh-subagent-acp'` etc. ACP/DSH SDK are not mounted in the checked `web` profile `[V]`.

### 3.3 DSH as an agent for another runtime

- **ACP server:** `dsh-acp` advertises ACP v1 plus `session/list`, `session/resume`, `session/close`, and MCP support; each session is an independent persistent DSH Agent; it streams committed messages and thoughts, tool lifecycle, config changes, usage, and permissions; the client is trusted and no authentication is required on stdio. It is deliberately automation-only (no DSH cards/plans/terminals/client fs) `[V]`.
- **SDK server:** stdio JSON-RPC opens one Agent per `sessionId`, queues prompts, streams every Session event and Agent status, supports `session/resume`, `session/wait`, approvals, native commands, working-directory operations, and quiescent shutdown `[V]`.
- **Third-party wrappers:** `@openma/deepseek-harness-acp` offers a richer ACP adapter (tool diffs, plans, permissions, modes, skills) usable from Zed/Backchat; `dsh-openclaw-acp` exposes a DSH profile to OpenClaw's ACPX for WeChat workflows. Both drive DSH from outside; they do not make DSH wake the other runtime `[W]`.

## 4. Wake / callback / automation seams

- **Core `schedule`** is fully durable on the host and can deliver into existing Sessions, create one Session once, or create one per occurrence. It is not an arbitrary binary launcher: delivery is a durable Session inbox write; the Host must be running; a receipt does not mean the turn completed. A scheduled prompt can tell a DSH Agent to delegate to an external runtime. `[V]`
- **Experimental core `webhookRuntime`** lets a trusted plugin register rules over verified provider deliveries; the only built-in action is creating a root Workspace Session and doing a normal `followup` with the rule's prompt. It is explicitly fire-and-forget: no queue, retry, deduplication, status, crash replay, or completion result. The GitHub adapter verifies raw signed bodies. Package exists at 0.2.2-rc.5 on npm, but is not part of the installed package set `[V][W]`.
- **Jobs** are process-local: a missing settlement stays incomplete after restart; they are not a durable wake mechanism `[V]`.
- **Plugin events and tools** are the general seam: `subagent/start|end`, `agent/status`, `session/event`, `agent/pre-step`, plus `ctx.subprocess` and `ctx.tools` let a plugin observe a condition and start a process, then feed a result back through `agent.steer/inject/followup`, tool results, or its own state. DSH provides the primitives, not a generic “wake an external agent and resume it” service `[V]`.
- **Third-party durable wake/automation** (section 5): these all wake **DSH** Sessions, not arbitrary external agents. If a team-task lead is woken, it can in turn delegate to an external runtime.

## 5. Third-party plugin and bundle survey

| Plugin (link) | Approach | Problems solved | Caveats (claims from README unless noted) |
|---|---|---|---|
| [`Fleey/deepseek-harness-acp`](https://github.com/Fleey/deepseek-harness-acp) (`dsh-tauri-acp`) | Registers ACP agents (Codex, Claude Code, Gemini CLI, …) as **DSH LLM providers**; one long-lived child process per route; one ACP session per DSH session; incremental history replay; model/effort discovery from ACP `configOptions`; permissions via `ctx.approval`; settings page | Use another agent's native login/tools inside an ordinary DSH chat without leaving DSH sessions | No DSH tools in ACP turns; text/thinking only; retries disabled; images need capability checks; third-party settings UI; desktop-focused; not verified on 0.2.2-rc.5 `[W]` |
| [`lilinfangrelax/dsh-acp-agents`](https://github.com/lilinfangrelax/dsh-acp-agents) | ACP agents as LLM routes **and** as a subagent provider with `acp_delegate`; PATH detection, official ACP Registry, per-session mode/model/permission seat, process LRU, `session/resume|load`, read-only session status panel | Browse/connect installed ACP agents; interactive ACP chat; one-off delegation with completion notice | External agents use own tools (no Harness tools); text only, images dropped; auth flows manual; idle processes reclaimed; per-task process for delegation; small/single-maintainer plugin `[W]` |
| [`xuanxuan666/dsh-plugin-external-agents`](https://github.com/xuanxuan666/dsh-plugin-external-agents) | Registers `ctx.subagents` providers `external-agy`/`external-codex`/`external-claude`; multi-turn tool `external_agent` with `threadId`, cwd, permission mode, git worktree; `/use` direct chat; approval bridge to `ctx.approval`; Windows/WSL | Multi-turn external workers, direct routing, approval integration, worktree isolation | Newly published, 0-star; relies on host CLIs (`codex app-server`, `claude -p --resume`, `agy acp`); multi-turn mapping is plugin-owned; claims not independently verified `[W]` |
| [`openma-ai/deepseek-harness-acp`](https://github.com/openma-ai/deepseek-harness-acp) | Full in-process ACP adapter for DSH; maps session events to ACP text/reasoning, tool calls with diffs, plans, permissions, modes, config options, slash commands, skills; reuses `$DSH_HOME` credentials | Let Zed/Backchat (and other ACP clients) drive DSH with rich editor semantics and load existing DSH sessions | Third-party ACP surface, not a subagent bridge; compatibility floor/feature detection; larger surface to maintain `[W]` |
| [`BeAChanger/dsh-openclaw-acp`](https://github.com/BeAChanger/dsh-openclaw-acp) | Mounts official `dsh-acp` in a dedicated profile for OpenClaw ACPX + WeChat; documented process/ownership split | Messaging-channel → DSH agent automation without embedding WeChat or duplicating DSH | Direction is OpenClaw → DSH; built for DSH 0.1.0-rc.6; no MCP servers (old DSH ACP rejects them); session limitations `[W]` |
| [`Jesse-njx/dsh-tmuxctl`](https://github.com/Jesse-njx/dsh-tmuxctl) (tmux surface) | Agent-facing tmux control plane: list/send/capture/split/swap/run/watch/kill; structured JSON; captures become durable context; pane processes outlive harness restarts | Drive CLIs/agents that already live in terminals; human can attach; results captured as text; `dsh-tmux` (dushaobindoudou) advertises “panes as sessions, spawn a bot per pane” but is still unreleased; the DSH core `tmux-context` is passive | No structured agent protocol/resume/permissions beyond tmux+approval gate; watch pollers are process-local; capture is text scraping; not a team-member transport `[W]` |
| [`NanmiCoder/dsh-agent-teams`](https://github.com/NanmiCoder/dsh-agent-teams) | Team orchestrator on DSH subagents; durable members are described as continuable DSH sub-agents; plan/DAG, quality gates, panel | Proves the team-seam pattern on the local subagent seam | No external-runtime member support found in its README; it is a peer design, not an external bridge `[W]` |
| [`fuhefei/dsh-sentinel`](https://github.com/fuhefei/dsh-sentinel) | Durable sidecar watches (file/command/http/process/port/session/webhook); wakes the owning Agent through official `followup`, resumes dormant Sessions; at-least-once; dashboards; optional outbound `notifyWebhookUrl` | Condition-driven wakeups across restarts; session chains; visible leak-free probes | Wakes DSH sessions only; long-running host required; probe semantics; not an agent-to-agent transport `[W]` |
| [`cofy-x/dsh-automation`](https://github.com/cofy-x/dsh-automation) + [`omdsh-dev/dsh-webhook`](https://github.com/omdsh-dev/dsh-webhook) | Durable Run/Attempt store (SQLite WAL, leases, fencing, idempotency, crash recovery); triggers from cron/webhook/CLI/plugins; executes canonical DSH Agents/Sessions; webhook adapter adds verified receipts, dedupe, replay, retry, HTTP callbacks | Durable background automation and external-event triggers with honest settlement | Separate worker/service; still executes DSH Sessions, not external runtimes; external deployment complexity; package names/versions to pin `[W]` |
| [`Martty`](https://dshhub.dev/plugins/martty) (TUI) | TUI ACP client with DSH-first defaults; can connect other ACP agents | Interactive orchestration surface over DSH/other ACP agents | Not a member runtime inside DSH; separate app `[W]` |

**What these solve collectively:** native-auth access to other agents, isolation of external tools/context, interactive ACP chat, one-off and (in third-party implementations) multi-turn delegation, approval bridging, DSH-as-ACP for editors/messaging, and durable event/time-driven wakeups. **What none solve:** an external agent as a continuable, messageable, cold-resumable member of a DSH subagent tree.

## 6. Feasibility for team-task

### 6.1 What a member is today

- A member is a role profile plus a **local continuable subagent Session** (`Member` in `src/types.ts`; `sessionId` is the durable child Session id).
- `spawnMember` requires `provider.prepareContinuable`, calls `ctx.subagents.startActivation` with `delivery: 'caller'`, applies route overrides through `agentOptions`, and enforces `maxDepth` only through `depthLimit`. `memberProvider` is host-wide config (`src/index.ts`), not per member.
- Delivery is `ctx.subagents.sendMessage` (`deliverToMember`); activity is `ctx.agents.get(sessionId)` (`memberActivity`); idle-edge settlement is `ctx.on('agent/status')` (`onStatus`); the reconciler and settlement helpers assume a local Session (`settleEvents`, `kickLocked`).
- Consequences for an external provider: it fails at `prepareContinuable`; it has no `agent/status` or `ctx.agents` entry; `sendMessage` rejects; caller-delivery external runs are not in `list_agents`; and the external agent has no access to the parent's DSH team tools, so it cannot call `teamwork_complete`, `teamwork_send`, or `teamwork_playbook`.
- Stopgap that needs **no** team-task change: `teamwork_dispatch` can assign a node to `lead` (`src/tools.ts`); the lead DSH Agent can then call the official external tools (`subagent_claude_code` / `subagent_codex`, or a manually mounted ACP tool). Those tools return the child's name immediately; the final answer arrives later as a completion notice that wakes the lead, which then calls `teamwork_complete`. The external work is not a member, but it is tracked as a lead-owned run and is reviewable.

### 6.2 What an external member would need

| DSH already provides | team-task would have to add |
|---|---|
| Named providers, `startActivation`, one-shot external execution, `SubagentResult` with `stopReason`, progress-free final output, capacity limits, cancellation/dispose, process isolation, env scrub, and completion events (`subagent/start|end`) | A member kind and per-member subagent provider; a dispatch path that creates a new external activation instead of `spawnMember`/`sendMessage`; persistence of activation/run identity separate from `sessionId` |
| Official ACP / Claude Code / Codex / DSH SDK providers over official SDKs/CLIs, native auth and tooling | Self-contained assignment prompts with role/playbook text inline (no DSH persona/toolFilter/preset, no `teamwork_playbook` call); per-node fresh context |
| Runtime-owned settlement primitives and a review gate already in team-task | Settlement from `activation.result` (output + stopReason), not `agent/status`; capture the final text; rework = new activation with feedback; disable auto-approve for unclaimed external runs |
| Durable team-task event log, fences, scheduler, reconciler | External-run crash semantics: no local Session, no resume; hold handles in memory; after restart mark in-flight runs ambiguous and require retry policy (side effects may already have happened); use fences to reject stale results |
| DSH approved-tool safety and workspace policy for local members | External permission/auth policy is static at provider instance level (ACP `allow|reject`; Codex/Claude modes; DSH SDK child profile); no DSH per-call approval bridge; role-specific model override only works for DSH SDK (`agentOptions`), not ACP/Codex/Claude |
| Session-backed messaging/catalog for local members | Team messaging is unavailable in both directions for external members; a member can only return final text; lead→member messages must become new activations (or be rejected); no playbook loading; optional future MCP bridge if tools must be exposed |
| Local Agent activity (`ctx.agents`) and child sessions for the board | Activity must come from a live activation map; external caller-delivery runs are absent from the subagent catalog; the board's member session link has no Session to open |

Also note the current provider gates: with default `memberMaxDepth = 1`, an external provider with `depthLimit: false` fails before start (`spawnMember` capability checks); route overrides (`member.provider` / `member.model`) fail for ACP/Codex/Claude (`agentOptions: false`). An external-member path must stop passing `maxDepth` and stop treating `member.provider`/`model` as route overrides.

### 6.3 Options

| Option | What it is | Effort / risk | Fit |
|---|---|---|---|
| **0 — Lead-side stopgap** | No team-task change. Install/enable the official external bundles or mount an ACP provider; dispatch a node to `lead`; lead calls the external tool and completes the node when the completion notice returns. Delegation is asynchronous (the tool returns a child name; the answer arrives in a later turn). | Effort: none. Risk: low, but external work is not a member; the lead must wake on the completion notice and finish the node. | Immediate, ad-hoc work only |
| **A — One-shot external members** (recommended near-term) | Add `kind: 'local' | 'external'` and a per-member subagent provider. For external members, each dispatch starts a fresh `startActivation` with the full assignment/persona text, captures `activation.result`, settles from it, stores output; no follow-up, no messaging, no auto-approve, no cold resume; rework re-dispatches. On startup, in-flight external runs are treated as ambiguous. | Effort: medium. Risk: medium — one-shot semantics, lost in-flight runs, duplicate side effects on retry, static permissions. | Self-contained, verifiable nodes (research, audits, isolated implementation in a worktree). Best first real feature. |
| **B — External agent as the LLM route of a native member** | Keep the durable DSH member/Session/inbox; set the member's route (`member.provider`/`model`) to a third-party ACP-as-LLM provider (Fleey or `dsh-acp-agents`). The member remains continuable and messageable. | Effort: low–medium in team-task (route config plus final-text capture); risk: high semantics — the external agent cannot call any DSH tool, so completion/messaging/playbook protocol is dead; output must be captured at the idle edge; depends on a third-party LLM adapter staying compatible with DSH history/tool requests; node auto-approve never applies. | A "durable shell around an external brain" only; not recommended for protocol-critical members |
| **C — Team-task-owned (or third-party) multi-turn external member manager** | A dedicated manager outside the local subagent seam: keep per-member external thread/session ids in the team-task log, run turns with resume, route lead/member messages and rework, bridge approvals, handle crash reattachment, optionally expose team tools via an MCP server. Reuse ACP SDK and/or the resume/thread logic of third-party plugins. | Effort: high. Risk: high — process lifecycle, auth, protocol drift, resume semantics, duplicate effects, upstream seam changes. A registered `SubagentProvider` alone does not solve it because external activations have no inbox/follow-up. Upstream also lists continuable ACP children as future work. | Only if durable multi-turn external workers are a core product requirement |
| **D — Invert the boundary** | Do not make external agents members. Let an external orchestrator drive DSH (ACP/SDK server, or third-party automation) and keep team-task inside DSH. | Effort: low to medium. Risk: medium (different product shape). | When "wake DSH from outside" is the actual need; not an answer to external members |

**Recommendation:** implement **Option A** as an optional external-member mode *after* preserving the local default; use **Option 0** until then. Do **not** choose B for core team-task because it silently breaks the tool-based protocol. Treat **C** as a separate, explicitly scoped project; it is the only path to durable multi-turn external workers, and it should reuse the ACP client and resume patterns already proven by third-party plugins rather than reinvent product protocols. Keep `memberProvider` local by default and validate provider capabilities loudly instead of falling back.

### 6.4 Suggested acceptance checklist for Option A

- A task can mix local and external members; each external node gets a fresh activation and its output appears on the node, with `settledBy: 'external-result'`.
- Rework of an external node creates a new activation carrying the feedback; stale results are fenced.
- After a host restart, a node that was running on an external member is not silently retried; it is surfaced as ambiguous needing lead action.
- `teamwork_send` to an external member is rejected with a clear message (or queued only as a future dispatch, never pretending to be delivered).
- External provider permissions are documented per provider; the plugin refuses unsafe modes or at least records them; no DSH approval is assumed.
- Activity, list, and board views remain correct with external runs (no fabricated Session links).
- Capacity respects `maxActiveSubagents`; a failed start returns a clear capability error rather than a generic spawn failure.

## 7. Gaps, limitations, and unverified items

**Verified gaps in DSH 0.2.2-rc.5:**
- No external continuation/resume, no follow-up inbox, no DSH tools in external runs, no outputSchema for external providers, no depth/preset enforcement, no remote workspace, no A2A yet.
- No generic DSH-shipped MCP server exposing DSH tools to external agents (only the MCP **client** side is installed). Third-party plugins explicitly note that letting external agents call DSH tools would need an MCP bridge `[W]`.
- Core webhook is fire-and-forget with no durable run/result state; Schedule's receipt is inbox acceptance, not completion.
- Official external providers have no human approval channel; permission policy is deployment-static.

**Inference / not verified:**
- Third-party plugins' claimed features (multi-turn `threadId`, resume, approval bridge, model discovery) were read from their READMEs/listing pages, not reproduced; compatibility with the installed 0.2.2-rc.5 was not tested.
- Exact third-party code behavior under crash/restart, concurrent tasks, and authentication failures is unverified.
- The installed docs' webhook subsystem page is absent locally (only index/config references); behavior comes from the public README and the package's npm availability.
- Team-task files were changing during this research; line references are a snapshot, and its current uncommitted tree should be re-read before implementation.

## 8. Sources

**Installed (0.2.2-rc.5):**
- `$DSH/docs/subsystems/subagent.md` (`:198` follow-ups rejected; `:253` external catalog; `:342` provider contract).
- `$DSH/node_modules/@deepseek-ai/dsh-subagent/README.md` (`:59` local vs external); `lib/types/types.d.ts` (`:122` capabilities, `:277` `SubagentRun`, `:295` provider contract); `lib/types/index.d.ts` (`:136` `startActivation`, `:199` `sendMessage`).
- `$DSH/docs/config-catalog.md:3754` ACP, `:3800` Claude Code, `:3836` Codex, `:3870` DSH SDK; `$DSH/node_modules/@deepseek-ai/dsh-official-bundles/src/bundles.ts:76-79` on-demand bundles.
- `$DSH/node_modules/@deepseek-ai/dsh-acp/README.md`; `$DSH/node_modules/@deepseek-ai/dsh-sdk-jsonrpc-server/README.md`.
- `$DSH/docs/subsystems/schedule.md`; `$DSH/docs/subsystems/jobs.md`; `$DSH/docs/architecture.md:157`.
- `$DSH/node_modules/@deepseek-ai/dsh-mcp-client/README.md`; `$DSH/node_modules/@deepseek-ai/dsh-subprocess/README.md`.
- `$DSH/docs/upgrade-guide/v0.2.1-alpha.1/subagent-activations/guide.md` (managed activation migration).
- npm metadata: these packages at `0.2.2-rc.5`: `@deepseek-ai/dsh-subagent-acp`, `-claude-code`, `-codex`, `-dsh-sdk`, `@deepseek-ai/dsh-webhook`.

**Local team-task snapshot:**
- `src/types.ts` (`Member`, `TeamTaskState`); `src/members.ts` (`spawnMember`, `deliverToMember`, `memberActivity`); `src/scheduler.ts` (`settleEvents`, `kickLocked`, `onStatus`); `src/index.ts`; `src/tools.ts`.

**Public docs / design notes:**
- `https://github.com/deepseek-ai/deepseek-harness` (packages `subagent/subagent-acp`, `subagent/subagent-claude-code`, `subagent/subagent-codex`, `subagent/subagent-dsh-sdk`, `experimental/webhook`; `docs/subsystems/webhook.md`).
- `https://www.dsh-remote.com/notes/archived/feature/2026-06-22-acp-subagent-backend`; `.../2026-08-04-claude-code-and-codex-subagent-backends` (design rationale and A2A future work).
- `https://agentclientprotocol.com` (ACP).

**Third-party (all `[W]`):**
- `https://github.com/Fleey/deepseek-harness-acp` · `https://www.dshplugin.store/plugin/Fleey/deepseek-harness-acp`
- `https://github.com/lilinfangrelax/dsh-acp-agents` · `https://dshplugin.online/plugins/lilinfangrelax--dsh-acp-agents`
- `https://github.com/xuanxuan666/dsh-plugin-external-agents` · `https://www.dshplugin.store/plugin/xuanxuan666/dsh-plugin-external-agents`
- `https://github.com/openma-ai/deepseek-harness-acp` · `https://dshhub.dev/plugins/deepseek-harness-acp`
- `https://github.com/BeAChanger/dsh-openclaw-acp`
- `https://github.com/NanmiCoder/dsh-agent-teams` · `https://dshhub.dev/plugins/dsh-agent-teams`
- `https://github.com/fuhefei/dsh-sentinel`
- `https://github.com/cofy-x/dsh-automation` · `https://github.com/omdsh-dev/dsh-webhook`
- `https://github.com/Jesse-njx/dsh-tmuxctl` · `https://github.com/dushaobindoudou/dsh-plugin/tree/main/packages/dsh-tmux`
