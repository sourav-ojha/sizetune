// Parse one Claude Code session transcript (JSONL) into normalised entries. Pure; no I/O.
// Entry: { ts, usage?, model?, skill?, read?, tool?, check?, error?, fp?, bytes?, human?, bypass?, helpers? }. Message text and command text are never kept.
import crypto from 'node:crypto';
import { classifyCommand, commandFacts } from './stages.mjs';
const SKILL_PATH = /\/skills\/([^/]+)\//;
const WRITERS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
// Paths are only ever compared, never printed: keep a short hash, not the path.
const fileKey = (f) => crypto.createHash('sha1').update(f).digest('hex').slice(0, 12);

const num = (n) => (Number.isFinite(n) ? n : 0);
const blockKey = (e) => e.tid ?? JSON.stringify([e.skill, e.tool, e.check, e.fileKey, e.read?.file]);
// Same pattern the driver's run records use for a session's model; anything else is dropped.
const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}(?:\[[0-9a-z]{1,8}\])?$/;
const size = (c) => (typeof c === 'string' ? c.length : JSON.stringify(c ?? '').length);


// A typed message from a person (not a tool result, a slash command, a skill body, a compaction summary or an injected note), as a
// class only; the text is dropped. 'advance' is a short message that starts with a loop verb ("go", "merge it", "start Wave 2",
// "now let's proceed") and has no question or negation: a heuristic, said so in every report. Anything else is 'other'.
const LEAD = '(?:(?:ok|okay|yes|yep|now|then|so|and|please|just|let\'s|go ahead and)[\\s,]+)*';
const ADVANCE = new RegExp(`^${LEAD}(?:go|yes|ok|okay|continue|proceed|push|merge|commit|start|resume|next|approve|retry|check|review|keep going|do it|open)\\b`, 'i');
const NEGATED = /\b(?:don't|dont|do not|never|stop|wait|hold off|not yet|no)\b/i;
function humanKind(t) {
  const x = String(t).trim();
  if (!x || x.startsWith('<') || x.startsWith('[') || /Base directory for this skill:/.test(x)) return null;
  return x.split(/\s+/).length <= 14 && !x.includes('?') && !NEGATED.test(x) && ADVANCE.test(x) ? 'advance' : 'other';
}
// The same failure shows up with different numbers, paths and ids: fold those away, then keep a short hash, never the text. The
// line hashed is the first one that is not a bare "Exit code N" (every failed shell command starts with it).
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => (typeof b?.text === 'string' ? b.text : '')).join('\n') : '');
function errorFingerprint(c) {
  const t = textOf(c).split('\n').find((l) => l.trim() && !/^exit code \d+$/i.test(l.trim())) || '';
  const norm = t.toLowerCase().replace(/\/[^\s:'"]+/g, '<p>').replace(/[0-9a-f]{7,}/g, '<h>').replace(/\d+/g, '<n>').slice(0, 160);
  return crypto.createHash('sha1').update(norm).digest('hex').slice(0, 8);
}
function factsOf(command) {
  const f = commandFacts(command);
  return { ...(f.bypass.length ? { bypass: f.bypass } : {}), ...(f.helpers.length ? { helpers: f.helpers } : {}) };
}

export function parseSession(text) {
  const entries = [];
  const byMsg = new Map(); // streamed chunks repeat a message id: keep one copy (the latest)
  let skippedLines = 0;
  let pending = null; // a slash command waiting for its skill body (builtins like /clear never get one)
  for (const line of String(text).split('\n')) {
    if (!line.trim()) continue;
    let o;
    try { o = JSON.parse(line); } catch { skippedLines++; continue; }
    if (!o || typeof o !== 'object') { skippedLines++; continue; }
    const ts = o.timestamp ? Date.parse(o.timestamp) : NaN;
    const m = o.message;
    if (!m || typeof m !== 'object' || Number.isNaN(ts)) continue;
    const mine = [];
    if (o.type === 'assistant') {
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (b.type !== 'tool_use') continue;
        if (b.name === 'Skill' && b.input?.skill) { mine.push({ ts, skill: String(b.input.skill) }); continue; }
        const file = b.input?.file_path ?? b.input?.notebook_path;
        const sk = typeof file === 'string' && b.name === 'Read' ? file.match(SKILL_PATH) : null;
        const key = typeof file === 'string' && (b.name === 'Read' || WRITERS.has(b.name)) ? fileKey(file) : null;
        if (sk) mine.push({ ts, read: { skill: sk[1], file }, ...(b.id ? { tid: String(b.id) } : {}), ...(key ? { fileKey: key } : {}) });
        // A Bash command is classified here (test, lint, typecheck, build or null) and its text dropped.
        else mine.push({ ts, tool: String(b.name), ...(b.name === 'Bash' ? { check: classifyCommand(b.input?.command), ...factsOf(b.input?.command) } : {}), ...(b.id ? { tid: String(b.id) } : {}), ...(key ? { fileKey: key, ...(b.name === 'Read' ? {} : { wrote: true }) } : {}) });
      }
      // After the tool blocks, so a Skill invocation's own tokens are charged to the skill it opens.
      if (m.usage) mine.push({ ts, usage: { in: num(m.usage.input_tokens), out: num(m.usage.output_tokens), cacheRead: num(m.usage.cache_read_input_tokens), cacheWrite: num(m.usage.cache_creation_input_tokens) }, model: typeof m.model === 'string' && MODEL.test(m.model) ? m.model : null });
    } else if (o.type === 'user') {
      const texts = typeof m.content === 'string' ? [m.content] : (Array.isArray(m.content) ? m.content : []).filter((b) => b.type === 'text').map((b) => b.text || '');
      // Compaction summaries, injected notes (isMeta) and messages from another session are not typed by the person.
      const injected = o.isMeta || o.isCompactSummary || (o.origin?.kind && o.origin.kind !== 'human');
      for (const t of texts) {
        const h = injected ? null : humanKind(t);
        if (h) mine.push({ ts, human: h });
        const c = t.match(/<command-name>\/?([^<\s]+)<\/command-name>/);
        if (c) pending = { name: c[1], ts, left: 6 };
        else if (pending && /Base directory for this skill:/.test(t)) { mine.push({ ts: pending.ts, skill: pending.name }); pending = null; }
      }
      if (pending && --pending.left <= 0) pending = null;
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (b.type === 'tool_result') mine.push({ ts, bytes: size(b.content), ...(b.tool_use_id ? { tid: String(b.tool_use_id) } : {}), ...(b.is_error ? { error: true, fp: errorFingerprint(b.content) } : {}) });
      }
    }
    // One message can span several lines (one per content block, each repeating the usage), and a streamed block can repeat.
    // Keep every distinct tool block (by tool id) and the usage once (the latest).
    if (o.type === 'assistant' && m.id) {
      const prev = byMsg.get(m.id);
      if (prev) {
        const now = new Set(mine.filter((e) => !e.usage).map(blockKey));
        const hasUsage = mine.some((e) => e.usage);
        for (const e of prev) if (e.usage ? hasUsage : now.has(blockKey(e))) e.dead = true;
        byMsg.set(m.id, [...prev.filter((e) => !e.dead), ...mine]);
      } else byMsg.set(m.id, mine);
    }
    entries.push(...mine);
  }
  return { entries: entries.filter((e) => !e.dead), skippedLines };
}
