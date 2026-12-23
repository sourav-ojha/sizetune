// A run retrospective from parsed sessions: where the human was the clock, how much of the time the agent worked, which helper steps
// were used or skipped, which safeguards were bypassed, which errors repeat, and tokens per merged PR. Pure; no I/O. Counts and
// short hashes only: nothing from a message or a command is kept.
import { turnTokens, HELPER_SUBS } from './stages.mjs';

export const WAIT_MS = 30 * 60_000; // a gap this long is a wait, not work
export const LOOP_STEPS = ['init', 'next', 'built', 'pr', 'ci', 'merge'];
const BYPASS = ['hooks-path', 'no-verify', 'gh-pr-create', 'gh-pr-merge', 'gh-pr-auto-merge'];
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// One project: sessions = [{ entries, subagent? }] (already de-duplicated). A subagent session adds tokens, helper calls, bypasses and
// errors, but no time and no human messages (its first message is the lead's prompt, and its time overlaps the lead's).
// A gap that ends in a human message is the person's reaction time, not agent work, so it is never active. A merge counts only when
// its command did not fail (a failed or held merge is not a merged PR) and was not `--auto` (queued, not merged).
export function retro(sessions, { waitMs = WAIT_MS } = {}) {
  let wallMs = 0; let activeMs = 0; const waits = [];
  const human = { total: 0, advance: 0, other: 0 };
  const helper = Object.fromEntries(HELPER_SUBS.map((s) => [s, 0]));
  const bypass = Object.fromEntries(BYPASS.map((b) => [b, 0]));
  const fps = new Map(); let toolErrors = 0; let tokens = 0; let turns = 0; let merged = 0;
  for (const s of sessions) {
    const es = s.entries.filter((e) => Number.isFinite(e.ts)).sort((a, b) => a.ts - b.ts);
    const failed = new Set(es.filter((e) => e.error && e.tid).map((e) => e.tid));
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (i && !s.subagent) {
        const gap = e.ts - es[i - 1].ts; wallMs += gap;
        if (gap >= waitMs) waits.push(gap); else if (!e.human) activeMs += gap;
      }
      if (e.human && !s.subagent) { human.total++; human[e.human === 'advance' ? 'advance' : 'other']++; }
      for (const h of e.helpers || []) helper[h]++;
      for (const b of e.bypass || []) if (b in bypass) bypass[b]++;
      if (!failed.has(e.tid)) merged += (e.bypass || []).filter((b) => b === 'gh-pr-merge').length + (e.helpers || []).filter((h) => h === 'merge').length;
      if (e.error) { toolErrors++; if (e.fp) fps.set(e.fp, (fps.get(e.fp) || 0) + 1); }
      if (e.usage) { tokens += turnTokens(e.usage); turns++; }
    }
  }
  const used = LOOP_STEPS.filter((s) => helper[s] > 0);
  return {
    sessions: sessions.length,
    wallH: round(wallMs / 3.6e6), activeH: round(activeMs / 3.6e6), activeShare: wallMs ? round(activeMs / wallMs, 2) : null,
    longestWaitsH: waits.sort((a, b) => b - a).slice(0, 3).map((g) => round(g / 3.6e6)),
    human, advanceShare: human.total ? round(human.advance / human.total, 2) : null,
    helper: { calls: Object.fromEntries(Object.entries(helper).filter(([, n]) => n)), loopStepsUsed: used, loopStepsNeverUsed: LOOP_STEPS.filter((s) => !used.includes(s)) },
    bypass,
    errors: { total: toolErrors, repeated: [...fps].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([fp, n]) => ({ fp, n })) },
    cost: { tokens, turns, mergedPrs: merged, tokensPerMergedPr: merged ? Math.round(tokens / merged) : null, advancePerMergedPr: merged ? round(human.advance / merged, 2) : null },
  };
}

const pct = (x) => (x === null ? 'n/a' : `${Math.round(x * 100)}%`);
export function render(rows) {
  const L = ['# Run retrospective', '', 'Counts only. "Advance" messages are a short-message heuristic, not a judgement. Merged PRs are `gh pr merge` calls (not `--auto`) plus helper `merge` calls whose command did not fail. Tokens are in + out + cache-write, subagents included.', ''];
  for (const { project, r } of rows) {
    L.push(`## project ${project}`, '',
      `- sessions: ${r.sessions}; wall time ${r.wallH} h, agent active ${r.activeH} h (${pct(r.activeShare)}); longest waits (h): ${r.longestWaitsH.join(', ') || 'none'}`,
      `- human messages: ${r.human.total}, of which advance-only ${r.human.advance} (${pct(r.advanceShare)})`,
      `- helper calls: ${Object.entries(r.helper.calls).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}; loop steps never used: ${r.helper.loopStepsNeverUsed.join(', ') || 'none'}`,
      `- by hand or around a safeguard: ${Object.entries(r.bypass).map(([k, n]) => `${k} ${n}`).join(', ')}`,
      `- tool errors: ${r.errors.total}; repeated: ${r.errors.repeated.map((x) => `${x.fp}x${x.n}`).join(', ') || 'none'}`,
      `- merged PRs: ${r.cost.mergedPrs}; tokens per merged PR: ${r.cost.tokensPerMergedPr ?? 'n/a'}; advance messages per merged PR: ${r.cost.advancePerMergedPr ?? 'n/a'}`, '');
  }
  return L.join('\n');
}
