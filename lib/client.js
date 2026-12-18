window.__ModuleLoader__.load({
	id: "@ready22race/dsh-team-task",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		//#region lib/client/card-definition.js
		/**
		* team-task conversation card definition: folds the durable first-party
		* `tool/call` + `tool/result` records of `teamwork_create` into one keyed
		* chat node, so the card survives restarts and renders in historical
		* sessions without any out-of-repo event type.
		* @module team-task/client/card-definition
		*/
		/** Parse the create-call fields the card owns (mirrors host sanitizeTaskId). */
		function parseCreateArgs(value) {
			try {
				const parsed = JSON.parse(value);
				if (typeof parsed !== "object" || parsed === null) return void 0;
				const record = parsed;
				if (typeof record.name !== "string" || record.name.trim() === "") return void 0;
				const name = record.name.trim();
				const cleaned = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
				return {
					taskId: cleaned === "" ? "task" : cleaned,
					name,
					goal: typeof record.goal === "string" ? record.goal : "",
					seededNodes: Array.isArray(record.nodes) ? record.nodes.length : 0
				};
			} catch {
				return;
			}
		}
		/** Durable first-party tool events folded into one keyed Chat node. */
		const teamTaskCardDefinition = {
			kind: "team-task",
			target: "chat",
			match: (event) => {
				if (event.type === "tool/call" && event.data.name === "teamwork_create") return parseCreateArgs(event.data.arguments) === void 0 ? null : {
					id: String(event.data.callId),
					role: "start"
				};
				if (event.type === "tool/result" && event.data.message.source.kind === "tool") return {
					id: String(event.data.message.source.callId),
					role: "update"
				};
				return null;
			},
			start: (_context, match) => {
				if (match.event.type !== "tool/call") throw new Error("team-task card start requires a teamwork_create tool/call");
				const parsed = parseCreateArgs(match.event.data.arguments);
				if (parsed === void 0) throw new Error("team-task card start requires valid create arguments");
				return {
					...parsed,
					accepted: false
				};
			},
			update: (context, match) => {
				if (match.event.type !== "tool/result") return context.state;
				if (match.event.data.error !== void 0 || match.event.data.message.isError === true) return context.state;
				const meta = match.event.data.meta;
				const taskId = typeof meta?.taskId === "string" && meta.taskId !== "" ? meta.taskId : context.state.taskId;
				return {
					...context.state,
					accepted: true,
					taskId
				};
			},
			buildViewNode: (context) => {
				if (context.start === void 0) return null;
				const state = context.state;
				if (!state.accepted) return null;
				return {
					key: context.key,
					kind: "team-task",
					id: context.id,
					target: "chat",
					anchorSeq: context.start.event.seq,
					location: context.start.location,
					visibility: "visible",
					data: {
						taskId: state.taskId,
						leadSessionId: "",
						taskName: state.name,
						goal: state.goal,
						seededNodes: state.seededNodes
					}
				};
			}
		};
		//#endregion
		//#region lib/client/locale.js
		/**
		* Team-task browser copy (English + Simplified Chinese). Registered into the
		* host locale service; the active locale is resolved per read, so the UI
		* follows the Settings language switch without a reload.
		* @module team-task/client/locale
		*/
		const NS = "team.task";
		/** English dictionary — the key set every other dictionary must cover. */
		const en = {
			panelLabel: "Team task board",
			openBoard: "Open board",
			minimize: "Minimize",
			close: "Close",
			openLead: "Open lead session",
			switchTask: "Switch task",
			filterAll: "All",
			filterActive: "Active",
			filterIssues: "Issues",
			live: "Live",
			waiting: "Waiting",
			finished: "Finished",
			elapsed: "{time} elapsed",
			needsReview: "{count} to review",
			mailQueued: "{from} → {to} · queued",
			emptyFilter: "Nothing here",
			stateQueued: "queued",
			stateBlocked: "blocked",
			stateDispatched: "dispatched",
			stateRunning: "running",
			stateReview: "review",
			stateUnclaimed: "unclaimed",
			stateDone: "done",
			stateCancelled: "cancelled",
			waitsFor: "waits {deps}",
			attemptN: "attempt {n}",
			membersCount: "{n} members",
			membersRunning: "{n} running",
			inheritedRoute: "inherited route",
			openMember: "Open {name}",
			copy: "Copy",
			copied: "Copied",
			reworkFeedback: "Rework feedback",
			runOpen: "open",
			runCompleted: "completed",
			runTurnEnded: "turn ended",
			runFailed: "failed",
			inspectMeta: "{status} · attempt {attempt} · fence {fence}",
			stageApproved: "{done} of {total} approved",
			noTask: "No team task yet",
			leadUnavailable: "This lead session is not available in the current workspace.",
			reviewKeys: "Needs review: {keys}",
			noOutput: "No output yet",
			noRuns: "No runs yet",
			workspaceFallback: "Workspace",
			nodesPlanned: "{n} nodes planned",
			reviewStatus: "Needs review"
		};
		/** Simplified Chinese dictionary, key-for-key with English. */
		const zh = {
			panelLabel: "团队任务看板",
			openBoard: "打开看板",
			minimize: "收起",
			close: "关闭",
			openLead: "打开负责人会话",
			switchTask: "切换任务",
			filterAll: "全部",
			filterActive: "进行中",
			filterIssues: "待处理",
			live: "进行中",
			waiting: "等待中",
			finished: "已结束",
			elapsed: "已耗时 {time}",
			needsReview: "{count} 个待评审",
			mailQueued: "{from} → {to} · 待投递",
			emptyFilter: "这里暂时没有内容",
			stateQueued: "排队中",
			stateBlocked: "被阻塞",
			stateDispatched: "已派发",
			stateRunning: "执行中",
			stateReview: "待评审",
			stateUnclaimed: "未声明完成",
			stateDone: "已完成",
			stateCancelled: "已取消",
			waitsFor: "等待 {deps}",
			attemptN: "第 {n} 次尝试",
			membersCount: "{n} 个成员",
			membersRunning: "{n} 个执行中",
			inheritedRoute: "继承路由",
			openMember: "打开 {name}",
			copy: "复制",
			copied: "已复制",
			reworkFeedback: "返工反馈",
			runOpen: "进行中",
			runCompleted: "已声明完成",
			runTurnEnded: "回合结束",
			runFailed: "失败",
			inspectMeta: "{status} · 第 {attempt} 次 · fence {fence}",
			stageApproved: "已通过 {done}/{total}",
			noTask: "还没有团队任务",
			leadUnavailable: "当前工作区中找不到这个负责人会话。",
			reviewKeys: "待评审：{keys}",
			noOutput: "暂无输出",
			noRuns: "暂无运行记录",
			workspaceFallback: "工作区",
			nodesPlanned: "已规划 {n} 个节点",
			reviewStatus: "待评审"
		};
		//#endregion
		//#region lib/client/board-model.js
		/** Overall progress: approved / non-cancelled. */
		function progressOf(state) {
			const active = state.nodes.filter((n) => n.status !== "cancelled");
			return {
				done: active.filter((n) => n.status === "approved").length,
				total: active.length
			};
		}
		/**
		* Resolve a card/pin reference to a live task. Conversation cards fold the
		* `teamwork_create` ARGUMENTS, which only yield the name slug — the real id
		* carries a host-minted `YYYYMMDD-HHmmss-` prefix (storage v2). Match the
		* exact id first, then the slug suffix, preferring the newest match.
		*/
		function resolveTask(tasks, reference) {
			const exact = tasks.find((t) => t.state.id === reference);
			if (exact !== void 0) return exact;
			const suffix = tasks.filter((t) => t.state.id.endsWith(`-${reference}`));
			return suffix.length === 0 ? void 0 : suffix[suffix.length - 1];
		}
		//#endregion
		//#region lib/client/TeamMark.js
		/**
		* The team-task mark: one lead node wired to three worker nodes — the plugin's
		* identity glyph, readable at 14px as "a team" and at 28px as "a plan DAG".
		* Shared by the conversation card and the board header so both surfaces carry
		* the same symbol.
		* @module team-task/client/mark
		*/
		/** Lead + 3 workers, connected. `currentColor` so callers own the color. */
		function TeamMark({ size = 16 }) {
			return (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.6",
				strokeLinecap: "round",
				"aria-hidden": "true",
				children: [
					(0, react_jsx_runtime.jsx)("path", {
						d: "M12 8.6v3.2M12 12.6 6.6 15.4M12 12.6l5.4 2.8",
						opacity: "0.55"
					}),
					(0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "6",
						r: "2.6",
						fill: "currentColor",
						stroke: "none"
					}),
					(0, react_jsx_runtime.jsx)("circle", {
						cx: "5",
						cy: "17.4",
						r: "2.2"
					}),
					(0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "14.6",
						r: "2.2"
					}),
					(0, react_jsx_runtime.jsx)("circle", {
						cx: "19",
						cy: "17.4",
						r: "2.2"
					})
				]
			});
		}
		//#endregion
		//#region \0dsh-css:/Users/river/Documents/self/dsh-team-task/src/client/Panel.module.css.mjs
		const css$1 = ".JKEyxW_host{z-index:60;pointer-events:none;width:min(400px,100vw - 24px);color:var(--dsw-alias-label-primary);--tt-primary:#7b73ff;--tt-primary-soft:#7b73ff21;--tt-primary-border:#7b73ff3d;--tt-primary-text:#a9a3ff;--tt-cyan:#65d8c2;--tt-cyan-soft:#65d8c21a;--tt-cyan-border:#65d8c233;--tt-amber:var(--dsw-alias-state-warn-primary,#ffb85c);--tt-surface:var(--dsw-alias-bg-layer-1);--tt-surface2:var(--dsw-alias-bg-layer-2);--tt-border:var(--dsw-alias-border-l1);--tt-muted:var(--dsw-alias-label-secondary);--tt-dim:var(--dsw-alias-label-caption);--tt-panel-base:var(--dsw-alias-bg-overlay);flex-direction:column;align-items:flex-end;font-family:inherit;font-size:12px;line-height:1.5;display:flex;position:fixed;top:56px;bottom:16px;right:16px}body[data-ds-dark-theme] .JKEyxW_host{--tt-panel-base:#121721;--tt-surface:#11151e;--tt-surface2:#171c27;--tt-border:#ffffff13}.JKEyxW_host>*{pointer-events:auto}.JKEyxW_pill{border:1px solid var(--tt-border);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);cursor:pointer;border-radius:999px;align-items:center;gap:8px;padding:6px 13px;font-size:12px;font-weight:600;display:inline-flex;box-shadow:0 8px 30px #00000040}.JKEyxW_pill:hover{border-color:var(--tt-primary-border)}.JKEyxW_pillCount{color:var(--tt-dim);font-variant-numeric:tabular-nums;font-weight:400}.JKEyxW_dotWarn{background:var(--tt-amber);border-radius:50%;flex:none;width:6px;height:6px}.JKEyxW_pulse{background:var(--tt-cyan);width:6px;height:6px;box-shadow:0 0 0 4px var(--tt-cyan-soft), 0 0 12px #65d8c259;border-radius:50%;flex:none;animation:1.8s ease-in-out infinite JKEyxW_pulse}@keyframes JKEyxW_pulse{0%,to{opacity:1}50%{opacity:.35}}@media (prefers-reduced-motion:reduce){.JKEyxW_pulse{animation:none}}.JKEyxW_panel{border:1px solid var(--tt-border);background:linear-gradient(180deg, color-mix(in srgb, var(--tt-panel-base) 96%, var(--tt-primary) 4%), var(--tt-panel-base));border-radius:20px;flex-direction:column;width:100%;max-height:100%;display:flex;position:relative;overflow:hidden;box-shadow:0 25px 80px #00000059}.JKEyxW_panel:before{content:\"\";pointer-events:none;background:radial-gradient(circle,#7b73ff24,#0000 68%);border-radius:50%;width:320px;height:320px;position:absolute;top:-130px;right:-120px}.JKEyxW_head{border-bottom:1px solid var(--tt-border);flex:none;padding:16px 16px 13px;position:relative}.JKEyxW_headRow{align-items:center;gap:10px;display:flex}.JKEyxW_runIcon{background:var(--tt-primary-soft);border:1px solid var(--tt-primary-border);width:29px;height:29px;color:var(--tt-primary-text);border-radius:10px;flex:none;place-items:center;font-size:13px;display:grid}.JKEyxW_runName{letter-spacing:-.015em;white-space:nowrap;text-overflow:ellipsis;font-size:13px;font-weight:700;overflow:hidden}.JKEyxW_runId{color:var(--tt-dim);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;text-overflow:ellipsis;font:9px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;overflow:hidden}.JKEyxW_headTitles{flex:1;min-width:0}.JKEyxW_headActions{flex:none;gap:4px;display:flex}.JKEyxW_tiny{width:27px;height:27px;color:var(--tt-dim);cursor:pointer;background:0 0;border:0;border-radius:8px;padding:0;font-size:13px;line-height:1}.JKEyxW_tiny:hover{background:var(--tt-surface2);color:var(--dsw-alias-label-primary)}.JKEyxW_statusRow{align-items:center;gap:9px;margin-top:14px;display:flex}.JKEyxW_live{background:var(--tt-cyan-soft);border:1px solid var(--tt-cyan-border);color:var(--tt-cyan);border-radius:99px;align-items:center;gap:6px;padding:4px 9px;font-size:10px;font-weight:700;display:inline-flex}.JKEyxW_idle{background:var(--tt-surface2);border:1px solid var(--tt-border);color:var(--tt-dim);border-radius:99px;align-items:center;gap:6px;padding:4px 9px;font-size:10px;font-weight:700;display:inline-flex}.JKEyxW_reviewPill{color:var(--tt-amber);background:#ffb85c1a;border:1px solid #ffb85c40;border-radius:99px;align-items:center;gap:6px;padding:4px 9px;font-size:10px;font-weight:700;display:inline-flex}.JKEyxW_elapsed{color:var(--tt-dim);font:10px/1 ui-monospace,monospace}.JKEyxW_fraction{color:var(--tt-dim);margin-left:auto;font-size:11px}.JKEyxW_fraction b{color:var(--dsw-alias-label-primary);letter-spacing:-.04em;font-size:17px;font-weight:750}.JKEyxW_segments{flex-wrap:wrap;gap:4px;margin-top:12px;display:flex}.JKEyxW_segment{background:var(--tt-surface2);border-radius:99px;flex:1 0 6px;min-width:6px;height:4px;transition:background .4s}.JKEyxW_segmentDone{background:var(--tt-cyan);box-shadow:0 0 10px #65d8c22e}.JKEyxW_segmentRunning{background:var(--tt-primary);animation:1.8s ease-in-out infinite JKEyxW_pulse;box-shadow:0 0 10px #7b73ff38}.JKEyxW_segmentReview{background:var(--tt-amber)}.JKEyxW_segmentCancelled{opacity:.35}.JKEyxW_tools{border-bottom:1px solid var(--tt-border);flex:none;align-items:center;gap:5px;padding:9px 14px;display:flex}.JKEyxW_filter{color:var(--tt-dim);cursor:pointer;background:0 0;border:none;border-radius:8px;padding:5px 9px;font-size:10.5px;font-weight:600}.JKEyxW_filter:hover{color:var(--dsw-alias-label-primary)}.JKEyxW_filterOn{background:var(--tt-surface2);color:var(--dsw-alias-label-primary)}.JKEyxW_count{opacity:.55;margin-left:3px;font-weight:400}.JKEyxW_toolSpacer{flex:1}.JKEyxW_autoTag{color:var(--tt-dim);letter-spacing:.1em;font:700 8px/1 ui-monospace,monospace}.JKEyxW_list{scrollbar-width:thin;flex:1;padding:11px 11px 14px;overflow-y:auto}.JKEyxW_task{cursor:pointer;text-align:left;width:100%;color:inherit;font:inherit;background:0 0;border:1px solid #0000;border-radius:13px;margin-bottom:6px;padding:10px 11px 10px 44px;transition:background .2s,border-color .2s;display:block;position:relative}.JKEyxW_task:hover{background:var(--tt-surface2);border-color:var(--tt-border)}.JKEyxW_taskSelected{border-color:var(--tt-primary-border);box-shadow:inset 2px 0 var(--tt-primary);background:linear-gradient(135deg,#7b73ff1c,#65d8c209)}.JKEyxW_node{border-radius:7px;place-items:center;width:20px;height:20px;font-size:10px;font-weight:600;display:grid;position:absolute;top:12px;left:13px}.JKEyxW_nodeDone{background:var(--tt-cyan-soft);color:var(--tt-cyan);border:1px solid var(--tt-cyan-border)}.JKEyxW_nodeRunning{background:var(--tt-primary-soft);color:var(--tt-primary-text);border:1px solid var(--tt-primary-border)}.JKEyxW_nodeReview{color:var(--tt-amber);background:#ffb85c1f;border:1px solid #ffb85c40}.JKEyxW_nodeQueued{background:var(--tt-surface2);color:var(--tt-dim);border:1px solid var(--tt-border)}.JKEyxW_nodeCancelled{color:var(--tt-dim);border:1px dashed var(--tt-border);background:0 0}.JKEyxW_line{background:var(--tt-border);width:1px;position:absolute;top:34px;bottom:-12px;left:23px}.JKEyxW_taskTitle{align-items:center;gap:7px;min-width:0;font-size:12px;font-weight:650;display:flex}.JKEyxW_taskKey{white-space:nowrap;text-overflow:ellipsis;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;overflow:hidden}.JKEyxW_state{text-transform:uppercase;letter-spacing:.08em;color:var(--tt-dim);flex:none;font:700 8px/1 ui-monospace,monospace}.JKEyxW_stateRun{color:var(--tt-primary-text)}.JKEyxW_stateOk{color:var(--tt-cyan)}.JKEyxW_stateWarn{color:var(--tt-amber)}.JKEyxW_taskDesc{color:var(--tt-muted);white-space:nowrap;text-overflow:ellipsis;margin-top:3px;font-size:10.5px;overflow:hidden}.JKEyxW_taskMeta{color:var(--tt-dim);align-items:center;gap:7px;margin-top:7px;font-size:9.5px;display:flex}.JKEyxW_avatar{background:var(--tt-primary-soft);width:16px;height:16px;color:var(--tt-primary-text);border-radius:5px;flex:none;place-items:center;font-size:8px;font-weight:800;display:grid}.JKEyxW_retry{color:var(--tt-amber);margin-left:auto;font-weight:700}.JKEyxW_duration{margin-left:auto;font-family:ui-monospace,monospace}.JKEyxW_waits{margin-left:auto}.JKEyxW_inspector{border:1px solid var(--tt-primary-border);background:var(--tt-surface);border-radius:14px;flex-direction:column;flex:none;max-height:min(46vh,420px);margin:0 11px 11px;display:flex;overflow:hidden}.JKEyxW_inspectHead{border-bottom:1px solid var(--tt-border);flex:none;align-items:center;gap:8px;padding:10px 12px;display:flex}.JKEyxW_inspectHead b{font-family:ui-monospace,monospace;font-size:11px}.JKEyxW_inspectSub{color:var(--tt-dim);text-transform:uppercase;letter-spacing:.07em;font:8px/1.4 ui-monospace,monospace}.JKEyxW_inspectClose{color:var(--tt-dim);cursor:pointer;background:0 0;border:none;border-radius:6px;margin-left:auto;padding:2px 6px;font-size:12px}.JKEyxW_inspectClose:hover{background:var(--tt-surface2);color:var(--dsw-alias-label-primary)}.JKEyxW_inspectBody{scrollbar-width:thin;flex-direction:column;gap:7px;padding:9px 12px 11px;display:flex;overflow-y:auto}.JKEyxW_runLine{color:var(--tt-muted);align-items:baseline;gap:8px;font:10px/1.5 ui-monospace,monospace;display:flex}.JKEyxW_ok{color:var(--tt-cyan)}.JKEyxW_warn{color:var(--tt-amber)}.JKEyxW_outputBlock{color:var(--tt-muted);background:var(--tt-surface2);white-space:pre-wrap;word-break:break-word;scrollbar-width:thin;border-radius:9px;max-height:280px;padding:8px 10px;font-size:10.5px;overflow-y:auto}.JKEyxW_feedbackBlock{color:var(--tt-amber);white-space:pre-wrap;word-break:break-word;scrollbar-width:thin;background:#ffb85c14;border-radius:9px;max-height:140px;padding:8px 10px;font-size:10.5px;overflow-y:auto}.JKEyxW_attention{flex-direction:column;flex:none;gap:4px;padding:10px 14px 0;display:flex}.JKEyxW_attentionReview{font:inherit;text-align:left;cursor:pointer;color:var(--tt-amber);background:#ffb85c1a;border:1px solid #ffb85c33;border-radius:9px;align-items:baseline;gap:7px;padding:6px 10px;font-size:11px;display:flex}.JKEyxW_attentionReview:hover{background:#ffb85c29}.JKEyxW_attentionMail{color:var(--tt-dim);border-radius:9px;align-items:baseline;gap:7px;padding:2px 10px;font-size:10.5px;display:flex}.JKEyxW_foot{border-top:1px solid var(--tt-border);height:38px;color:var(--tt-dim);flex:none;align-items:center;gap:7px;padding:0 14px;font-size:9.5px;display:flex}.JKEyxW_footModel{text-overflow:ellipsis;white-space:nowrap;max-width:50%;margin-left:auto;font-family:ui-monospace,monospace;overflow:hidden}.JKEyxW_taskSwitch{border:1px solid var(--tt-border);background:var(--tt-surface2);max-width:150px;height:24px;color:var(--tt-muted);font:inherit;cursor:pointer;border-radius:7px;padding:0 6px;font-size:10.5px}.JKEyxW_taskSwitch:focus-visible,.JKEyxW_filter:focus-visible,.JKEyxW_tiny:focus-visible,.JKEyxW_pill:focus-visible,.JKEyxW_copyButton:focus-visible,.JKEyxW_sessionLink:focus-visible,.JKEyxW_inspectClose:focus-visible{outline:2px solid var(--tt-primary);outline-offset:1px}.JKEyxW_empty{text-align:center;color:var(--tt-dim);padding:22px 12px;font-size:11px}.JKEyxW_muted{color:var(--tt-dim);font-size:10.5px}.JKEyxW_blockLabel{color:var(--tt-dim);letter-spacing:.08em;text-transform:uppercase;justify-content:space-between;align-items:center;margin-bottom:4px;font:700 8px/1.4 ui-monospace,monospace;display:flex}.JKEyxW_copyButton{border:1px solid var(--tt-border);color:var(--tt-muted);font:inherit;letter-spacing:0;text-transform:none;cursor:pointer;background:0 0;border-radius:6px;padding:2px 7px;font-size:10px}.JKEyxW_copyButton:hover{background:var(--tt-surface2);color:var(--dsw-alias-label-primary)}.JKEyxW_sessionLink{color:var(--tt-primary-text);font:inherit;cursor:pointer;text-underline-offset:2px;background:0 0;border:0;align-self:flex-start;padding:0;font-size:10.5px;text-decoration:underline}.JKEyxW_sessionLink:hover{color:var(--dsw-alias-label-primary)}@media (width<=640px){.JKEyxW_host{width:auto;inset:52px 8px 8px}.JKEyxW_panel{border-radius:16px}.JKEyxW_pill{text-overflow:ellipsis;white-space:nowrap;max-width:calc(100vw - 16px);overflow:hidden}}";
		const tagId$1 = "@ready22race/dsh-team-task/Panel.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$1) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@ready22race/dsh-team-task";
			tag.dataset.pluginCss = tagId$1;
			tag.textContent = css$1;
			document.head.appendChild(tag);
		}
		var Panel_module_css_default = {
			"attention": "JKEyxW_attention",
			"attentionMail": "JKEyxW_attentionMail",
			"attentionReview": "JKEyxW_attentionReview",
			"autoTag": "JKEyxW_autoTag",
			"avatar": "JKEyxW_avatar",
			"blockLabel": "JKEyxW_blockLabel",
			"copyButton": "JKEyxW_copyButton",
			"count": "JKEyxW_count",
			"dotWarn": "JKEyxW_dotWarn",
			"duration": "JKEyxW_duration",
			"elapsed": "JKEyxW_elapsed",
			"empty": "JKEyxW_empty",
			"feedbackBlock": "JKEyxW_feedbackBlock",
			"filter": "JKEyxW_filter",
			"filterOn": "JKEyxW_filterOn",
			"foot": "JKEyxW_foot",
			"footModel": "JKEyxW_footModel",
			"fraction": "JKEyxW_fraction",
			"head": "JKEyxW_head",
			"headActions": "JKEyxW_headActions",
			"headRow": "JKEyxW_headRow",
			"headTitles": "JKEyxW_headTitles",
			"host": "JKEyxW_host",
			"idle": "JKEyxW_idle",
			"inspectBody": "JKEyxW_inspectBody",
			"inspectClose": "JKEyxW_inspectClose",
			"inspectHead": "JKEyxW_inspectHead",
			"inspectSub": "JKEyxW_inspectSub",
			"inspector": "JKEyxW_inspector",
			"line": "JKEyxW_line",
			"list": "JKEyxW_list",
			"live": "JKEyxW_live",
			"muted": "JKEyxW_muted",
			"node": "JKEyxW_node",
			"nodeCancelled": "JKEyxW_nodeCancelled",
			"nodeDone": "JKEyxW_nodeDone",
			"nodeQueued": "JKEyxW_nodeQueued",
			"nodeReview": "JKEyxW_nodeReview",
			"nodeRunning": "JKEyxW_nodeRunning",
			"ok": "JKEyxW_ok",
			"outputBlock": "JKEyxW_outputBlock",
			"panel": "JKEyxW_panel",
			"pill": "JKEyxW_pill",
			"pillCount": "JKEyxW_pillCount",
			"pulse": "JKEyxW_pulse",
			"retry": "JKEyxW_retry",
			"reviewPill": "JKEyxW_reviewPill",
			"runIcon": "JKEyxW_runIcon",
			"runId": "JKEyxW_runId",
			"runLine": "JKEyxW_runLine",
			"runName": "JKEyxW_runName",
			"segment": "JKEyxW_segment",
			"segmentCancelled": "JKEyxW_segmentCancelled",
			"segmentDone": "JKEyxW_segmentDone",
			"segmentReview": "JKEyxW_segmentReview",
			"segmentRunning": "JKEyxW_segmentRunning",
			"segments": "JKEyxW_segments",
			"sessionLink": "JKEyxW_sessionLink",
			"state": "JKEyxW_state",
			"stateOk": "JKEyxW_stateOk",
			"stateRun": "JKEyxW_stateRun",
			"stateWarn": "JKEyxW_stateWarn",
			"statusRow": "JKEyxW_statusRow",
			"task": "JKEyxW_task",
			"taskDesc": "JKEyxW_taskDesc",
			"taskKey": "JKEyxW_taskKey",
			"taskMeta": "JKEyxW_taskMeta",
			"taskSelected": "JKEyxW_taskSelected",
			"taskSwitch": "JKEyxW_taskSwitch",
			"taskTitle": "JKEyxW_taskTitle",
			"tiny": "JKEyxW_tiny",
			"toolSpacer": "JKEyxW_toolSpacer",
			"tools": "JKEyxW_tools",
			"waits": "JKEyxW_waits",
			"warn": "JKEyxW_warn"
		};
		//#endregion
		//#region lib/client/Panel.js
		/**
		* The team-task board — a right-rail card rendered inside the host's
		* `shell.overlay` slot. It shows every team task the host's workspace
		* registry can see, defaults to the newest active one, and lets the user
		* switch tasks, filter nodes, inspect runs, copy a node's output, and jump to
		* the lead or a member session.
		*
		* Surfaces/text ride the host --dsw-alias-* tokens; the violet/cyan/amber
		* accents are the panel's own identity. Visible copy goes through the host
		* locale service (ctx.locale). The panel owns no data: it renders the shared
		* polled store so the conversation card and the board always agree.
		* @module team-task/client/panel
		*/
		/** Window event the conversation card fires to (re)open the board. */
		const OPEN_BOARD_EVENT = "team-task:open-board";
		function initialOf(name) {
			const first = [...name.trim()][0];
			return first === void 0 ? "?" : first.toUpperCase();
		}
		function formatElapsed(ms) {
			const total = Math.max(0, Math.floor(ms / 1e3));
			const h = Math.floor(total / 3600);
			const m = Math.floor(total % 3600 / 60);
			const s = total % 60;
			const p = (n) => String(n).padStart(2, "0");
			return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
		}
		function segmentClass(node) {
			const base = Panel_module_css_default.segment ?? "";
			switch (node.status) {
				case "approved": return `${base} ${Panel_module_css_default.segmentDone}`;
				case "running":
				case "dispatched": return `${base} ${Panel_module_css_default.segmentRunning}`;
				case "awaiting_review": return `${base} ${Panel_module_css_default.segmentReview}`;
				case "cancelled": return `${base} ${Panel_module_css_default.segmentCancelled}`;
				default: return base;
			}
		}
		function nodeIcon(node, index) {
			switch (node.status) {
				case "approved": return {
					className: `${Panel_module_css_default.node} ${Panel_module_css_default.nodeDone}`,
					glyph: "✓"
				};
				case "running":
				case "dispatched": return {
					className: `${Panel_module_css_default.node} ${Panel_module_css_default.nodeRunning}`,
					glyph: "⌁"
				};
				case "awaiting_review": return {
					className: `${Panel_module_css_default.node} ${Panel_module_css_default.nodeReview}`,
					glyph: "!"
				};
				case "cancelled": return {
					className: `${Panel_module_css_default.node} ${Panel_module_css_default.nodeCancelled}`,
					glyph: "×"
				};
				default: return {
					className: `${Panel_module_css_default.node} ${Panel_module_css_default.nodeQueued}`,
					glyph: String(index + 1)
				};
			}
		}
		/** Localized label key for one node's current status. */
		function nodeStatusKey(node) {
			const outcome = node.runs.at(-1)?.outcome;
			switch (node.status) {
				case "approved": return "stateDone";
				case "running": return "stateRunning";
				case "dispatched": return "stateDispatched";
				case "awaiting_review": return outcome === "completed" ? "stateReview" : "stateUnclaimed";
				case "cancelled": return "stateCancelled";
				default: return node.dependsOn.length > 0 ? "stateBlocked" : "stateQueued";
			}
		}
		function stateLabel(node, tt) {
			const key = nodeStatusKey(node);
			const tone = key === "stateDone" ? Panel_module_css_default.stateOk : key === "stateRunning" || key === "stateDispatched" ? Panel_module_css_default.stateRun : key === "stateReview" || key === "stateUnclaimed" ? Panel_module_css_default.stateWarn : "";
			return {
				text: tt(key),
				className: `${Panel_module_css_default.state}${tone === "" ? "" : ` ${tone}`}`
			};
		}
		function runDuration(node, now) {
			const run = node.runs.at(-1);
			if (run === void 0) return void 0;
			const end = run.settledAt ?? (node.status === "running" ? now : void 0);
			if (end === void 0) return void 0;
			return formatElapsed(end - run.startedAt);
		}
		function isIssue(node) {
			return node.status === "awaiting_review" || node.attempts > 1;
		}
		function isActive(node) {
			return node.status === "running" || node.status === "dispatched";
		}
		function outcomeLabel(outcome, tt) {
			switch (outcome) {
				case "completed": return tt("runCompleted");
				case "turn_ended": return tt("runTurnEnded");
				case "failed": return tt("runFailed");
				default: return outcome ?? tt("runOpen");
			}
		}
		function orderedTasks(tasks) {
			return [...tasks].sort((a, b) => {
				const aActive = a.state.finishedAt === void 0;
				if (aActive !== (b.state.finishedAt === void 0)) return aActive ? -1 : 1;
				return b.state.createdAt - a.state.createdAt;
			});
		}
		function TaskRow({ node, index, now, isLast, selected, tt, onSelect }) {
			const icon = nodeIcon(node, index);
			const state = stateLabel(node, tt);
			const duration = runDuration(node, now);
			const blocked = node.status === "pending" && node.dependsOn.length > 0;
			return (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: `${Panel_module_css_default.task} ${selected ? Panel_module_css_default.taskSelected : ""}`,
				onClick: onSelect,
				"aria-expanded": selected,
				title: node.goal ?? node.title,
				children: [
					(0, react_jsx_runtime.jsx)("i", {
						className: icon.className,
						"aria-hidden": "true",
						children: icon.glyph
					}),
					!isLast && (0, react_jsx_runtime.jsx)("i", {
						className: Panel_module_css_default.line,
						"aria-hidden": "true"
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: Panel_module_css_default.taskTitle,
						children: [(0, react_jsx_runtime.jsx)("span", {
							className: Panel_module_css_default.taskKey,
							children: node.key
						}), (0, react_jsx_runtime.jsx)("span", {
							className: state.className,
							children: state.text
						})]
					}),
					(0, react_jsx_runtime.jsx)("div", {
						className: Panel_module_css_default.taskDesc,
						children: node.title
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: Panel_module_css_default.taskMeta,
						children: [node.assignee !== void 0 && (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)("i", {
							className: Panel_module_css_default.avatar,
							"aria-hidden": "true",
							children: initialOf(node.assignee)
						}), node.assignee] }), node.attempts > 1 ? (0, react_jsx_runtime.jsx)("span", {
							className: Panel_module_css_default.retry,
							children: tt("attemptN", { n: node.attempts })
						}) : blocked ? (0, react_jsx_runtime.jsx)("span", {
							className: Panel_module_css_default.waits,
							children: tt("waitsFor", { deps: node.dependsOn.join(", ") })
						}) : duration !== void 0 && (0, react_jsx_runtime.jsx)("span", {
							className: Panel_module_css_default.duration,
							children: duration
						})]
					})
				]
			});
		}
		function Inspector({ node, members, tt, onClose, openSession }) {
			const [copied, setCopied] = (0, react.useState)(false);
			node.runs.at(-1);
			const member = members.find((m) => m.name === node.assignee);
			(0, react.useEffect)(() => {
				if (!copied) return;
				const timer = setTimeout(() => setCopied(false), 1600);
				return () => clearTimeout(timer);
			}, [copied]);
			const copyOutput = async () => {
				try {
					await navigator.clipboard.writeText(node.output ?? "");
					setCopied(true);
				} catch {}
			};
			return (0, react_jsx_runtime.jsxs)("aside", {
				className: Panel_module_css_default.inspector,
				"aria-label": node.key,
				children: [(0, react_jsx_runtime.jsxs)("div", {
					className: Panel_module_css_default.inspectHead,
					children: [(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("b", { children: node.key }), (0, react_jsx_runtime.jsx)("div", {
						className: Panel_module_css_default.inspectSub,
						children: tt("inspectMeta", {
							status: tt(nodeStatusKey(node)),
							attempt: Math.max(node.attempts, 1),
							fence: node.fence
						})
					})] }), (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: Panel_module_css_default.inspectClose,
						onClick: onClose,
						"aria-label": tt("close"),
						children: "×"
					})]
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: Panel_module_css_default.inspectBody,
					children: [
						node.runs.length === 0 && (0, react_jsx_runtime.jsx)("div", {
							className: Panel_module_css_default.muted,
							children: tt("noRuns")
						}),
						node.runs.map((r) => (0, react_jsx_runtime.jsxs)("div", {
							className: Panel_module_css_default.runLine,
							children: [
								(0, react_jsx_runtime.jsxs)("span", { children: ["#", r.fence] }),
								(0, react_jsx_runtime.jsx)("span", { children: r.memberName }),
								(0, react_jsx_runtime.jsx)("span", {
									className: r.outcome === "completed" ? Panel_module_css_default.ok : r.outcome === void 0 ? "" : Panel_module_css_default.warn,
									children: outcomeLabel(r.outcome, tt)
								}),
								r.settledBy !== void 0 && (0, react_jsx_runtime.jsxs)("span", { children: ["via ", r.settledBy] }),
								r.settledAt !== void 0 && (0, react_jsx_runtime.jsx)("span", { children: formatElapsed(r.settledAt - r.startedAt) })
							]
						}, `${r.fence}:${r.startedAt}`)),
						node.feedback !== void 0 && (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("div", {
							className: Panel_module_css_default.blockLabel,
							children: tt("reworkFeedback")
						}), (0, react_jsx_runtime.jsx)("div", {
							className: Panel_module_css_default.feedbackBlock,
							children: node.feedback
						})] }),
						node.output !== void 0 ? (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsxs)("div", {
							className: Panel_module_css_default.blockLabel,
							children: [(0, react_jsx_runtime.jsx)("span", { children: "output" }), (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: Panel_module_css_default.copyButton,
								onClick: () => {
									copyOutput();
								},
								children: copied ? tt("copied") : tt("copy")
							})]
						}), (0, react_jsx_runtime.jsx)("div", {
							className: Panel_module_css_default.outputBlock,
							children: node.output
						})] }) : (0, react_jsx_runtime.jsx)("div", {
							className: Panel_module_css_default.muted,
							children: tt("noOutput")
						}),
						member !== void 0 && member.sessionId !== "" && (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: Panel_module_css_default.sessionLink,
							onClick: () => openSession(member.sessionId),
							children: [tt("openMember", { name: member.name }), " →"]
						})
					]
				})]
			});
		}
		/** The floater. Board ↔ pill ↔ hidden; task switcher; session-follow. */
		function Panel({ store, openSession, t }) {
			const tt = t;
			const tasks = (0, react.useSyncExternalStore)(store.subscribe, store.getSnapshot);
			const [mode, setMode] = (0, react.useState)("pill");
			const [autoOpenedFor, setAutoOpenedFor] = (0, react.useState)("");
			/** Task the user explicitly asked for (card button / switcher); wins over
			* the newest-active default until they pick something else. */
			const [pinnedTaskId, setPinnedTaskId] = (0, react.useState)();
			const [filter, setFilter] = (0, react.useState)("all");
			const [selectedKey, setSelectedKey] = (0, react.useState)();
			const [now, setNow] = (0, react.useState)(() => Date.now());
			(0, react.useEffect)(() => {
				const timer = setInterval(() => setNow(Date.now()), 1e3);
				return () => clearInterval(timer);
			}, []);
			(0, react.useEffect)(() => {
				const onOpen = (event) => {
					const requested = event.detail?.taskId;
					if (requested !== void 0) setPinnedTaskId(requested);
					setMode("board");
				};
				window.addEventListener(OPEN_BOARD_EVENT, onOpen);
				return () => window.removeEventListener(OPEN_BOARD_EVENT, onOpen);
			}, []);
			(0, react.useEffect)(() => {
				if (selectedKey === void 0) return;
				const onKey = (event) => {
					if (event.key === "Escape") setSelectedKey(void 0);
				};
				window.addEventListener("keydown", onKey);
				return () => window.removeEventListener("keydown", onKey);
			}, [selectedKey]);
			const ordered = (0, react.useMemo)(() => orderedTasks(tasks), [tasks]);
			const task = (pinnedTaskId === void 0 ? void 0 : resolveTask(ordered, pinnedTaskId)) ?? ordered.find((t) => t.state.finishedAt === void 0) ?? ordered[0];
			const taskId = task?.state.id;
			(0, react.useEffect)(() => {
				setSelectedKey(void 0);
				setFilter("all");
			}, [taskId]);
			(0, react.useEffect)(() => {
				if (task === void 0 || task.state.finishedAt !== void 0) return;
				if (task.state.id === autoOpenedFor) return;
				setAutoOpenedFor(task.state.id);
				if (pinnedTaskId === void 0) setMode("board");
			}, [
				task,
				autoOpenedFor,
				pinnedTaskId
			]);
			if (task === void 0 || mode === "hidden") return null;
			/** Switch filter; drop a selection the new filter no longer shows,
			* so the inspector never displays a node absent from the list. */
			const applyFilter = (next) => {
				setFilter(next);
				if (selectedKey !== void 0) {
					const node = task.state.nodes.find((n) => n.key === selectedKey);
					if (!(node !== void 0 && (next === "all" || (next === "active" ? isActive(node) : isIssue(node))))) setSelectedKey(void 0);
				}
			};
			const progress = progressOf(task.state);
			const anyRunning = Object.values(task.activity).includes("running");
			const members = task.state.members.filter((m) => m.retired !== true);
			const nodes = task.state.nodes;
			const activeCount = nodes.filter(isActive).length;
			const issueCount = nodes.filter(isIssue).length;
			const reviewNodes = nodes.filter((n) => n.status === "awaiting_review");
			const queuedMail = task.state.messages.filter((m) => m.deliveredAt === void 0);
			if (mode === "pill") return (0, react_jsx_runtime.jsx)("div", {
				className: Panel_module_css_default.host,
				children: (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: Panel_module_css_default.pill,
					"data-window-drag-exclude": true,
					onClick: () => setMode("board"),
					"aria-label": `${tt("panelLabel")} — ${task.state.name}`,
					children: [
						anyRunning ? (0, react_jsx_runtime.jsx)("span", { className: Panel_module_css_default.pulse }) : reviewNodes.length > 0 && task.state.finishedAt === void 0 ? (0, react_jsx_runtime.jsx)("span", { className: Panel_module_css_default.dotWarn }) : null,
						task.state.name,
						(0, react_jsx_runtime.jsxs)("span", {
							className: Panel_module_css_default.pillCount,
							children: [
								progress.done,
								"/",
								progress.total
							]
						})
					]
				})
			});
			const visible = nodes.filter((n) => filter === "all" ? true : filter === "active" ? isActive(n) : isIssue(n));
			const selected = selectedKey === void 0 ? void 0 : nodes.find((n) => n.key === selectedKey);
			const elapsedMs = (task.state.finishedAt ?? now) - task.state.createdAt;
			const runningCount = Object.values(task.activity).filter((a) => a === "running").length;
			const switchTask = (id) => {
				setPinnedTaskId(id);
				setSelectedKey(void 0);
				setFilter("all");
			};
			return (0, react_jsx_runtime.jsx)("div", {
				className: Panel_module_css_default.host,
				children: (0, react_jsx_runtime.jsxs)("section", {
					className: Panel_module_css_default.panel,
					"data-team-task-board": true,
					"data-window-drag-exclude": true,
					"aria-label": tt("panelLabel"),
					children: [
						(0, react_jsx_runtime.jsxs)("header", {
							className: Panel_module_css_default.head,
							children: [
								(0, react_jsx_runtime.jsxs)("div", {
									className: Panel_module_css_default.headRow,
									children: [
										(0, react_jsx_runtime.jsx)("div", {
											className: Panel_module_css_default.runIcon,
											children: (0, react_jsx_runtime.jsx)(TeamMark, { size: 16 })
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: Panel_module_css_default.headTitles,
											children: [(0, react_jsx_runtime.jsx)("div", {
												className: Panel_module_css_default.runName,
												title: task.state.goal,
												children: task.state.name
											}), (0, react_jsx_runtime.jsxs)("div", {
												className: Panel_module_css_default.runId,
												title: task.state.id,
												children: [task.workspace !== "" ? `${task.workspace} · ` : "", task.state.id]
											})]
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: Panel_module_css_default.headActions,
											children: [
												task.state.leadSessionId !== "" && (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: Panel_module_css_default.tiny,
													title: tt("openLead"),
													"aria-label": tt("openLead"),
													onClick: () => openSession(task.state.leadSessionId),
													children: "↗"
												}),
												(0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: Panel_module_css_default.tiny,
													title: tt("minimize"),
													"aria-label": tt("minimize"),
													onClick: () => setMode("pill"),
													children: "—"
												}),
												(0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: Panel_module_css_default.tiny,
													title: tt("close"),
													"aria-label": tt("close"),
													onClick: () => setMode("hidden"),
													children: "×"
												})
											]
										})
									]
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: Panel_module_css_default.statusRow,
									children: [
										task.state.finishedAt !== void 0 ? (0, react_jsx_runtime.jsx)("span", {
											className: Panel_module_css_default.idle,
											children: tt("finished")
										}) : anyRunning ? (0, react_jsx_runtime.jsxs)("span", {
											className: Panel_module_css_default.live,
											children: [(0, react_jsx_runtime.jsx)("i", { className: Panel_module_css_default.pulse }), tt("live")]
										}) : reviewNodes.length > 0 ? (0, react_jsx_runtime.jsx)("span", {
											className: Panel_module_css_default.reviewPill,
											children: tt("reviewStatus")
										}) : (0, react_jsx_runtime.jsx)("span", {
											className: Panel_module_css_default.idle,
											children: tt("waiting")
										}),
										(0, react_jsx_runtime.jsx)("span", {
											className: Panel_module_css_default.elapsed,
											children: tt("elapsed", { time: formatElapsed(elapsedMs) })
										}),
										(0, react_jsx_runtime.jsxs)("span", {
											className: Panel_module_css_default.fraction,
											title: tt("stageApproved", {
												done: progress.done,
												total: progress.total
											}),
											children: [
												(0, react_jsx_runtime.jsx)("b", { children: progress.done }),
												" / ",
												progress.total
											]
										})
									]
								}),
								(0, react_jsx_runtime.jsx)("div", {
									className: Panel_module_css_default.segments,
									"aria-hidden": "true",
									children: nodes.map((node) => (0, react_jsx_runtime.jsx)("i", {
										className: segmentClass(node),
										title: `${node.key} · ${node.status}`
									}, node.key))
								})
							]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: Panel_module_css_default.tools,
							children: [
								(0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: `${Panel_module_css_default.filter} ${filter === "all" ? Panel_module_css_default.filterOn : ""}`,
									"aria-pressed": filter === "all",
									onClick: () => applyFilter("all"),
									children: [tt("filterAll"), (0, react_jsx_runtime.jsx)("span", {
										className: Panel_module_css_default.count,
										children: nodes.length
									})]
								}),
								(0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: `${Panel_module_css_default.filter} ${filter === "active" ? Panel_module_css_default.filterOn : ""}`,
									"aria-pressed": filter === "active",
									onClick: () => applyFilter("active"),
									children: [tt("filterActive"), (0, react_jsx_runtime.jsx)("span", {
										className: Panel_module_css_default.count,
										children: activeCount
									})]
								}),
								(0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: `${Panel_module_css_default.filter} ${filter === "issues" ? Panel_module_css_default.filterOn : ""}`,
									"aria-pressed": filter === "issues",
									onClick: () => applyFilter("issues"),
									children: [tt("filterIssues"), (0, react_jsx_runtime.jsx)("span", {
										className: Panel_module_css_default.count,
										children: issueCount
									})]
								}),
								(0, react_jsx_runtime.jsx)("span", { className: Panel_module_css_default.toolSpacer }),
								ordered.length > 1 ? (0, react_jsx_runtime.jsx)("select", {
									className: Panel_module_css_default.taskSwitch,
									value: task.state.id,
									"aria-label": tt("switchTask"),
									onChange: (event) => switchTask(event.target.value),
									children: ordered.map((candidate) => (0, react_jsx_runtime.jsxs)("option", {
										value: candidate.state.id,
										children: [candidate.workspace !== "" ? `${candidate.workspace} · ` : "", candidate.state.name]
									}, `${candidate.workspacePath ?? candidate.workspace}/${candidate.state.id}`))
								}) : (0, react_jsx_runtime.jsx)("span", {
									className: Panel_module_css_default.autoTag,
									children: "EVENT LOG"
								})
							]
						}),
						(reviewNodes.length > 0 || queuedMail.length > 0) && (0, react_jsx_runtime.jsxs)("div", {
							className: Panel_module_css_default.attention,
							children: [reviewNodes.length > 0 && (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: Panel_module_css_default.attentionReview,
								onClick: () => {
									applyFilter("issues");
									setSelectedKey(reviewNodes[0]?.key);
								},
								children: (0, react_jsx_runtime.jsxs)("span", { children: ["! ", tt("reviewKeys", { keys: reviewNodes.map((n) => n.key).join(", ") })] })
							}), queuedMail.slice(0, 3).map((message) => (0, react_jsx_runtime.jsxs)("span", {
								className: Panel_module_css_default.attentionMail,
								children: ["✉ ", tt("mailQueued", {
									from: message.from,
									to: message.to
								})]
							}, message.id))]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: Panel_module_css_default.list,
							children: [visible.length === 0 && (0, react_jsx_runtime.jsx)("div", {
								className: Panel_module_css_default.empty,
								children: tt("emptyFilter")
							}), visible.map((node) => (0, react_jsx_runtime.jsx)(TaskRow, {
								node,
								index: nodes.indexOf(node),
								now,
								isLast: node === visible.at(-1),
								selected: node.key === selectedKey,
								tt,
								onSelect: () => setSelectedKey(node.key === selectedKey ? void 0 : node.key)
							}, node.key))]
						}),
						selected !== void 0 && (0, react_jsx_runtime.jsx)(Inspector, {
							node: selected,
							members,
							tt,
							onClose: () => setSelectedKey(void 0),
							openSession
						}),
						(0, react_jsx_runtime.jsxs)("footer", {
							className: Panel_module_css_default.foot,
							children: [(0, react_jsx_runtime.jsxs)("span", { children: [
								"● ",
								tt("membersCount", { n: members.length }),
								runningCount > 0 ? ` · ${tt("membersRunning", { n: runningCount })}` : ""
							] }), (0, react_jsx_runtime.jsx)("span", {
								className: Panel_module_css_default.footModel,
								children: members.find((m) => m.model !== void 0)?.model ?? tt("inheritedRoute")
							})]
						})
					]
				})
			});
		}
		//#endregion
		//#region lib/client/store.js
		/**
		* One polling store shared by the conversation card and the board floating
		* panel. Both surfaces render the same task snapshot, so one poller is
		* enough: the store starts when the first subscriber arrives, pauses while
		* the document is hidden, and stops when the last subscriber leaves.
		* @module team-task/client/store
		*/
		/**
		* Cheap publication guard: any durable change advances `state.seq`, while
		* live activity is small enough to include verbatim. This avoids pushing a
		* fresh array (and re-rendering both surfaces) on every unchanged poll.
		*/
		function signatureOf(tasks) {
			const rows = [];
			for (const task of tasks) {
				const activity = Object.entries(task.activity).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([name, value]) => `${name}=${value}`).join(",");
				rows.push(`${task.workspacePath ?? task.workspace}/${task.state.id}:${task.state.seq}:${task.state.finishedAt ?? ""}:${activity}`);
			}
			return rows.sort().join("|");
		}
		/** Create the shared poller (one per client plugin instance). */
		function createTaskBoardStore(options = {}) {
			const intervalMs = options.intervalMs ?? 2e3;
			const fetchImpl = options.fetchImpl ?? fetch;
			const listeners = /* @__PURE__ */ new Set();
			let snapshot = [];
			let signature = "";
			let timer;
			let inFlight = false;
			let disposed = false;
			const publish = (next) => {
				const nextSignature = signatureOf(next);
				if (nextSignature === signature) return;
				signature = nextSignature;
				snapshot = next;
				for (const listener of [...listeners]) listener();
			};
			const tick = async () => {
				if (disposed || inFlight) return;
				if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
				inFlight = true;
				try {
					const response = await fetchImpl("/plugins/team-task/state", { cache: "no-store" });
					if (!response.ok) return;
					const body = await response.json();
					if (!disposed && Array.isArray(body.tasks)) publish(body.tasks);
				} catch {} finally {
					inFlight = false;
				}
			};
			const onVisibility = () => {
				if (typeof document !== "undefined" && document.visibilityState === "visible") tick();
			};
			const start = () => {
				if (timer !== void 0 || disposed) return;
				tick();
				timer = setInterval(() => {
					tick();
				}, intervalMs);
				if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
			};
			const stop = () => {
				if (timer === void 0) return;
				clearInterval(timer);
				timer = void 0;
				if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
			};
			return {
				subscribe(listener) {
					listeners.add(listener);
					if (listeners.size === 1) start();
					return () => {
						listeners.delete(listener);
						if (listeners.size === 0) stop();
					};
				},
				getSnapshot() {
					return snapshot;
				},
				refresh: tick,
				dispose() {
					disposed = true;
					stop();
					listeners.clear();
				}
			};
		}
		//#endregion
		//#region \0dsh-css:/Users/river/Documents/self/dsh-team-task/src/client/TeamTaskCard.module.css.mjs
		const css = ".oaV8Jq_root{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:12px;flex-direction:column;gap:6px;margin:6px 0;padding:10px 12px;font-size:12.5px;display:flex}.oaV8Jq_head{align-items:center;gap:8px;display:flex}.oaV8Jq_mark{color:#8f87ff;background:#7b73ff21;border:1px solid #7b73ff3d;border-radius:8px;flex:none;justify-content:center;align-items:center;width:24px;height:24px;display:inline-flex}.oaV8Jq_name{text-overflow:ellipsis;white-space:nowrap;min-width:0;font-weight:600;overflow:hidden}.oaV8Jq_tag{color:var(--dsw-alias-label-caption);flex:none;font-size:10.5px}.oaV8Jq_goal{color:var(--dsw-alias-label-secondary);-webkit-line-clamp:2;-webkit-box-orient:vertical;margin:0;display:-webkit-box;overflow:hidden}.oaV8Jq_foot{justify-content:space-between;align-items:center;gap:8px;display:flex}.oaV8Jq_meta{color:var(--dsw-alias-label-caption);font-variant-numeric:tabular-nums;font-size:11.5px}.oaV8Jq_boardButton{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-button-ghost-active-fill,transparent);color:var(--dsw-alias-brand-text,var(--dsw-alias-label-primary));cursor:pointer;border-radius:7px;flex:none;padding:3px 10px;font-size:11.5px}.oaV8Jq_boardButton:hover{background:var(--dsw-alias-interactive-bg-hover)}";
		const tagId = "@ready22race/dsh-team-task/TeamTaskCard.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@ready22race/dsh-team-task";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var TeamTaskCard_module_css_default = {
			"boardButton": "oaV8Jq_boardButton",
			"foot": "oaV8Jq_foot",
			"goal": "oaV8Jq_goal",
			"head": "oaV8Jq_head",
			"mark": "oaV8Jq_mark",
			"meta": "oaV8Jq_meta",
			"name": "oaV8Jq_name",
			"root": "oaV8Jq_root",
			"tag": "oaV8Jq_tag"
		};
		//#endregion
		//#region lib/client/TeamTaskCard.js
		/**
		* team-task conversation card: the durable in-conversation anchor for one
		* task — name, goal, live node/member counts, and a button that (re)opens
		* the board floater. Folds from the first-party `teamwork_create` tool
		* records; live counts come from the shared polled store the board also
		* renders, so both surfaces agree and there is only one poller.
		* @module team-task/client/card
		*/
		/** Render one durable task as a compact conversation card. */
		function TeamTaskCard({ node, store, t: tt }) {
			const data = node.data;
			const live = resolveTask((0, react.useSyncExternalStore)(store.subscribe, store.getSnapshot), data.taskId);
			const progress = live === void 0 ? void 0 : progressOf(live.state);
			const members = live?.state.members.filter((m) => m.retired !== true).length;
			const review = live?.state.nodes.filter((n) => n.status === "awaiting_review").length ?? 0;
			const finished = live?.state.finishStatus;
			const meta = finished !== void 0 ? `${tt("finished")}: ${finished}` : progress === void 0 ? tt("nodesPlanned", { n: data.seededNodes }) : [
				tt("stageApproved", {
					done: progress.done,
					total: progress.total
				}),
				tt("membersCount", { n: members ?? 0 }),
				...review > 0 ? [tt("needsReview", { count: review })] : []
			].join(" · ");
			return (0, react_jsx_runtime.jsxs)("section", {
				className: TeamTaskCard_module_css_default.root,
				"data-team-task-card": true,
				"data-task-id": data.taskId,
				children: [
					(0, react_jsx_runtime.jsxs)("header", {
						className: TeamTaskCard_module_css_default.head,
						children: [
							(0, react_jsx_runtime.jsx)("span", {
								className: TeamTaskCard_module_css_default.mark,
								children: (0, react_jsx_runtime.jsx)(TeamMark, { size: 14 })
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: TeamTaskCard_module_css_default.name,
								children: live?.state.name ?? data.taskName
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: TeamTaskCard_module_css_default.tag,
								children: "team-task"
							})
						]
					}),
					(live?.state.goal ?? data.goal) !== "" && (0, react_jsx_runtime.jsx)("p", {
						className: TeamTaskCard_module_css_default.goal,
						children: live?.state.goal ?? data.goal
					}),
					(0, react_jsx_runtime.jsxs)("footer", {
						className: TeamTaskCard_module_css_default.foot,
						children: [(0, react_jsx_runtime.jsx)("span", {
							className: TeamTaskCard_module_css_default.meta,
							children: meta
						}), (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: TeamTaskCard_module_css_default.boardButton,
							onClick: () => {
								window.dispatchEvent(new CustomEvent(OPEN_BOARD_EVENT, { detail: { taskId: live?.state.id ?? data.taskId } }));
							},
							children: tt("openBoard")
						})]
					})
				]
			});
		}
		//#endregion
		//#region lib/client/index.js
		/**
		* Browser plugin for team-task. Two surfaces share one polled store:
		*
		* - `conversation.chat.node` (key `team-task`): the durable task card folded
		*   from `teamwork_create` tool records;
		* - `shell.overlay` (id `team-task`): the board floater, now a real host slot
		*   entry instead of a body portal, so it inherits the host's frame, theme,
		*   window-drag regions, and lifecycle.
		*
		* All visible copy goes through the host locale service.
		*/
		/** Services this browser plugin needs before activation. */
		const inject = [
			"slots",
			"uiConversation",
			"locale",
			"uiWorkspace"
		];
		/**
		* Mount both surfaces. The store starts polling only while one of them is
		* subscribed and pauses while the tab is hidden.
		*/
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "team-task: dictionaries");
			const store = createTaskBoardStore();
			ctx.effect(() => () => store.dispose(), "team-task: board store");
			ctx.uiConversation.events.register(teamTaskCardDefinition);
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
				name: "conversation.chat.node",
				key: "team-task",
				locale: NS,
				inject: () => ({ store })
			}, TeamTaskCard));
			ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "team-task",
				order: 20,
				locale: NS,
				inject: () => ({
					store,
					openSession: (id) => {
						ctx.uiWorkspace.openSession(id);
					}
				})
			}, Panel));
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map