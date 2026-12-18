# team-task — long-horizon multi-agent tasks for DeepSeek Harness

[![npm version](https://img.shields.io/npm/v/@ready22race/dsh-team-task.svg)](https://www.npmjs.com/package/@ready22race/dsh-team-task)
[![MIT license](https://img.shields.io/npm/l/@ready22race/dsh-team-task.svg)](./LICENSE)
![DeepSeek Harness plugin](https://img.shields.io/badge/DeepSeek%20Harness-plugin-202724)

A [DeepSeek Harness (dsh)](https://github.com/deepseek-ai/deepseek-harness)
plugin: a **lead** session plans a reviewed DAG, durable **members** execute
its nodes, and a resident reconciler keeps the task moving — across model
failures, interrupted turns, and harness restarts.

Built for goals that take hours, not turns.

## Why

Team plugins optimized for short bursts fail on long tasks in predictable
ways. team-task's answers, in one table:

| Long-task failure | team-task answer |
|---|---|
| A member finishes but never calls the completion tool | **Runtime-owned settlement**: the run settles at its idle edge regardless; tools accelerate, never gate |
| The lead session goes offline mid-task | **Resident reconciler** re-kicks every task on a timer; work resumes the moment the lead returns |
| An early hallucination poisons downstream work | **Review gate**: only lead `approve` unlocks dependents; `rework` sends feedback back to the *same node*, attempts are first-class history |
| A reassigned worker writes a late result | **Fence tokens** on an append-only event log; stale fences are rejected at the log, not by etiquette |
| Crashed process, lost wake-ups, stranded messages | The event log is the only truth; delivery is the scheduler's job and is retried at every kick |
| Protocol prompt tax in every request | **Progressive playbooks**: ~8-line resident trigger; lead/member protocols load on demand via `teamwork_playbook` |

Full rationale, axioms, state machine, and the event-log-native board design:
[docs/design.md](docs/design.md).

## Quick start

Prerequisites: **Node `^24.22.3 || >=26.13.1`** and **DSH `>=0.3.0-rc.4`**. The package declares `engines.dsh` and `engines.node`, so the plugin manager refuses incompatible runtimes before activation.

**1. Install dsh** (skip if you have it):

```sh
npm i -g @deepseek-ai/dsh
```

**2. Add the plugin** — pick one:

```sh
# npm (recommended)
dsh plugin --profile web add @ready22race/dsh-team-task

# straight from GitHub (the repo ships its build output — no build step)
dsh plugin --profile web add github:Ready22Race/dsh-team-task

# from source (contributors; installs as a link to your checkout)
git clone https://github.com/Ready22Race/dsh-team-task.git
cd dsh-team-task && pnpm install && pnpm build
dsh plugin --profile web add .
```

**3. Verify the composition** (expect an `id: team-task` row):

```sh
dsh --profile web --dump-config
```

**4. Start dsh** (a restart is required after `plugin add` — the bundle
list is cached in-process):

```sh
dsh web
```

**5. First run** — open http://127.0.0.1:3080, set a model key
(Settings → Models) and pick a workspace, then send:

> /team-task 对比三款竞品，输出带引用的分析报告：先加载 lead playbook，
> 规划一张带依赖和预指派（assignee）的节点图，逐节点评审，最后合并交付。

You should see: a task card in the conversation, the board floater on the
right (segments / filters / node cards / inspector), and
`<workspace>/.team-task/tasks/<id>/log.jsonl` on disk. Pre-assigned nodes
auto-flow when their dependencies approve; everything else waits for your
explicit dispatch or review.

> **Tool prefix changed in 0.2.** DSH 0.2 now ships its own Agent Teams tools
> named `team_task_create`, `team_task_list`, `team_task_get`, and
> `team_task_update`. team-task keeps the `team-task` plugin name and the
> `/team-task` command, but its model-facing tools are now `teamwork_*` so
> both capabilities can be installed without a registration collision. Update
> any saved prompts or custom playbooks that named the old prefix.

## Tools

| Tool | Who | What |
|---|---|---|
| `teamwork_playbook` | anyone | Load the lead / member / recovery protocol on demand |
| `teamwork_create` | lead | Create the task (+ optional initial plan DAG) |
| `teamwork_add_member` | lead | Register a durable member **role profile** (provider/model/effort/playbook; omitted fields inherit the lead's route). The member joins the lead's Agent Preset; its role persona is delivered in the first assignment prompt |
| `teamwork_plan` | lead | Add / update / cancel plan nodes |
| `teamwork_dispatch` | lead | Dispatch a node (fence++), to a named member or to the lead itself |
| `teamwork_await` | lead | Block until review work exists or all nodes settle — instead of polling |
| `teamwork_complete` | assignee | Claim completion with the current fence + a self-contained output |
| `teamwork_review` | lead | `approve` (unlocks dependents) or `rework` (feedback required, carried into the next attempt) |
| `teamwork_send` | anyone | Durable message to lead or teammate; scheduler delivers |
| `teamwork_status` | anyone | Snapshot: nodes, runs, fences, member activity, attention list, your inbox |
| `teamwork_finish` | lead | Close and archive (full event history and every run retained) |

## Storage

```
<workspace>/.team-task/
└── tasks/                                  # the task list, chronologically sorted
    └── 20260816-2145-竞品分析示例任务/       # id = created-at stamp + name slug (CJK kept)
        ├── log.jsonl        # append-only event log — the ONLY truth
        ├── snapshot.json    # latest projection (team situation + nodes + seq); derived
        └── inbox/
            ├── lead.jsonl   # per-recipient mailbox mirror; derived, human-readable
            └── <member>.jsonl
```

`log.jsonl` is the single source of truth; every surface (tools, board
routes, offline verify) folds the same events, and any historical "team
situation at time T" is a replay of the log prefix. `snapshot.json` and
`inbox/` are write-through **derived views** for humans — safe to read,
never written by hand, and never read back by the code.

## Board UI

![Team task board preview](docs/board-preview.png)

The board is a real host UI extension: the conversation card registers into
`conversation.chat.node`, and the floater registers into `shell.overlay`
(no body portal, no hand-rolled DOM). Both surfaces render one shared polled
store, so they always agree and there is only one timer.

- Shows every task the host workspace registry can see; the newest active
  task is selected by default, and a task switcher appears when there are
  several. The **↗** button opens the lead session; the inspector can open a
  member session.
- Review callout above the list jumps to nodes awaiting review; filters are
  `All` / `Active` / `Issues`; Escape closes the inspector.
- The inspector keeps run history, rework feedback, and full output, and adds
  a copy-output action.
- Board, card, and plugin display metadata are localized (English +
  Simplified Chinese) through the host locale service, following the host
  language live.
- The host routes cache each task projection by the log file's stat
  signature, so polling many long tasks does not replay every log on every
  request.

## Using it alongside DSH Agent Teams

DSH 0.2+ includes a built-in Agent Teams: a separate short-lived coordination
surface (Team mode, `team_task_*` tools, per-Session selection). team-task
targets a different niche: a reviewed DAG, durable members, fence-guarded
event log, resident reconciliation, and crash recovery. Both can be
installed; the resident trigger explains when team-task is the better fit.
Avoid asking a single turn to run both protocols at once.

## Other agent runtimes

Can DSH wake an agent in another runtime (Claude Code, Codex, an ACP agent,
another DSH process)? Yes for one-shot delegation through the official
external subagent providers; none of them is a durable, continuable member
yet. The finding was re-checked against DSH 0.3.0-rc.4: the ACP, Claude Code,
Codex, and DSH SDK providers still execute once per activation and accept no
follow-up or resume. The full mechanism inventory, third-party plugin survey,
and team-task integration options (including the no-change stopgap) are in
[docs/research-other-runtimes.md](docs/research-other-runtimes.md).

## Configuration

```yaml
- id: team-task
  config:
    stateDir: .team-task
    memberProvider: spawn      # subagent runtime backend, not an LLM provider
    memberMaxDepth: 1          # absolute member depth cap; 0 forbids members
    maxMembers: 8
    reconcileIntervalMs: 30000
    promptSectionOrder: 118    # resident trigger position in the system prompt
```

## Upgrading

From 0.2 to 0.3:

- Requires DSH `>=0.3.0-rc.4` and Node `^24.22.3 || >=26.13.1` (DSH 0.3
  raised both floors).
- The browser half is rebuilt for React 19 and imports client contracts from
  the recommended `/client` entries; no plugin API change is needed in
  saved data.
- Local subagent providers now declare `continuable: true` instead of
  `prepareContinuable()`. The member provider check follows that contract.
- DSH 0.3 removed step-time `tools.register(..., { when })` conditions and
  `PresentationInjected`; this plugin uses neither. `tools.restrict()` and the
  managed activation APIs it relies on remain.
- `@deepseek-ai/dsh-session` is a library again; only the Store plugin
  provides `ctx.sessions`. Team-task never mounts the session row and its
  session type import is unchanged.

From 0.1 to 0.2:

- Model-facing tools are now `teamwork_*` (the old `team_task_*` prefix is
  owned by DSH's built-in Agent Teams). Saved prompts, skills, and custom
  playbooks must use the new names.
- Members are created through the managed subagent activation API. They join
  the lead's current Agent Preset, so a custom preset used by the lead also
  defines the tools available to its members; role personas are delivered in
  the first assignment prompt, and lead-only tools are hidden per member.
- The browser board no longer uses a body portal or `conversationEvents`; it
  registers host slots and follows the host locale. No data migration is
  needed: the event log format and `.team-task/` layout are unchanged.

## Development

```sh
pnpm install
pnpm typecheck
pnpm build
pnpm verify   # offline: fences, review gate, rework, settlement, replay determinism
```

### Releasing (maintainers)

The repo commits `lib/` so `github:` installs need no build step — always
publish from a clean `pnpm build` (the css-module hashes are repo-relative,
so the output is machine-independent).

```sh
npm login                      # account must own the @ready22race scope
npm publish --otp=<2FA code>   # prepublishOnly runs build + verify first
```

With 2FA enabled, `npm publish` alone returns 403 — pass `--otp`, or create
a granular access token with "bypass 2FA" scoped to this package and put it
in `~/.npmrc` for tokenized publishes. After publishing, tag the release:

```sh
gh release create vX.Y.Z --title "dsh-team-task X.Y.Z" --generate-notes
```

## Status & roadmap

- **0.1** — host plugin end-to-end: tools, event log, fences, scheduler +
  reconciler, runtime settlement, review/rework, playbooks, board data routes.
- **0.2** — DSH 0.2.2 support: managed subagent activations,
  per-agent member tool restrictions, native host slots, one shared board
  store, host-side projection cache, localized board/card, plugin display
  metadata, and the collision-free `teamwork_*` tool prefix. The board and
  card are now delivered as real host UI slots.
- **0.3 (this release)** — DSH 0.3.0-rc.4 support: React 19 client runtime,
  `/client` type imports, `continuable: true` provider check, DSH 0.3 tool and
  session composition changes verified, Node 24.22.3 engine floor. The board
  and event-log data format are unchanged.
- **Next** — kanban lanes / DAG overlay / replay slider (design.md §6);
  one-shot external-runtime members (research doc Option A); consumption-acked
  delivery and parentless member wake (tracked in design.md §7).

Known limits (0.3): member wake-ups still require the live lead Agent because
`ctx.subagents.sendMessage` takes the live tree root as sender — the
reconciler resumes work when the lead returns; `message_delivered` marks
inbox acceptance, not turn consumption; external runtimes (Claude Code, Codex,
ACP, DSH SDK) are one-shot delegations and cannot be durable members yet.

## 中文速览

team-task 是面向**长任务**的 dsh 多智能体插件：lead 规划一张**需评审的
DAG**，durable member 执行节点，常驻 reconciler 保证崩溃/重启后任务继续。

核心主张（详见 [docs/design.md](docs/design.md)）：

1. **事件日志是唯一真相** —— 状态是 `log.jsonl` 的纯投影，看板/工具/验证
   折叠同一份事件，重放即历史。
2. **进度归运行时，表达归模型** —— 成员不调完成工具也会在 idle 边被结算；
   工具只是加速，不是闸门。
3. **fence 即运行权** —— 每次派发递增 fence，旧 fence 的迟到写入在日志层
   被拒；停止 = 撤销 fence，不是发消息。
4. **投递归调度器** —— 消息先落日志（立即安全），调度器在 idle 边 / 定时
   sweep 时投递；没有"队长在线才能通信"。
5. **评审是默认闸门** —— 只有 lead `approve` 才解锁下游；`rework` 必须带
   反馈，原节点重派、attempt 历史完整保留；机械节点可声明 `auto_approve`
   走快速档。
6. **渐进式 playbook** —— 常驻 prompt 只有 ~8 行触发器，完整协议按角色
   （lead / member / recovery）用 `teamwork_playbook` 按需加载。

0.3 适配说明：客户端运行时升级到 React 19，类型从各 client 包的 `/client`
入口引入；本地 subagent provider 改用 `continuable: true` 判断；DSH 0.3 的
tool registry 根、session store/data 拆分、`when` 条件移除等变更均已核对，
本插件不依赖被移除的 API。数据格式与看板协议不变。

0.2 适配说明：DSH 0.2 自带 Agent Teams，其工具名为 `team_task_*`；本插件
改用 `teamwork_*` 前缀以避免注册冲突，插件名与 `/team-task` 命令保持不变。
成员通过 `ctx.subagents.startActivation` 创建并接入 lead 当前的 Agent
Preset，角色 persona 注入首次任务提示词，lead-only 工具在成员 Agent 上下文
中被 `tools.restrict()` 隐藏。看板与卡片改为宿主真实 slot（`shell.overlay`
与 `conversation.chat.node`），共享同一个轮询 store，界面中英文随宿主语言
切换。其他 runtime 的一次性委派能力与接入方案见
[docs/research-other-runtimes.md](docs/research-other-runtimes.md)。

## License

[MIT](LICENSE)
