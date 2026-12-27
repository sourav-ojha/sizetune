#!/usr/bin/env node
// Queue and PR helper for the delivery-orchestrator skill. Zero dependencies; git and gh are run without a shell.
// usage: node deliver.mjs <init|next|built|pr|ci|fix|push|merge|retry|block|skip|status|reset> [FEATURE-ID] [--dir D] [flags]
// exit codes: 0 ok, 1 error (nothing changed), 2 outcome that needs the agent or a person (blocked, CI failed, awaiting human)
import fs from 'node:fs';
import os from 'node:os';
import readline from 'node:readline/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { logEvent, runId } from './lib/runlog.mjs';
import { FEATURE_ID, TRANSITIONS, transition as transitionState, frontmatter, discover, buildQueue, pickNext, revive, waiting, runStop, slugify, touchesCi, summarize, overrideValid, specInfo, ACTIVE } from './lib/queue.mjs';
import { TITLE as PAGE_TITLE, parseDelivered, sort as sortPage, render as renderPage, same as samePage, findIssue } from './lib/statuspage.mjs';
import { parseConfig, CONFIG_PATH, isProtectedBranch, matchesAny, remoteHost, isHttps, DEFAULT_PROTECTED } from './lib/config.mjs';
import { prepareImages, dockerCli, InfraFault } from './lib/services.mjs';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { readAuthorUsage } from './lib/usage.mjs';
import { readDriverRecords, estimate as tokenEstimate } from './lib/estimate.mjs';
import { appendRecord, appendRecordTo, buildRecord, projectHash, skillStamps } from './lib/runrecord.mjs';
import { factoryHome, repoKey, writeJsonAtomic, readJson } from './lib/factoryhome.mjs';
import { readVerdict, verdictMatches } from './lib/verdict.mjs';
import { specFromBase, extractCriteria, criteriaHash, MAX_LINE } from './lib/criteria.mjs';
import { loadScenarios, scenariosHash, isCurrentApproved } from './lib/scenarios.mjs';
import { checkDiff, classify, holdReason } from './lib/antigaming.mjs';
import { gitSafeOpts, verifyGitConfig, checkRepoMetadata, checkNoReplaceRefs, checkNoHooks, GIT_SAFE_FLAGS } from './lib/gitsafe.mjs';
import { runChecks, makeCtx, computeLevel, fixItem, needsFix, ALL_CHECKS, staticReadiness } from './lib/readiness.mjs';
import { inspect, acquire } from './lib/lock.mjs';
import { runConfigCommand, SUBCOMMANDS } from './lib/configcmd.mjs';
import { driftCheck, driftWarning } from './lib/adoptcheck.mjs';
import { parseWorktrees, denyHits, finding, loadFinding, tokenScopes } from './lib/preflight.mjs';
import { parsePlan, planIds, MAX_PLAN_BYTES } from './lib/buildplan.mjs';
import { parseRegistry, failLines, judge, KNOWN_FAILURES_PATH } from './lib/knownfail.mjs';
import * as lessons from './lib/lessons.mjs';

const BOOL = new Set(['merge', 'no-ci', 'merge-t3', 'dry-run', 'yes', 'json', 'write', 'list', 'docs', 'local', 'append']);
const argv = process.argv.slice(2);
const opt = {};
const pos = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { const k = argv[i].slice(2); opt[k] = BOOL.has(k) ? true : argv[++i]; } else pos.push(argv[i]);
}
const [cmd, arg] = pos;
let saved = false; // this command changed the run: the status issue may need an update
const die = (m) => { console.error(`error: ${m}`); if (saved) flushPage(); process.exit(1); };
const emit = (o) => { if (o && typeof o.result === 'string') extra.result = o.result; console.log(JSON.stringify(o, null, 2)); }; // the run log records the outcome word, so a CI wait is not mistaken for a failure
const outcome = (o) => { emit(o); process.exitCode = 2; };

const HELP = `commands: init [--features-dir D] [--plan FILE] [--only IDS] [--limit N] [--base B] [--merge --note "<user's words>"] [--checks A,B] [--no-ci] [--merge-t3] [--max-fix-rounds N] [--max-failures N] [--ci-budget S] [--dry-run] [--append]
    --dry-run also prints an advisory token estimate (median and p90 per queued feature from this machine's verified runs, by spec size; a warning for a feature whose builder p90 exceeds budgets.feature.tokens)
  next | built ID [--tier T] | pr ID --title T --body-file .delivery/F | ci ID [--timeout S] [--interval S] [--grace S] | fix ID | recheck ID --reason R | sync ID | push ID | reviewed ID --verdict pass|fail --head SHA [--findings .delivery/F] [--minor .delivery/F] | merge ID [--settle S]
    recheck: run the failed GitHub Actions jobs again on the same commit, once per commit; sync: merge the base branch into the feature branch. Neither uses a fix round
  adopt-pr ID --pr N --tier T   (a PR opened by hand for a queued feature goes straight to pr_open)
  preflight [--permissions-file A,B]   read-only report of what usually stops a run on this machine (gh account, worktrees, hooks, deny rules, load); changes nothing
  retry ID [--no-ci] [--checks A,B] | block ID --reason R | skip ID --reason R | status [--json] | page [--dry-run] | reset --yes
  lessons [--json]   mistakes that keep coming back, from every kept review finding; read-only
  lessons label FINDING[,FINDING] --pattern P | lessons add --pattern P --title T --source ci|run|person --feature ID
  lessons propose P --fix "..." --where project|skill [--note "<user's words>"] | lessons decide P --verdict approved|declined --by NAME --note "<user's words>" | lessons fixed P --ref URL | lessons shared P --ref URL
  hold ID --reason R [--kind K [--sha S --ids G1,G4]]   (factory driver only: a queue under FACTORY_HOME; from building/fixing only --kind budget; --kind budget also from ci_passed)
  unhold ID --to building|fixing|ci_passed   (factory driver only: resumes a budget hold)
  readiness --config <draft> [--json]   static checks (C1 C2 C4 C5) on a draft config; runs no repo command and writes no readiness file
  readiness [--repeat N] [--json]   check the project against the factory readiness levels (writes $FACTORY_HOME/readiness/<repo>.json)
  prepare   pull the service images named in the base config (app.services, by digest) so verification never pulls: the only command that pulls. Exit 2 without app.services or without a running Docker daemon
  config [--write]   show and validate the project policy (.product/delivery.json); --write creates it from the template   (all take --dir D)
  config explain <key> | explain --list | explain --docs [--local] [--json]   describe a config key
  config set <key> <json-value> [--local] | config unset <key> [--local]   change one key; a loosening needs a person to confirm at a terminal
  config init [--from-draft F] [--local]   create the file by walking the keys (needs a terminal)
  config edit [<key>|<group>] [--profile basic|factory] [--local]   walk the keys of an existing file (needs a terminal)
    --local is ~/.factory/config.json (not with --profile factory)`;
if (!cmd || cmd === 'help') { console.log(HELP); process.exit(0); }

const root = path.resolve(opt.dir || '.');
const dirState = path.join(root, '.delivery');
// DELIVER_QUEUE (absolute path) relocates the queue file; PR body files still live under <root>/.delivery/.
const queueOverride = process.env.DELIVER_QUEUE || '';
if (queueOverride && !path.isAbsolute(queueOverride)) die('DELIVER_QUEUE must be an absolute path');
const file = queueOverride ? path.normalize(queueOverride) : path.join(dirState, 'queue.json');
const t0 = Date.now();
const extra = {};
process.on('exit', (code) => { if (cmd !== 'status' && cmd !== 'preflight' && cmd !== 'page' && !(cmd === 'lessons' && !arg)) logEvent(root, 'delivery-orchestrator', runId('deliver', 'run'), { event: cmd, ok: code === 0, ms: Date.now() - t0, ...extra }); });

// ---- process helpers (no shell, fixed argv) --------------------------------------------------------------------------
let REPO = null; // owner/name: every gh pr call is pinned to it so git (origin) and gh cannot point at different repositories
let GH_ENV = {}; // the configured account's token, held in memory only (never written to the state file or printed)
const run = (bin, args, env, timeout) => { const r = spawnSync(bin, args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: env ? { ...process.env, ...env } : process.env, ...(timeout ? { timeout } : {}) }); return { code: r.status ?? 1, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }; };
const git = (...a) => run('git', a);
const gh = (...a) => run('gh', REPO && ['pr', 'issue'].includes(a[0]) ? [...a, '--repo', REPO] : a, GH_ENV);
// Network git (fetch, push, ls-remote): with a configured account and an https remote, credentials come from that account's token. SSH remotes use your SSH key.
let GH_HOSTNAME = null;
// The token is only ever offered to the configured host: both the fetch and the push URL (after any insteadOf rewriting) must be https on exactly that host.
const tokenSafeRemote = () => { const f = git('remote', 'get-url', 'origin').out, p = git('remote', 'get-url', '--push', 'origin').out; return !!GH_HOSTNAME && [f, p].every((u) => isHttps(u) && remoteHost(u) === GH_HOSTNAME); };
const gitNet = (...a) => (GH_ENV.GH_TOKEN || GH_ENV.GH_ENTERPRISE_TOKEN) && tokenSafeRemote()
  ? run('git', ['-c', 'credential.helper=', '-c', `credential.https://${GH_HOSTNAME}.helper=!gh auth git-credential`, ...a], GH_ENV) : git(...a);
// soft: return the problem as a string (and leave the default gh credentials in place) instead of exiting.
function useAccount(account, host, { soft = false } = {}) {
  if (!account) return null;
  const fail = (m) => { if (soft) return m; die(m); };
  const t = run('gh', ['auth', 'token', '--user', account, '--hostname', host]);
  if (t.code !== 0 || !t.out) return fail(`gh has no login for "${account}" on ${host}; run "gh auth login --hostname ${host}" for that account`);
  const env = host === 'github.com' ? { GH_TOKEN: t.out } : { GH_ENTERPRISE_TOKEN: t.out, GH_HOST: host };
  const who = run('gh', ['api', 'user', '--jq', '.login'], env);
  if (who.code !== 0 || who.out.toLowerCase() !== account.toLowerCase()) return fail(`the token for "${account}" resolves to "${flat(who.out, 40)}": check "gh auth status"`);
  GH_HOSTNAME = host.toLowerCase();
  GH_ENV = env;
  return null;
}
// When gh's default account cannot see the repository and the config names none: list the logged-in accounts, probe each for push access to the
// origin repository (the token stays in this process; only logins are printed) and say which one to put in github.account. Never switches by itself.
function accountHint(host) {
  try {
    const m = /^(?:(?:https|ssh):\/\/[^/]+\/|[A-Za-z0-9._-]+@[^:/]+:)(.+?)(?:\.git)?\/?$/i.exec(git('config', '--get', 'remote.origin.url').out);
    if (!m || !/^[\w.-]+\/[\w.-]+$/.test(m[1]) || m[1].split('/').some((x) => x === '.' || x === '..')) return '';
    const s = run('gh', ['auth', 'status', '--hostname', host], undefined, 15000);
    const names = [...new Set([...`${s.out}\n${s.err}`.matchAll(/Logged in to \S+ account (\S+)/g)].map((x) => x[1]))].filter((n) => /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(n)).slice(0, 8);
    const ok = []; const unsure = [];
    for (const n of names) {
      const t = run('gh', ['auth', 'token', '--user', n, '--hostname', host], undefined, 15000);
      if (t.code !== 0 || !t.out) continue;
      const env = host === 'github.com' ? { GH_TOKEN: t.out } : { GH_ENTERPRISE_TOKEN: t.out, GH_HOST: host };
      const r = run('gh', ['api', `repos/${m[1]}`, '--jq', '.permissions.push'], env, 15000);
      if (r.code === 0 && r.out === 'true') ok.push(n);
      else if (r.code !== 0 && !/HTTP (401|403|404)/.test(r.err)) unsure.push(n); // a network error or rate limit says nothing about access
    }
    if (ok.length === 1) return `; the logged-in account "${ok[0]}" can push to ${m[1]}: set "github": {"account": "${ok[0]}"} in ${CONFIG_PATH}`;
    if (ok.length > 1) return `; accounts that can push to ${m[1]}: ${ok.join(', ')}; set github.account in ${CONFIG_PATH} to the one to use`;
    if (unsure.length) return `; could not check whether ${unsure.join(', ')} can push to ${m[1]} (gh api failed for another reason than access): retry, or set github.account in ${CONFIG_PATH}`;
    return names.length ? `; none of the logged-in accounts (${names.join(', ')}) can push to ${m[1]}: log in with one that can ("gh auth login --hostname ${host}")` : '';
  } catch { return ''; }
}
const must = (r, what) => { if (r.code !== 0) die(`${what} failed: ${(r.err || r.out).split('\n')[0].slice(0, 200)}`); return r.out; };
// A failed push: git's first line is only "To <url>". GitHub's reason is in the "remote:" and "!" lines after it.
const shownUrl = (u) => flat(String(u).replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/]*@/i, '$1').replace(/[?#].*$/, ''), 100); // a remote URL without any login or token in it
const mustPush = (r) => {
  if (r.code === 0) return;
  const lines = `${r.err}\n${r.out}`.split('\n').map((l) => l.replace(/^remote:\s*/, '').trim()).filter((l) => l && !/^(To |hint:|error: failed to push some refs)/.test(l));
  die(`git push failed: ${flat(lines.join(' | ').replace(/:\/\/[^/@\s]+@/g, '://'), 900) || 'git gave no reason'}`);
};
const sleep = (ms) => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
const UNSAFE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]+', 'g');
const flat = (s, max = 200) => String(s ?? '').replace(UNSAFE, ' ').trim().slice(0, max);
const ghJson = (args, what) => { const r = gh(...args); if (r.code !== 0) die(`${what} failed: ${(r.err || r.out).split('\n')[0].slice(0, 200)}`); try { return JSON.parse(r.out); } catch { die(`${what}: gh returned non-JSON output`); } };
const REF = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/; // never starts with "-": a value can not be read as a git option
const SHA = /^[0-9a-f]{40}$/;
const validRef = (s) => typeof s === 'string' && REF.test(s) && !s.includes('..');
// Always the remote-tracking ref, fully qualified: a local tag or branch named "origin/<x>" must never shadow it.
const OR = (b) => `refs/remotes/origin/${b}`;

// ---- factory guard ----------------------------------------------------------------------------------------------------
// While a factory run holds this repository (its lock is live) or a `factory stop` is pending (the stop flag), interactive commands
// that change anything are refused: a person racing the driver would corrupt its queue or branches. The driver's own calls carry
// FACTORY_DRIVER_PID = the lock holder's pid. A convenience guard, not a security control (anyone can set the variable). Read-only
// commands (status, config, readiness --json, help) always run.
const READ_ONLY = cmd === 'status' || cmd === 'config' || cmd === 'preflight' || cmd === 'page' || (cmd === 'readiness' && (opt.json === true || opt.config !== undefined));
function factoryGuard(nameWithOwner) {
  if (READ_ONLY) return;
  let key;
  try { key = repoKey(nameWithOwner); if (!/^[A-Za-z0-9._-]+$/.test(key)) return; } catch { return; }
  const home = factoryHome();
  let lock;
  try { lock = inspect(key, { home }); } catch { lock = { state: 'absent', pid: null }; }
  const me = Number(process.env.FACTORY_DRIVER_PID);
  if (lock.state === 'live' && Number.isInteger(me) && me === lock.pid) return; // the driver itself
  if (lock.state === 'live') die('a factory run holds this repository; run factory stop first');
  let flag = false;
  try { fs.lstatSync(path.join(home, 'stop', key)); flag = true; } catch { flag = false; }
  if (flag) die('a factory stop is pending for this repository; continue the run with "factory run --continue" (or let it finish) first');
}

// ---- run records ------------------------------------------------------------------------------------------------------
// A record per transition into merged, skipped, blocked or awaiting_human. Snapshots are taken at the transition and written
// by save(), so a record exists only for a state that was persisted. queue.mjs stays pure; this is the only writer.
const RECORDED = new Set(['merged', 'skipped', 'blocked', 'awaiting_human']);
let curQ = null;
const pending = [];
// A feature waiting for a person is not working: its record window ends when it entered awaiting_human (f.ts_wait), so a later
// refresh/skip/merge of it does not stretch the window over other features' runs (which would make the token join ambiguous).
const note = (f, from, at) => {
  if (!curQ || !RECORDED.has(f.state)) return;
  const stamp = from === 'awaiting_human' ? f.ts_wait : from === 'blocked' ? f.ts_block : null; // a blocked feature is not working either
  const waited = Number.isFinite(Date.parse(stamp)) ? Date.parse(stamp) : null;
  pending.push({ f: JSON.parse(JSON.stringify(f)), at: waited ?? at ?? Date.now() });
};
const transition = (f, to, reason) => {
  const from = f.state;
  transitionState(f, to, reason);
  const now = new Date();
  if (to === 'awaiting_human') f.ts_wait = now.toISOString();
  if (to === 'blocked') f.ts_block = now.toISOString();
  note(f, from, now.getTime()); // one clock reading, so the record's end equals ts_wait exactly
  return f;
};
let stamps;
function flushRecords() {
  if (!pending.length) return;
  let project; try { project = projectHash(fs.realpathSync(root)); } catch { project = projectHash(root); }
  stamps ??= skillStamps(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
  // Driver mode (a trusted queue under FACTORY_HOME): records live in FACTORY_HOME/records/<repo-key>.jsonl, not in the project.
  let target = null; let key = null;
  if (queueInHome()) { try { const k = repoKey(curQ.repo); if (/^[A-Za-z0-9._-]+$/.test(k) && !k.startsWith('.')) { key = k; target = path.join(factoryHome(), 'records', `${k}.jsonl`); } } catch { target = null; } }
  for (const { f, at } of pending.splice(0)) {
    const rec = buildRecord({ q: curQ, f, run: curQ.run_id || runId('deliver', 'run'), project, skills: stamps, now: at, ...(key ? { author: readAuthorUsage(factoryHome(), key, f.id) } : {}) });
    if (target) appendRecordTo(target, rec); else appendRecord(root, rec);
  }
}
let ciStart = 0;
const tallyCi = (f) => { f.ci_runs = (f.ci_runs || 0) + 1; f.ci_wait_ms = (f.ci_wait_ms || 0) + (Date.now() - ciStart); };

// ---- state -----------------------------------------------------------------------------------------------------------
function load() {
  if (queueOverride) for (const p of [file, path.dirname(file)]) { try { if (fs.lstatSync(p).isSymbolicLink()) die(`refusing to use a symlinked queue path (${p})`); } catch { /* absent */ } }
  if (!fs.existsSync(file)) die('no run in progress here; use init first');
  // The run state is local and ignored. Anything tracked under .delivery (any letter case, or a tracked link) came from a commit.
  if (!queueOverride) {
    for (const p of [path.dirname(file), file]) if (fs.lstatSync(p).isSymbolicLink()) die(`refusing to use a symlinked queue path (${p})`);
    const t = git('ls-files', '--', `:(icase)${path.relative(root, path.dirname(file))}`);
    if (t.code !== 0 || t.out) die(`refusing to use ${path.relative(root, file)}: ${path.relative(root, path.dirname(file))} is committed in this repository; remove it from git`);
  }
  let q;
  try { q = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { die(`queue file is invalid JSON (${e.message}); reset and re-init (merged PRs are on GitHub)`); }
  if (!q || !Array.isArray(q.features)) die('queue file is invalid: expected a features array');
  // The file is writable by anything in the worktree: re-validate every value that reaches git or gh.
  if (!validRef(q.base) || !/^[\w.-]+\/[\w.-]+$/.test(q.repo || '') || !Array.isArray(q.checks)) die('queue file is invalid (base, repo or checks); reset and re-init');
  const pol = parseConfig(q.policy);
  if (!q.policy || pol.errors.length) die(`queue file has no valid policy (${pol.errors[0] || 'missing'}); reset and re-init`);
  for (const f of q.features) {
    if (!FEATURE_ID.test(f.id) || !(f.state in TRANSITIONS) || (f.branch && !validRef(f.branch)) || (f.ci_sha && !SHA.test(f.ci_sha)) || (f.built_sha && !SHA.test(f.built_sha)) || (f.pr && !Number.isInteger(f.pr.number)) || (f.issue !== undefined && !(Number.isInteger(f.issue) && f.issue > 0 && f.issue < 1e9)) || (f.parts_total !== undefined && !(Number.isInteger(f.parts_total) && f.parts_total >= 2 && f.parts_total <= 4 && Number.isInteger(f.part) && f.part >= 1 && f.part <= f.parts_total))) die(`queue file has an invalid entry for ${f.id}; reset and re-init`);
  }
  REPO = q.repo;
  factoryGuard(q.repo);
  curQ = q;
  useAccount(q.policy.github.account, q.policy.github.host);
  return q;
}
// .delivery/ and its .gitignore are created without following links: a branch can commit a symlink there (a dangling
// .delivery/.gitignore link would otherwise make this write create its target anywhere the user can write).
const NOFOLLOW_CREATE = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0);
function stateDir() {
  let st = null; try { st = fs.lstatSync(dirState); } catch { /* absent */ }
  if (st && (st.isSymbolicLink() || !st.isDirectory())) die('.delivery is a symlink or not a directory; remove it and run again');
  if (!st) fs.mkdirSync(dirState);
  const ign = path.join(dirState, '.gitignore');
  let fd;
  try { fd = fs.openSync(ign, NOFOLLOW_CREATE, 0o644); fs.writeSync(fd, '*\n'); } catch (e) {
    if (e.code !== 'EEXIST') die(`cannot write .delivery/.gitignore (${e.code})`);
    if (fs.lstatSync(ign).isSymbolicLink()) die('.delivery/.gitignore is a symlink; remove it and run again');
  } finally { if (fd !== undefined) fs.closeSync(fd); }
}
function save(q) {
  stateDir();
  if (queueOverride) {
    try { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); writeJsonAtomic(file, q); } catch (e) { die(`cannot write the queue file: ${e.message}`); }
  } else {
    const tmp = `${file}.${process.pid}.tmp`;
    fs.rmSync(tmp, { force: true });
    fs.writeFileSync(tmp, JSON.stringify(q, null, 2) + '\n', { flag: 'wx' }); // O_EXCL: never through a planted link
    fs.renameSync(tmp, file);
  }
  curQ = q;
  saved = true;
  flushRecords();
}
function item(q, id = arg) {
  if (!FEATURE_ID.test(id || '')) die(`need a feature id like FEATURE-001, got ${JSON.stringify(id)}`);
  const f = q.features.find((x) => x.id === id);
  if (!f) die(`${id} is not in this run's queue`);
  extra.feature = id;
  return f;
}
const need = (f, ...states) => { if (!states.includes(f.state)) die(`${f.id} is "${f.state}"; this command needs ${states.join(' or ')}`); };
// The skill's own scratch folders never count as a dirty tree. init requires --dir to be the repository root.
const dirt = () => git('status', '--porcelain', '--', '.', ':(exclude).implementation', ':(exclude).delivery').out;
const clean = () => dirt() === '';
// Names what is dirty: often it is not the user's work but a session hook or a tool that rewrote its own files.
const notClean = () => { const l = dirt().split('\n').map((x) => flat(x.trim().replace(/^\S+\s+/, ''), 100)); return `the working tree is not clean (${l.slice(0, 5).join(', ')}${l.length > 5 ? `, and ${l.length - 5} more` : ''})`; };
const branchNow = () => git('rev-parse', '--abbrev-ref', 'HEAD').out;
const parseList = (v) => (v ? String(v).split(',').map((s) => flat(s, 80)).filter(Boolean) : []);

// A feature that ships in several PRs (a build plan's `prs`): when a PR merges and more remain, the feature goes back to queued for the next
// one (pickNext takes it first, from the new base tip) instead of merged, so its dependents keep waiting until the last PR is in.
const hasMoreParts = (f) => (f.parts_total || 1) > (f.part || 1);
const PR_FIELDS = ['known_note', 'pr', 'ci_sha', 'ci_files', 'ci', 'ci_checks', 'ci_runs', 'ci_waited_s', 'ci_wait_ms', 'built_sha', 'tier', 'criteria_count', 'review', 'review_rounds', 'review_sigs', 'hold_kind', 'hold_sha', 'hold_ids', 'override_note', 'override_sha', 'override_ids', 'local', 'local_attempts', 'fail_sigs', 'update_rounds', 'timeouts', 'resumes', 'interrupted', 'interrupted_resumes', 'rechecks', 'syncs', 'syncing', 'infra_holds', 'evaluator_holds', 'budget_hold', 'merged_sha', 'branch', 'base_sha', 'note', 'ts_wait', 'ts_block', 'ts_start', 'revivals', 'revive_note', 'adopted'];
function advancePart(f, sha, why) {
  const n = f.part || 1;
  f.parts_done = [...(f.parts_done || []), { part: n, pr: f.pr?.number ?? null, url: f.pr?.url ?? null, merged_sha: sha || null }];
  for (const k of PR_FIELDS) delete f[k];
  f.part = n + 1;
  f.fix_rounds = 0;
  transition(f, 'queued', `${why}: PR ${n} of ${f.parts_total} is in, PR ${n + 1} next`);
}

// A PR that a person merged by hand (held or blocked) is merged, and unblocks its dependents.
function refresh(q) {
  for (const f of q.features) {
    if (!['awaiting_human', 'blocked'].includes(f.state) || !f.pr) continue;
    const r = gh('pr', 'view', String(f.pr.number), '--json', 'state,mergeCommit');
    if (r.code !== 0) continue;
    try { const v = JSON.parse(r.out); if (v.state === 'MERGED') { f.merged_sha = v.mergeCommit?.oid || null; if (hasMoreParts(f)) advancePart(f, f.merged_sha, 'merged by a person'); else transition(f, 'merged', 'merged by a person'); } } catch { /* ignore */ }
  }
  revive(q); // a feature a person just merged takes the dependents it held back with it, so the saved queue is never half-way
}

function block(q, f, reason) {
  extra.blocked = true; // the run log must not file a command that blocked the feature (e.g. an exhausted CI budget, result 'timeout') as a wait
  transition(f, 'blocked', flat(reason));
  if (git('rev-parse', '--verify', '--quiet', 'MERGE_HEAD').code === 0) git('add', '-A'); // git cannot stash unmerged files; staged, a half-done merge is kept in the stash like other work
  delete f.syncing;
  if (!clean()) git('stash', 'push', '-u', '-m', `delivery-orchestrator: partial work on ${f.id}`);
  git('checkout', '--detach', '--no-overwrite-ignore', OR(q.base)); // park on origin/<base>: the local base branch may be checked out in another worktree, and is never touched
  save(q);
}

// ---- commands --------------------------------------------------------------------------------------------------------
const C = {};

// Policy file: committed, and identical on the base branch, so the rules in force are the ones that were reviewed and merged there.
function readConfigFile() {
  const p = path.join(root, CONFIG_PATH);
  if (!fs.existsSync(p)) return undefined;
  if (git('ls-files', '--error-unmatch', '--', CONFIG_PATH).code !== 0) die(`${CONFIG_PATH} exists but is not committed; commit it (and merge it to the base branch) first`);
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { die(`${CONFIG_PATH} is not valid JSON: ${e.message}`); }
}

C.config = async () => {
  if (arg !== undefined && !SUBCOMMANDS.includes(arg)) die(`unknown config subcommand "${arg}"; use one of: ${SUBCOMMANDS.join(', ')} (or no subcommand to show the policy)`);
  if (SUBCOMMANDS.includes(arg)) {
    const tty = !!(process.stdin.isTTY && process.stdout.isTTY);
    const io = { out: (t) => console.log(t), err: (t) => console.error(`error: ${t}`), ask: async () => { throw new Error('no prompt available'); } };
    let rl;
    if (tty) {
      // One line per question; end of input answers null so a closed terminal quits instead of hanging.
      rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      let closed = false, waiting = null;
      rl.on('close', () => { closed = true; waiting?.(null); });
      io.ask = (p) => (closed ? Promise.resolve(null) : new Promise((res) => { waiting = res; rl.question(p).then(res, () => res(null)); }));
    }
    try { process.exitCode = await runConfigCommand({ sub: arg, args: pos.slice(2), opt, root, home: factoryHome(), io, tty }); } finally { rl?.close(); }
    return;
  }
  const p = path.join(root, CONFIG_PATH);
  if (opt.write) {
    if (fs.existsSync(p)) die(`${CONFIG_PATH} already exists; edit it instead`);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.copyFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'templates', 'delivery.json'), p);
    return emit({ written: CONFIG_PATH, next: 'edit the account, base, checks and local_checks for this project, commit it, and merge it to the base branch' });
  }
  let raw;
  if (fs.existsSync(p)) { try { raw = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { die(`${CONFIG_PATH} is not valid JSON: ${e.message}`); } }
  const { config, errors } = parseConfig(raw);
  emit({ file: raw === undefined ? null : CONFIG_PATH, errors, effective: config });
  if (errors.length) process.exitCode = 1;
};

const levelOpts = (cfg) => ({ cliOnly: !!cfg?.app?.cli && !cfg?.app?.start, services: !!cfg?.app?.services, processes: !!cfg?.app?.processes });

// Merging runs in an opted-in project need a fresh readiness result for the config now on origin/<base>.
// The cheap checks (C1, C2, C4, C5) are re-run and merged over the stored results before the level is recomputed.
async function readinessGate(config, nameWithOwner, base) {
  const { min_level: min, max_age_days: maxAge } = config.readiness;
  const where = path.join(factoryHome(), 'readiness', `${repoKey(nameWithOwner)}.json`);
  const doc = readJson(where);
  const fixList = (r) => (r.length ? `\n${r.map((f) => `  - ${f.id}: ${flat(f.what, 160)} -> ${flat(f.help, 200)}`).join('\n')}` : '');
  if (!doc || !Array.isArray(doc.results) || !Number.isInteger(doc.level)) return { refuse: `readiness is required to merge (readiness.min_level ${min}) but there is no usable result for ${nameWithOwner}: run "deliver readiness" first` };
  if (config.app.services && doc.helper_version !== HELPER_VERSION) return { refuse: `the readiness result was written by an older helper (${flat(doc.helper_version ?? 'unrecorded', 20)}) that did not check the services (C11 to C14): run "deliver readiness" again` };
  const at = Date.parse(doc.at);
  if (Number.isFinite(at) && at - Date.now() > 86400000) return { refuse: `the readiness result is dated in the future (${flat(doc.at, 40)}): clock skew or an edited file; run "deliver readiness" again` };
  if (!Number.isFinite(at) || Date.now() - at > maxAge * 86400000) return { refuse: `the readiness result is older than ${maxAge} days (or undated): run "deliver readiness" again` };
  if (doc.base !== base) return { refuse: `the readiness result was computed for base "${flat(doc.base ?? '(unrecorded)', 60)}" but this run's base is "${base}": run "deliver readiness" again for that base` };
  if (!doc.config_hash || doc.config_hash !== baseConfigHash(base)) return { refuse: `config changed since readiness check (${CONFIG_PATH} on origin/${base} is not the one that was checked): run "deliver readiness" again` };
  const ctx = makeCtx({ root, config, base, git, gh, repo: nameWithOwner });
  const fresh = await runChecks(ctx, { only: ['C1', 'C2', 'C4', 'C5'] });
  const freshIds = new Set(fresh.map((r) => r.id));
  const merged = [...doc.results.filter((r) => !freshIds.has(r.id)), ...fresh];
  const level = Math.min(computeLevel(merged, levelOpts(config)), doc.level); // the re-run can only lower the stored level, never raise it
  if (level < min) {
    const st = new Map(merged.map((r) => [r.id, r]));
    const fixes = ALL_CHECKS.filter((c) => needsFix(c, st)).map((c) => fixItem(c.id, st.get(c.id)));
    return { refuse: `readiness level ${level} is below the required ${min}; fix these and run "deliver readiness" again:${fixList(fixes)}` };
  }
  return { level };
}

// sha256 of the raw bytes of the config file on origin/<base> (null when absent); shared by `readiness` and the init gate.
function baseConfigHash(base) {
  const shown = spawnSync('git', ['show', `${OR(base)}:${CONFIG_PATH}`], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  return shown.status === 0 ? `sha256:${crypto.createHash('sha256').update(shown.stdout).digest('hex')}` : null;
}

// The policy in force is the config committed on origin/<base> right now, never the queue's copy (the builder can edit that).
// Read through gitSafe (GIT_* scrubbed, GIT_NO_REPLACE_OBJECTS, neutralising -c flags, raw exit codes): a planted refs/replace/* or
// repo config in this checkout cannot swap the blob that decides verification.required. Only rev-parse / ls-tree / cat-file run here,
// none of which runs a config-defined program, so the per-call config listing is skipped (verified: true) for interactive checkouts.
// `at`: read from this commit (merge passes the sha it just fetched) instead of the local tracking ref.
const og = (...a) => { try { return gitSafeOpts(root, a, { verified: true }); } catch { return { code: 1, out: '', err: '' }; } };
function baseConfigNow(base, at = OR(base)) {
  // Fail closed: a ref that does not resolve is not "no config". Defaults apply only when the ref resolves and the file is genuinely absent.
  if (og('rev-parse', '--verify', '--quiet', `${at}^{commit}`).code !== 0) return null;
  // "Absent" only when ls-tree succeeds and lists nothing; any other failure, or anything but a regular file, is unreadable (null).
  const t = og('ls-tree', '--full-tree', '-z', at, '--', CONFIG_PATH);
  if (t.code !== 0) return null;
  if (t.out === '') return parseConfig(undefined).config;
  const m = /^100(?:644|755) blob ([0-9a-f]{40,64})\t/.exec(t.out);
  if (!m) return null;
  const s = og('cat-file', 'blob', m[1]);
  if (s.code !== 0 || s.out.length > 1024 * 1024) return null;
  try { const pr = parseConfig(JSON.parse(s.out)); return pr.errors.length ? null : pr.config; } catch { return null; }
}

// Plan entries (order, features) for ids that are not queued: not ready, already delivered, or cut by --only/--limit. Ignored, and said so.
function planNotQueued(plan, features, have = new Set()) {
  if (!plan) return [];
  const live = [...new Set([...plan.order, ...plan.features.keys()])].filter((id) => have.has(id));
  const lw = live.length ? [`the build plan names ${live.slice(0, 6).join(', ')}, already in the run: --append orders new specs only, so its entry for ${live.length > 1 ? 'them is' : 'it is'} ignored (a hold needs a new run)`] : [];
  const queued = new Set(features.map((x) => x.id));
  const idle = [...new Set([...plan.order, ...plan.features.keys()])].filter((id) => !queued.has(id) && !have.has(id));
  return lw.concat(idle.length ? [`the build plan names ${idle.slice(0, 6).join(', ')}${idle.length > 6 ? `, +${idle.length - 6} more` : ''}, which ${idle.length > 1 ? 'are' : 'is'} not queued (not ready, already delivered, or cut by --only or --limit): ignored`] : []);
}

C.init = async () => {
  if (opt.append && !fs.existsSync(file)) die('--append adds to a run in progress; there is none here, use init');
  if (opt.append && (opt.merge || opt.checks || opt['no-ci'] || opt['merge-t3'])) die('--append keeps the rules of the run in progress; --merge, --checks, --no-ci and --merge-t3 only apply to a new run');
  if (fs.existsSync(file) && !opt.append) { const q = load(); {
    const open = q.features.filter((f) => !['merged', 'skipped'].includes(f.state));
    if (open.length) die(`a run is in progress (${open.slice(0, 6).map((f) => `${f.id}:${f.state}`).join(', ')}${open.length > 6 ? `, +${open.length - 6} more` : ''}); use status or next, or reset --yes to discard its state (merged PRs stay merged)`);
  } }
  const top = git('rev-parse', '--show-toplevel');
  if (top.code !== 0) die('not a git repository');
  if (fs.realpathSync(top.out) !== fs.realpathSync(root)) die(`run from the repository root (${top.out}); --dir points at a subfolder`);
  const raw = readConfigFile();
  if (!clean()) die(`${notClean()}; commit or stash your changes first`);
  const { config, errors } = parseConfig(raw);
  if (errors.length) die(`${CONFIG_PATH}: ${errors.join('; ')}`);
  useAccount(config.github.account, config.github.host);
  const rv = gh('repo', 'view', '--json', 'nameWithOwner,defaultBranchRef,viewerPermission');
  if (rv.code !== 0) die(`gh repo view (is gh installed and logged in, and is there a GitHub remote?) failed: ${(rv.err || rv.out).split('\n')[0].slice(0, 200)}${config.github.account ? '' : accountHint(config.github.host)}`);
  let repo; try { repo = JSON.parse(rv.out); } catch { die('gh repo view: gh returned no JSON'); }
  factoryGuard(repo.nameWithOwner);
  if (!['WRITE', 'MAINTAIN', 'ADMIN'].includes(repo.viewerPermission)) die(`the GitHub account in use has "${repo.viewerPermission}" permission on ${repo.nameWithOwner}; it needs WRITE or higher${config.github.account ? '' : accountHint(config.github.host) || ' (set github.account in the config if gh has several accounts)'}`);
  const url = git('config', '--get', 'remote.origin.url').out;
  const originHost = remoteHost(url);
  if (originHost !== config.github.host.toLowerCase()) die(`git's origin points at host "${originHost ? flat(originHost, 60) : shownUrl(url)}" but github.host is "${config.github.host}": set github.host in the config (for GitHub Enterprise) or fix the remote`);
  const origin = url.toLowerCase().replace(/\.git$/, '');
  if (!origin.endsWith(`/${repo.nameWithOwner.toLowerCase()}`) && !origin.endsWith(`:${repo.nameWithOwner.toLowerCase()}`)) die(`git's origin (${shownUrl(origin)}) is not the repository gh targets (${repo.nameWithOwner}); fix it, for example with "gh repo set-default"`);
  const base = opt.base || config.base || repo.defaultBranchRef?.name;
  if (!validRef(base)) die('could not determine a valid base branch; set "base" in the config or pass --base');
  // A build plan (see references/build-plan.md): an order, extra dependencies, person-review holds and notes. It cannot name a config key.
  let plan = null; let planInfo = null;
  if (Object.hasOwn(opt, 'plan')) {
    if (typeof opt.plan !== 'string' || !opt.plan) die('--plan needs a file');
    const pf = path.resolve(root, opt.plan);
    let st; try { st = fs.lstatSync(pf); } catch { die(`plan ${opt.plan} not found`); }
    if (!st.isFile()) die(`plan ${opt.plan} is not a regular file (a symlink is refused)`);
    const rr = fs.realpathSync(root);
    if (!(fs.realpathSync(pf) + path.sep).startsWith(rr + path.sep)) die('--plan must be inside the repository');
    // Open without following a link or blocking on a pipe, then judge the file that was opened (a swap after the lstat cannot matter).
    let text;
    try {
      const fd = fs.openSync(pf, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
      try {
        const fst = fs.fstatSync(fd);
        if (!fst.isFile()) die(`plan ${opt.plan} is not a regular file`);
        if (fst.size > MAX_PLAN_BYTES) die(`plan ${opt.plan} is over ${MAX_PLAN_BYTES / 1024} KiB`);
        const buf = Buffer.alloc(MAX_PLAN_BYTES + 1); const n = fs.readSync(fd, buf, 0, buf.length, 0);
        if (n > MAX_PLAN_BYTES) die(`plan ${opt.plan} is over ${MAX_PLAN_BYTES / 1024} KiB`);
        text = buf.toString('utf8', 0, n);
      } finally { fs.closeSync(fd); }
    } catch (e) { if (e.code) die(`plan ${opt.plan} cannot be read (${e.code})`); throw e; }
    const r = parsePlan(text);
    if (r.errors.length) die(`plan ${opt.plan}: ${r.errors.slice(0, 5).join('; ')}${r.errors.length > 5 ? `; +${r.errors.length - 5} more` : ''}`);
    plan = r.plan;
    planInfo = { file: path.relative(root, pf), sha: crypto.createHash('sha256').update(text).digest('hex').slice(0, 12) };
  }
  must(gitNet('fetch', 'origin'), 'git fetch');
  const def = repo.defaultBranchRef?.name;
  if (!opt.base && base !== def && !isProtectedBranch(base, LONG_LIVED)) {
    let onDefault; try { onDefault = JSON.parse(git('show', `${OR(def)}:${CONFIG_PATH}`).out).base; } catch { onDefault = undefined; }
    if (onDefault !== base) die(`the base "${flat(base, 60)}" comes from this checkout's config only: pass --base ${flat(base, 60)} if that is the branch you mean`);
  }
  if (gitNet('ls-remote', '--exit-code', '--heads', 'origin', base).code !== 0) die(`the base branch "${base}" does not exist on origin`);
  // The policy in force must be the one on the base branch (reviewed and merged there), not a local edit.
  const onBase = git('show', `${OR(base)}:${CONFIG_PATH}`);
  if (raw === undefined && onBase.code === 0) die(`origin/${base} has ${CONFIG_PATH} but this checkout does not: update your checkout first`);
  if (raw !== undefined) {
    let theirs; try { theirs = JSON.parse(onBase.out); } catch { /* handled below */ }
    if (onBase.code !== 0 || JSON.stringify(theirs) !== JSON.stringify(raw)) die(`${CONFIG_PATH} differs from the copy on origin/${base}: merge the config to ${base} first so the rules in force are the reviewed ones`);
  }
  if (opt.merge && !flat(opt.note)) die('--merge needs --note "<the user\'s own words authorising merges>"');
  const protectedBase = isProtectedBranch(base, config.protected_branches);
  // An explicit autonomy.level L0 means "never merge": --merge cannot override it. Legacy pr-only configs (no autonomy key) still honour --merge.
  const mergeIgnored = !!opt.merge && config.autonomy.explicit && config.autonomy.level === 'L0';
  const wantsMerge = (!!opt.merge && !mergeIgnored) || config.merge.mode === 'squash';
  const featuresDir = path.resolve(root, opt['features-dir'] || config.features_dir);
  if (!(featuresDir + path.sep).startsWith(fs.realpathSync(root) + path.sep) && !(featuresDir + path.sep).startsWith(root + path.sep)) die('--features-dir must be inside the repository');
  const only = parseList(opt.only);
  for (const id of only) if (!FEATURE_ID.test(id)) die(`--only has invalid id "${id}"`);
  let features;
  const cur = opt.append ? load() : null;
  const onBaseSame = (x) => { const r = git('show', `${OR(base)}:${path.relative(root, x.file)}`); return r.code === 0 && r.out.replace(/\r\n/g, '\n').trim() === fs.readFileSync(x.file, 'utf8').replace(/\r\n/g, '\n').trim(); };
  try {
    let specs = discover(featuresDir);
    // An appended spec may depend on a feature this run already merged: its spec still says ready, so count it as done.
    if (cur) { const done = new Set(cur.features.filter((x) => x.state === 'merged').map((x) => x.id)); specs = specs.map((x) => (done.has(x.id) ? { ...x, status: 'implemented', delivery: 'complete' } : x)); }
    if (plan) { const known = new Set(specs.map((x) => x.id)); const bad = planIds(plan).filter((id) => !known.has(id)); if (bad.length) throw new Error(`the build plan names ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? ', ...' : ''}, which ${bad.length > 1 ? 'are' : 'is'} not in the features directory`); }
    features = buildQueue(specs, { only, plan, limit: cur ? 0 : (opt.limit ? Number(opt.limit) : 0) }); // with --append the limit applies to the new specs below
  } catch (e) { die(e.message); }
  // Phase 4: how many criteria each queued spec has (AC, EC and ER rows), for the efficiency report. An unreadable or unparsable spec gives null.
  for (const f of features) {
    try { const c = extractCriteria(fs.readFileSync(f.file, 'utf8')); f.criteria_count = c.ac.length + c.ec.length + c.er.length; } catch { f.criteria_count = null; }
  }
  if (opt.append) {
    // The run's rules (merge mode, checks, limits, policy snapshot) stay as they were. Only specs that are not in the queue yet are added, in
    // dependency order after the existing ones; a dependency on a feature already in the queue is satisfied by that feature.
    if (cur.base !== base) die(`the run in progress targets "${cur.base}", not "${base}": --append cannot change the base`);
    const have = new Set(cur.features.map((x) => x.id));
    // Only specs that are on the base branch: during a run the checkout is usually a builder's branch.
    let fresh = features.filter((x) => !have.has(x.id));
    const offBase = fresh.filter((x) => !onBaseSame(x)).map((x) => x.id);
    // A new spec that depends on one left out goes with it: the queue ignores a dependency it does not hold.
    const left = new Set(offBase);
    for (let grew = true; grew;) { grew = false; for (const x of fresh) if (!left.has(x.id) && x.deps.some((d) => left.has(d))) { left.add(x.id); grew = true; } }
    const waiting = fresh.filter((x) => left.has(x.id) && !offBase.includes(x.id)).map((x) => x.id);
    fresh = fresh.filter((x) => !left.has(x.id));
    const offNote = [
      ...(offBase.length ? [`not added, the spec is not the one on origin/${base}: ${offBase.slice(0, 5).join(', ')}`] : []),
      ...(waiting.length ? [`not added, they depend on a spec left out: ${waiting.slice(0, 5).join(', ')}`] : []),
    ];
    if (opt.limit) fresh = fresh.slice(0, Number(opt.limit));
    const view = fresh.map((x) => ({ id: x.id, title: x.title, deps: x.deps, ...(x.plan_hold ? { hold: x.plan_hold } : {}), ...(x.parts_total ? { prs: x.parts_total } : {}) }));
    if (!fresh.length) { const pw = [...offNote, ...planNotQueued(plan, features, have)]; return emit({ appended: [], ...(pw.length ? { warnings: pw } : {}), note: 'no ready spec that is not already in the queue', summary: counts(cur) }); }
    if (opt['dry-run']) return emit({ dry_run: true, would_append: view });
    const dead = fresh.map((x) => [x, x.deps.map((d) => cur.features.find((y) => y.id === d)).find((d) => d && ['blocked', 'skipped'].includes(d.state))]).filter(([, d]) => d);
    cur.features.push(...fresh);
    if (planInfo) cur.plan = planInfo;
    save(cur);
    extra.count = fresh.length;
    const warns = [...offNote, ...planNotQueued(plan, features, have), ...dead.map(([x, d]) => `${x.id} depends on ${d.id}, which is ${d.state}: it is skipped on the next "next" until ${d.id} is merged or revived`)];
    return emit({ appended: view, ...(planInfo ? { plan: planInfo } : {}), ...(warns.length ? { warnings: warns } : {}), note: 'the run keeps its original rules (hold_paths, local_checks, limits); to change them, finish the run and init again', summary: counts(cur) });
  }
  const num = (v, d, lo, hi) => { const n = v === undefined ? d : Number(v); if (!Number.isInteger(n) || n < lo || n > hi) die(`value ${JSON.stringify(v)} must be an integer ${lo}-${hi}`); return n; };
  config.base = base;
  const q = {
    version: 3, created: new Date().toISOString(), repo: repo.nameWithOwner, base, features_dir: path.relative(root, featuresDir) || '.',
    protected_base: protectedBase, merge: wantsMerge && !protectedBase, merge_mode: wantsMerge ? 'squash' : 'pr-only',
    no_ci: !!opt['no-ci'] || config.checks.allow_without_ci, merge_t3: !!opt['merge-t3'] || config.merge.allow_tier3,
    checks: opt.checks ? parseList(opt.checks) : config.checks.required,
    authorised_by: wantsMerge ? (opt.merge && !mergeIgnored ? flat(opt.note, 300) : `project config ${CONFIG_PATH}`) : null,
    max_fix_rounds: num(opt['max-fix-rounds'], config.limits.max_fix_rounds, 0, 5), max_failures: num(opt['max-failures'], config.limits.max_failures, 1, 10), ci_budget_s: num(opt['ci-budget'], config.limits.ci_budget_s, 1, 86400),
    // stored in the committed shape (parseConfig re-validates it on every load): autonomy appears only when the config wrote it
    policy: { ...config, autonomy: config.autonomy.explicit ? { level: config.autonomy.level } : undefined }, features, ...(planInfo ? { plan: planInfo } : {}),
    run_id: `${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}-${crypto.randomBytes(3).toString('hex')}`, // one id per init: records of separate runs never share a (run, feature) key
  };
  const summary = { base, repo: q.repo, account: config.github.account || '(gh default)', merge: q.merge, protected_base: protectedBase, no_ci: q.no_ci, checks: q.checks, ignored_checks: config.checks.ignored, local_checks: config.local_checks.map((c) => c.name), hold_paths: config.hold_paths, review: config.review.required || config.review.hold_mode === 'review' ? { required: config.review.required, max_rounds: config.review.max_rounds, hold_mode: config.review.hold_mode, human_paths: config.review.human_paths } : { required: false }, git_auth: /^https:/i.test(url) ? 'https (uses the configured account)' : 'ssh/other (git uses your own key; the account setting applies to gh only)' };
  const warnings = [...planNotQueued(plan, features)];
  if (planInfo) summary.plan = planInfo;
  if (mergeIgnored) warnings.push(`--merge ignored: ${CONFIG_PATH} sets autonomy.level "L0" (PRs only); set autonomy.level "L1" in the config and merge it to ${base} to allow merging`);
  if (protectedBase) warnings.push(`"${base}" matches protected_branches: PRs will be opened and checked but this skill will never merge into it`);
  if (!q.merge && !protectedBase) warnings.push('merging is off for this run (config merge.mode is "pr-only" and --merge was not given)');
  // Project profile drift (spec: warn, never block): one warning at most, and nothing here can stop init.
  try {
    const d = driftCheck({ git: og, base, root });
    const w = driftWarning(d) ?? (d.problems.length ? `project profile drift could not be checked (${flat(d.problems[0], 160)}); run adopt --check` : null); // a profile-less read problem
    if (w) warnings.push(w);
  } catch { warnings.push('project profile drift could not be checked; run adopt --check'); }
  if (q.merge && config.readiness) {
    const g = await readinessGate(config, repo.nameWithOwner, base);
    if (g.refuse) die(g.refuse);
    q.readiness_level = g.level;
  } else {
    q.readiness_level = null;
    const stored = readJson(path.join(factoryHome(), 'readiness', `${repoKey(repo.nameWithOwner)}.json`));
    if (stored && Number.isInteger(stored.level) && stored.level < 3) warnings.push(`stored readiness level is ${stored.level} (below 3); run "deliver readiness" to see the fix list`);
  }
  // Phase 4: advisory token estimate from the driver's own records (never <root>/.skill-runs); it never fails the dry run.
  let est;
  if (opt['dry-run']) {
    try {
      const budget = config.budgets.feature.tokens;
      const key = repoKey(repo.nameWithOwner);
      const rd = /^[A-Za-z0-9._-]+$/.test(key) && !key.startsWith('.') ? readDriverRecords(path.join(factoryHome(), 'records', `${key}.jsonl`)) : { records: [], problem: 'the repository name cannot be used as a records file name' };
      est = tokenEstimate(rd.records, features.map((f) => ({ id: flat(f.id, 80), criteria_count: f.criteria_count ?? null })), budget);
      if (rd.problem) est.note = `no estimate: ${rd.problem}`;
      for (const id of est.over_budget) {
        const x = est.features.find((y) => y.id === id);
        warnings.push(`estimate: ${id} may exceed the feature budget of ${budget} tokens: builder p90 ${x.builder_p90} (total p90 ${x.p90}, evaluator and author tokens included in the total only) over ${x.n} verified feature${x.n === 1 ? '' : 's'}${x.fallback ? ', any size' : ' of this size'}${x.n < 10 ? `; with fewer than 10 the p90 is the maximum of ${x.n}` : ''}; advisory only`);
      }
    } catch { est = { note: 'no estimate: the estimate could not be computed' }; }
  }
  if (opt['dry-run'] || !features.length) return emit({ dry_run: !!opt['dry-run'], ...summary, warnings, ...(est ? { estimate: est } : {}), queue: features.map((f) => ({ id: f.id, title: f.title, deps: f.deps, ...(f.plan_hold ? { hold: f.plan_hold } : {}), ...(f.parts_total ? { prs: f.parts_total } : {}) })), note: features.length ? 'nothing written' : 'no feature with status: ready (and not already delivered) in the features directory' });
  save(q);
  const ex = git('rev-parse', '--git-path', 'info/exclude').out;
  if (ex) { const ep = path.resolve(root, ex); const cur = fs.existsSync(ep) ? fs.readFileSync(ep, 'utf8') : ''; const add = ['.delivery/', '.implementation/'].filter((l) => !cur.split('\n').includes(l)); if (add.length) { fs.mkdirSync(path.dirname(ep), { recursive: true }); fs.appendFileSync(ep, `${cur && !cur.endsWith('\n') ? '\n' : ''}${add.join('\n')}\n`); } }
  extra.count = features.length;
  emit({ initialised: true, ...summary, warnings, queue: features.map((f) => ({ id: f.id, title: f.title, deps: f.deps, ...(f.plan_hold ? { hold: f.plan_hold } : {}), ...(f.parts_total ? { prs: f.parts_total } : {}) })) });
};


const HELPER_VERSION = '0.2.0'; // 0.2.0: C11-C14 (app.services); a stored result from before is not accepted for a services config
C.readiness = async () => {
  if (opt.config !== undefined) {
    if (typeof opt.config !== 'string' || !opt.config) die('--config needs a draft file');
    let draft;
    try {
      const st = fs.lstatSync(opt.config);
      if (!st.isFile()) die(`draft ${opt.config} is not a regular file (a symlink is refused)`);
      if (st.size > 65536) die(`draft ${opt.config} is over 64 KiB`);
      draft = JSON.parse(fs.readFileSync(opt.config, 'utf8'));
    } catch (e) { die(`cannot read draft ${opt.config}: ${flat(e.message, 160)}`); }
    const base = opt.base || (draft && typeof draft === 'object' && validRef(draft.base) ? draft.base : 'main');
    if (!validRef(base)) die('--base is not a valid branch name');
    // A clean draft picks the gh login (and host) exactly as the full readiness run does; an invalid one leaves gh on its default.
    const pd = draft && typeof draft === 'object' && !Array.isArray(draft) ? parseConfig(draft) : null;
    const accountError = pd && !pd.errors.length ? useAccount(pd.config.github.account, pd.config.github.host, { soft: true }) : undefined;
    const ctx = makeCtx({ root, config: null, base, git, gh, accountError });
    ctx.draft = draft;
    const out = await staticReadiness(ctx);
    if (opt.json) emit(out);
    else {
      console.log(`static readiness for ${opt.config} (level ${out.level}: the command checks have not run)`);
      for (const r of out.results) console.log(`  ${r.id} ${r.status}${r.reason ? `: ${flat(r.reason, 160)}` : ''}`);
      console.log(`  pending (run commands): ${out.dynamicPending.join(', ')}`);
      for (const b of out.blockers) console.log(`  blocker: ${flat(b, 200)}`);
    }
    return;
  }
  const top = git('rev-parse', '--show-toplevel');
  if (top.code !== 0) die('not a git repository');
  if (fs.realpathSync(top.out) !== fs.realpathSync(root)) die(`run from the repository root (${top.out}); --dir points at a subfolder`);
  const repeat = opt.repeat === undefined ? 1 : Number(opt.repeat);
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > 5) die('--repeat must be an integer 1-5');
  let raw;
  const p = path.join(root, CONFIG_PATH);
  if (fs.existsSync(p)) { try { raw = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { raw = undefined; } }
  let parsed = parseConfig(raw);
  if (parsed.errors.length) parsed = parseConfig(undefined); // C1 reports the errors; the other checks run on defaults
  const config = parsed.config;
  // The working-copy config is untrusted: it is used only to pick credentials for the fetch below.
  let accountError = useAccount(config.github.account, config.github.host, { soft: true }); // C2 reports it; the run continues on gh's default login
  const repo = ghJson(['repo', 'view', '--json', 'nameWithOwner,defaultBranchRef'], 'gh repo view (is gh installed and logged in, and is there a GitHub remote?)');
  factoryGuard(repo.nameWithOwner);
  must(gitNet('fetch', 'origin'), 'git fetch');
  const committedConfig = (ref) => {
    const s = git('show', `${OR(ref)}:${CONFIG_PATH}`);
    if (s.code !== 0) return null;
    try { const pr = parseConfig(JSON.parse(s.out)); return pr.errors.length ? null : pr.config; } catch { return null; } // C1 reports it
  };
  // The base comes from the person (--base) or from the config committed on the default branch, never from the working copy:
  // otherwise an unreviewed edit could point readiness at any branch on origin and run that branch's commands.
  const def = repo.defaultBranchRef?.name;
  const defConfig = validRef(def) ? committedConfig(def) : null;
  const base = opt.base || defConfig?.base || def;
  if (!validRef(base)) die('could not determine a valid base branch; set "base" in the config on the default branch or pass --base');
  const sha = git('rev-parse', '--verify', `${OR(base)}^{commit}`);
  if (sha.code !== 0 || !SHA.test(sha.out)) die(`cannot resolve origin/${base}`);
  const configHash = baseConfigHash(base);
  // Commands (tests, app, seed) and every other setting come only from the reviewed copy on origin/<base>.
  // C1 still compares the working copy with it and fails when they differ.
  const reviewed = committedConfig(base);
  const runConfig = reviewed || parseConfig(undefined).config;
  if ((runConfig.github.account || null) !== (config.github.account || null) || runConfig.github.host !== config.github.host) {
    GH_ENV = {}; GH_HOSTNAME = null; // drop the bootstrap credentials; use the reviewed account (or gh's default)
    accountError = useAccount(runConfig.github.account, runConfig.github.host, { soft: true });
  }
  const ctx = makeCtx({ root, config: runConfig, base, git, gh, repo: repo.nameWithOwner, accountError });
  // With app.services the scratch containers of C12 and C14 carry a run id. A lock of its own (`<repo key>-readiness`, never the
  // repository's driver lock) records each id BEFORE its containers start (R14), so a factory driver's startup sweep spares them.
  let rlock = null;
  if (runConfig.app.services) {
    try { rlock = acquire(`${repoKey(repo.nameWithOwner)}-readiness`, { home: factoryHome() }); } catch (e) { die(`cannot take the readiness lock (is another "deliver readiness" running for this repository?): ${flat(e.message, 160)}`); }
    ctx.recordRunId = (id) => rlock.recordRunId(id);
  }
  let results;
  try {
    results = await runChecks(ctx);
    for (let i = 1; i < repeat; i++) {
      const again = new Map((await runChecks(ctx)).map((r) => [r.id, r]));
      results = results.map((r) => (again.get(r.id)?.status === r.status ? r : { ...r, status: 'unstable', reason: `status differed between repeated runs (${r.status} then ${again.get(r.id)?.status}): ${r.reason}` }));
    }
  } finally { rlock?.release(); }
  const level = computeLevel(results, levelOpts(runConfig));
  const status = new Map(results.map((r) => [r.id, r]));
  const fixes = ALL_CHECKS.filter((c) => needsFix(c, status)).map((c) => fixItem(c.id, status.get(c.id)));
  const doc = { helper_version: HELPER_VERSION, base, base_sha: sha.out, config_hash: configHash, level, results, fixes, at: new Date().toISOString() };
  const where = path.join(factoryHome(), 'readiness', `${repoKey(repo.nameWithOwner)}.json`);
  writeJsonAtomic(where, doc);
  const min = runConfig.readiness?.min_level ?? 1;
  extra.level = level;
  if (opt.json) emit({ ...doc, file: where, min_level: min });
  else {
    console.log(`readiness level ${level} (required ${min}) for ${repo.nameWithOwner} at ${base} ${sha.out.slice(0, 8)}`);
    for (const r of results) console.log(`  ${r.id} ${r.status}${r.reason ? `: ${flat(r.reason, 160)}` : ''}`);
    console.log(`${fixes.length} fix item${fixes.length === 1 ? '' : 's'}; saved to ${where}`);
  }
  if (level < min) process.exitCode = 2;
};

// Pulls the images named in app.services of the config committed on origin/<base> (never the working copy: the policy in force
// is the reviewed one), verifies each pulled digest, and prints what was pulled or already present. Not a read-only command, so
// factoryGuard applies (refused while a factory run holds the repository); it takes no run lock and writes no state.
C.prepare = async () => {
  const top = git('rev-parse', '--show-toplevel');
  if (top.code !== 0) die('not a git repository');
  if (fs.realpathSync(top.out) !== fs.realpathSync(root)) die(`run from the repository root (${top.out}); --dir points at a subfolder`);
  let raw;
  const p = path.join(root, CONFIG_PATH);
  if (fs.existsSync(p)) { try { raw = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { raw = undefined; } }
  let boot = parseConfig(raw);
  if (boot.errors.length) boot = parseConfig(undefined);
  useAccount(boot.config.github.account, boot.config.github.host); // only picks credentials for the fetch; the policy comes from origin
  const repo = ghJson(['repo', 'view', '--json', 'nameWithOwner,defaultBranchRef'], 'gh repo view (is gh installed and logged in, and is there a GitHub remote?)');
  factoryGuard(repo.nameWithOwner);
  must(gitNet('fetch', 'origin'), 'git fetch');
  const def = repo.defaultBranchRef?.name;
  const defConfig = validRef(def) ? baseConfigNow(def) : null;
  const base = opt.base || defConfig?.base || def;
  if (!validRef(base)) die('could not determine a valid base branch; set "base" in the config on the default branch or pass --base');
  const config = baseConfigNow(base);
  if (!config) die(`${CONFIG_PATH} on origin/${base} is unreadable or invalid (run "deliver config" to see why)`);
  if (!config.app.services) { console.error(`nothing to prepare: ${CONFIG_PATH} on origin/${base} has no app.services`); process.exitCode = 2; return; }
  const ver = await dockerCli(['version', '--format', '{{.Server.Version}}'], { timeoutMs: 20_000 });
  if (ver.code !== 0) { console.error(`the Docker daemon is not reachable (${flat(ver.stderr || ver.stdout, 160)}); start Docker (Docker Desktop or the docker service) and run "deliver prepare" again`); process.exitCode = 2; return; }
  try {
    const r = await prepareImages({ config, docker: (a, o) => dockerCli(a, { timeoutMs: 15 * 60_000, ...o }) });
    for (const i of r.present) console.log(`present ${i}`);
    for (const i of r.pulled) console.log(`pulled  ${i}`);
    extra.pulled = r.pulled.length;
  } catch (e) {
    if (!(e instanceof InfraFault)) throw e;
    console.error(`prepare failed: ${flat(e.message, 400)}`); process.exitCode = 2;
  }
};

// The implementer installed beside this skill. A machine can hold an older copy under the same name (a global install), so a sub-agent
// is given this path instead of the name. Beside the path this was started from first: import.meta.url follows a symlinked skill folder.
function implementerSkill() {
  const p = [process.argv[1], fileURLToPath(import.meta.url)].map((x) => path.resolve(path.dirname(x), '..', '..', '..', 'implementer', 'SKILL.md')).find((x) => fs.existsSync(x));
  return p ? { implementer: p } : {};
}

C.next = () => {
  const q = load();
  refresh(q);
  const stop = runStop(q);
  const before = new Map(q.features.map((x) => [x.id, x.state]));
  const { item: f, resume } = pickNext(q);
  for (const x of q.features) if (before.get(x.id) !== x.state) note(x); // dependency skips are made inside queue.mjs
  save(q);
  if (f && resume) { extra.feature = f.id; return emit({ resume: true, feature: pub(f), base: q.base, ...implementerSkill() }); }
  if (stop || !f) {
    const w = waiting(q);
    const reason = stop || (w.length ? `waiting for a person: ${w.length} feature(s) wait on a held feature; merge or release it (or skip it, which skips them), then run next again` : 'queue finished');
    return emit({ done: true, reason, ...(w.length ? { waiting: w } : {}), summary: counts(q), ...lessonsPart(q.repo) });
  }
  if (!clean()) die(`${notClean()}; resolve it before starting the next feature`);
  must(gitNet('fetch', 'origin'), 'git fetch');
  // Start from origin/<base>, detached: the local base branch is never checked out or moved, so it may be checked out in another
  // worktree (the usual setup) or have diverged, and neither stops the run.
  must(git('checkout', '--detach', '--no-overwrite-ignore', OR(q.base)), `git checkout --detach origin/${q.base}`);
  let branch = `${q.policy.branch_prefix}${f.id.toLowerCase()}-${slugify(f.title)}`;
  const refOk = (r) => git('rev-parse', '--verify', '--quiet', r).code === 0;
  const remoteHas = (b) => refOk(`refs/remotes/origin/${b}`);
  const here = git('rev-parse', 'HEAD').out;
  let reuse = false;
  if (refOk(`refs/heads/${branch}`)) {
    // A crash between creating the branch and saving state leaves a branch at the base tip: reuse it. Anything else is earlier work.
    // With an open PR from it, that work is live: stop. Otherwise (the PR was closed, or none was ever opened) the commits are kept
    // under a new name (never deleted) and the feature starts clean from the base.
    const tip = git('rev-parse', `refs/heads/${branch}`).out;
    if (tip === here && !remoteHas(branch)) reuse = true;
    else {
      const open = ghJson(['pr', 'list', '--head', branch, '--state', 'open', '--json', 'number,url,isCrossRepository'], 'gh pr list').filter((p) => !p.isCrossRepository);
      if (open.length) die(`branch ${branch} already exists locally with other commits and has an open PR (#${open[0].number}); merge or close it, or skip ${f.id}, then run next again`);
      const kept = `${branch}-old-${tip.slice(0, 7)}`;
      must(git('branch', '-m', branch, kept), `git branch -m ${branch} ${kept}`);
      f.note = `kept earlier commits of ${branch} as ${kept}`;
    }
  }
  if (!reuse && remoteHas(branch)) {
    // The remote still holds the earlier branch (a closed PR leaves it): a fresh branch of the same name would be rejected as a
    // non-fast-forward push. Use the next free name; a branch of that name left at the base tip by a crash is reused.
    let pick = null;
    for (let n = 2; n <= 9 && !pick; n++) {
      const cand = `${branch}-${n}`;
      if (refOk(`refs/heads/${cand}`)) { if (git('rev-parse', `refs/heads/${cand}`).out === here && !remoteHas(cand)) { pick = cand; reuse = true; } } else if (!remoteHas(cand)) pick = cand;
    }
    if (!pick) die(`branch ${branch} and its -2 to -9 variants already exist on origin; delete the stale remote branches, then run next again`);
    f.note = `${f.note ? `${f.note}; ` : ''}origin already had ${branch}, so this run uses ${pick}`;
    branch = pick;
  }
  if (reuse) must(git('checkout', '--no-overwrite-ignore', branch), 'git checkout'); else must(git('checkout', '-b', branch), 'git checkout -b');
  f.branch = branch;
  f.base_sha = git('rev-parse', 'HEAD').out;
  f.ts_start ||= new Date().toISOString();
  transition(f, 'building');
  save(q);
  extra.feature = f.id;
  emit({ resume: false, feature: pub(f), base: q.base, ledger_name: f.id.toLowerCase(), ...implementerSkill(), guidance: q.policy.implementer_notes || undefined, local_checks: q.policy.local_checks.map((c) => c.name) });
};

const RANK = { T0: 0, T1: 1, T2: 2, T3: 3 };
// Project-defined checks the orchestrator runs itself (argv, no shell), so "tests passed" does not rest on the implementer's word.
// Fills f.local and returns the failing ones. Used by built and by adopt-pr.
function runLocalChecks(q, f) {
  const failing = [];
  f.local = [];
  delete f.known_note;
  for (const c of q.policy.local_checks) {
    const exec = () => spawnSync(c.command[0], c.command.slice(1), { cwd: root, encoding: 'utf8', timeout: c.timeout_s * 1000, maxBuffer: 16 * 1024 * 1024 });
    let r = exec();
    let ok = r.status === 0 && !r.error;
    // An advisory check is the project saying "CI is the gate for this one" (a suite that cannot pass on a loaded laptop, say). It only
    // counts when a CI gate exists (not in a no_ci run). A failure is re-run once on its own: a pass the second time is recorded as flaky.
    const advisory = c.advisory === true && !q.no_ci;
    if (!ok && advisory) {
      r = exec();
      ok = r.status === 0 && !r.error;
      f.local.push({ name: c.name, ok, advisory: true, ...(ok ? { flaky: true } : { failed: flat(`${r.status ?? (r.error?.code || 'error')}`, 20), tail: flat(`${r.stderr || ''} ${r.stdout || ''}`.slice(-600), 300) }) });
      continue;
    }
    // A failure the project has already proven fails on its base (.product/known-failures.json, read from origin/<base>) is not a
    // reason to stop, but only if every failing line of this run is one that entry lists; a new failure in the same check still blocks.
    // Only an ordinary non-zero exit can be a known failure: a timeout, a signal or an overflowed buffer may print a listed line and
    // still be something else, so those always block.
    let known = null;
    if (!ok && typeof r.status === 'number' && !r.error && !r.signal) {
      const j = knownFailure(q, f, c.name, `${r.stdout || ''}\n${r.stderr || ''}`);
      if (j?.known.length) known = j.known;
      else if (j?.reason) { f.local.push({ name: c.name, ok, known_blocked: flat(j.reason, 160) }); failing.push({ name: c.name, exit: r.status ?? (r.error?.code || 'error'), tail: flat(`${j.reason}. ${r.stderr || ''} ${r.stdout || ''}`.slice(-600), 400) }); continue; }
    }
    const unseen = ok ? registry(q, f).filter((e) => e.check === c.name && e.expires >= new Date().toISOString().slice(0, 10)).map((e) => e.id) : [];
    f.local.push({ name: c.name, ok: ok || !!known, ...(known ? { known } : {}), ...(unseen.length ? { known_unseen: unseen } : {}) });
    if (!ok && !known) failing.push({ name: c.name, exit: r.status ?? (r.error?.code || 'error'), tail: flat(`${r.stderr || ''} ${r.stdout || ''}`.slice(-600), 400) });
  }
  return failing;
}
// The registry from the base branch as of the last fetch. A file that cannot be read as a whole counts as no entries and is said so.
let registryCache = null;
const registry = (q, f) => {
  if (!registryCache || registryCache.base !== q.base) {
    const r = git('show', `${OR(q.base)}:${KNOWN_FAILURES_PATH}`);
    registryCache = { base: q.base, ...(r.code === 0 ? parseRegistry(r.out) : { entries: [], errors: [] }) };
  }
  if (registryCache.errors.length) f.known_note = `known-failures.json on ${q.base} is ignored: ${flat(registryCache.errors.slice(0, 3).join('; '), 200)}`;
  return registryCache.entries;
};
function knownFailure(q, f, check, output) {
  const entries = registry(q, f);
  if (!entries.some((e) => e.check === check)) return null;
  const onBase = (sha) => git('merge-base', '--is-ancestor', sha, OR(q.base)).code === 0;
  return judge(entries, check, failLines(output), new Date().toISOString().slice(0, 10), onBase);
}

// The spec on the feature branch is implementer-written: read without following a link (a committed symlink to /dev/zero or a FIFO
// would hang or exhaust memory), a regular file of at most SPEC_MAX bytes, or refused (nothing changed).
function readSpec(file) {
  const rel = flat(path.relative(root, String(file)), 120);
  let fd;
  try {
    const lst = fs.lstatSync(file);
    if (!lst.isFile()) die(`spec file ${rel} is not a regular file (a symlink or special file is never read)`);
    if (lst.size > SPEC_MAX) die(`spec file ${rel} is larger than ${SPEC_MAX} bytes`);
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
    const st = fs.fstatSync(fd);
    if (!st.isFile() || st.ino !== lst.ino || st.dev !== lst.dev) die(`spec file ${rel} is not a regular file (changed while read)`);
    if (st.size > SPEC_MAX) die(`spec file ${rel} is larger than ${SPEC_MAX} bytes`);
    return fs.readFileSync(fd, 'utf8');
  } catch (e) {
    if (e?.code === 'ELOOP') die(`spec file ${rel} is not a regular file (a symlink or special file is never read)`);
    if (e?.code) die(`spec file ${rel} cannot be read (${e.code})`);
    throw e;
  } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch { /* closed */ } }
}
C.built = () => {
  const q = load(); const f = item(q);
  need(f, 'building', 'built');
  if (branchNow() !== f.branch) die(`expected to be on ${f.branch}, on ${branchNow()}`);
  if (!clean()) die('uncommitted changes remain; commit them (or discard) before reporting built');
  const ahead = Number(git('rev-list', '--count', `${OR(q.base)}..HEAD`).out);
  if (!(ahead >= 1)) { block(q, f, 'no commits on the feature branch'); return outcome({ id: f.id, state: f.state, reason: f.reason }); }
  const delivery = (frontmatter(readSpec(f.file)).delivery || 'none').toLowerCase();
  // Only the last PR of a several-PR feature has to finish the spec; an earlier one may leave it partial.
  if (delivery !== 'complete' && !(hasMoreParts(f) && delivery === 'partial')) { block(q, f, `spec delivery is "${delivery}", not complete${hasMoreParts(f) ? ' or partial' : ''}`); return outcome({ id: f.id, state: f.state, reason: f.reason }); }
  const failing = runLocalChecks(q, f);
  if (failing.length) {
    f.local_attempts = (f.local_attempts || 0) + 1;
    if (f.local_attempts > q.max_fix_rounds + 1) { block(q, f, `local check "${failing[0].name}" still failing after ${f.local_attempts} attempts`); return outcome({ id: f.id, result: 'local_check_failed', state: f.state, reason: f.reason, failing, ...(f.known_note ? { warnings: [f.known_note] } : {}) }); }
    save(q);
    return outcome({ id: f.id, result: 'local_check_failed', state: f.state, failing, attempts: f.local_attempts, next: 'fix the failure, commit, then run built again', ...(f.known_note ? { warnings: [f.known_note] } : {}) });
  }
  // The implementer's ledger can only raise the tier, never lower what the orchestrator was told.
  const ledger = path.join(root, '.implementation', f.id.toLowerCase(), 'tasks.json');
  const tiers = [opt.tier];
  if (fs.existsSync(ledger)) { try { tiers.push(JSON.parse(fs.readFileSync(ledger, 'utf8')).tier); } catch { /* ignore */ } }
  const known = tiers.filter((t) => t in RANK);
  if (!known.length) die('need the implementer tier: pass --tier T0|T1|T2|T3 (or keep the ledger under .implementation/<feature-id>/)');
  f.tier = known.sort((a, b) => RANK[b] - RANK[a])[0];
  f.built_sha = git('rev-parse', 'HEAD').out;
  f.ci_files = ciFiles(q, 'HEAD');
  if (f.state === 'building') transition(f, 'built');
  save(q);
  emit({ id: f.id, state: f.state, tier: f.tier, commits: ahead, sha: f.built_sha, ci_files_touched: f.ci_files, ...(f.local.some((c) => c.advisory || c.known || c.known_unseen || c.known_blocked) ? { local_checks: f.local } : {}), ...(f.known_note ? { warnings: [f.known_note] } : {}) });
};
// -z: NUL-separated, never quoted or escaped, so a path with unusual characters cannot hide from the pattern list. A failing diff holds the merge.
// Files that decide what gets checked: always a person's to merge, whatever hold_paths says.
const PROTECTED_FILES = [CONFIG_PATH, KNOWN_FAILURES_PATH];
// Branch names feature work is not pushed to, so naming one as the base cannot make a branch approve itself.
const LONG_LIVED = [...DEFAULT_PROTECTED, 'dev', 'develop', 'development', 'staging'];
// A pushed workflow can run with the repository's secrets before any merge hold. With an unattended builder, do not push it.
function refusedCiPush(q, f) {
  const bc = baseConfigNow(q.base); // null = unreadable: treat as required
  if (!queueInHome() && bc && !bc.verification.required) return false;
  // NUL-separated: git quotes unusual file names in line output, which would hide them from the pattern.
  const r = spawnSync('git', ['-c', 'core.commitGraph=false', '-c', 'core.quotePath=false', 'diff', '--name-only', '-z', '--no-renames', `${OR(q.base)}...HEAD`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) die('not pushing: the changed files could not be listed');
  const ci = touchesCi(r.stdout.split('\0').filter(Boolean));
  if (!ci.length) return false;
  const reason = `not pushing: the change touches CI files (${flat(ci.slice(0, 3).join(', '), 120)}) and could run with repository secrets; a person reviews and pushes it`;
  block(q, f, reason); outcome({ id: f.id, state: f.state, reason });
  return true;
}
const ciFiles = (q, rev) => {
  const r = spawnSync('git', ['-c', 'core.commitGraph=false', '-c', 'core.quotePath=false', 'diff', '--name-only', '-z', '--no-renames', `${OR(q.base)}...${rev}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return ['(could not list the changed files)'];
  const files = r.stdout.split('\0').filter(Boolean);
  const policy = files.filter((x) => PROTECTED_FILES.includes(x.toLowerCase()) || matchesAny(x, q.policy.hold_paths) || matchesAny(x, q.policy.review?.human_paths ?? [])); // the config itself, and paths the project wants a person to review
  return [...new Set([...touchesCi(files), ...policy])];
};

C.pr = () => {
  const q = load(); const f = item(q);
  need(f, 'built');
  const title = flat(opt.title, 120);
  if (title.length < 5) die('--title is required (5-120 characters)');
  const state = fs.existsSync(dirState) ? fs.realpathSync(dirState) : '';
  const bodyPath = opt['body-file'] && fs.existsSync(path.resolve(root, opt['body-file'])) ? fs.realpathSync(path.resolve(root, opt['body-file'])) : '';
  if (!bodyPath || !state || !bodyPath.startsWith(state + path.sep) || !fs.statSync(bodyPath).isFile() || fs.statSync(bodyPath).size > 60000) die('--body-file must be a file inside .delivery/ (up to 60 KB)');
  if (branchNow() !== f.branch) die(`expected to be on ${f.branch}, on ${branchNow()}`);
  if (git('rev-parse', 'HEAD').out !== f.built_sha) die('the branch has commits after "built" was recorded; run built again so the new commits are checked');
  if (refusedCiPush(q, f)) return undefined;
  // GitHub closes the issue when the PR is merged into the repository's default branch. A split feature closes it with its last part.
  if (f.issue && !hasMoreParts(f)) {
    const text = fs.readFileSync(bodyPath, 'utf8');
    if (!new RegExp(`\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\\s+#${f.issue}\\b`, 'i').test(text)) fs.writeFileSync(bodyPath, `${text.trimEnd()}\n\nCloses #${f.issue}\n`);
  }
  mustPush(gitNet('push', '-u', 'origin', f.branch));
  const open = ghJson(['pr', 'list', '--head', f.branch, '--state', 'open', '--json', 'number,url,isCrossRepository'], 'gh pr list').filter((p) => !p.isCrossRepository);
  let number = open[0]?.number;
  if (!number) {
    const url = must(gh('pr', 'create', '--base', q.base, '--head', f.branch, '--title', title, '--body-file', bodyPath), 'gh pr create');
    number = Number((url.match(/\/pull\/(\d+)/) || [])[1]);
    if (!number) die('gh pr create did not print a pull request URL');
  }
  const v = ghJson(['pr', 'view', String(number), '--json', 'number,url,headRefOid,headRefName,isCrossRepository'], 'gh pr view');
  if (v.isCrossRepository || v.headRefName !== f.branch) die(`PR #${number} is not from ${f.branch} in this repository`);
  f.pr = { number: v.number, url: v.url, head_sha: v.headRefOid };
  transition(f, 'pr_open');
  save(q);
  // An open PR of this branch was found, not created: its text on GitHub is not changed.
  const warnings = open.length && f.issue && !hasMoreParts(f) ? [`PR #${v.number} was already open and its text was not changed: it closes issue #${f.issue} only if it already says so`] : [];
  emit({ id: f.id, state: f.state, pr: f.pr, ...(warnings.length ? { warnings } : {}) });
};

// Everything here only reads: no fetch, no checkout, no write. It answers "will a run start here?" before one is tried.
C.preflight = () => {
  const out = [];
  const top = git('rev-parse', '--show-toplevel');
  if (top.code !== 0) die('not a git repository');
  // Read without die(): a bad config or queue must show up in the report, not end it.
  let rawCfg;
  try { const cp = path.join(root, CONFIG_PATH); rawCfg = fs.existsSync(cp) ? JSON.parse(fs.readFileSync(cp, 'utf8')) : undefined; } catch (e) { out.push(finding('problem', 'config', `${CONFIG_PATH} is not valid JSON: ${flat(e.message, 120)}`, 'fix the file')); }
  if (rawCfg !== undefined && git('ls-files', '--error-unmatch', '--', CONFIG_PATH).code !== 0) out.push(finding('problem', 'config', `${CONFIG_PATH} exists but is not committed`, 'commit it and merge it to the base branch'));
  const { config, errors } = parseConfig(rawCfg);
  if (errors.length) out.push(finding('problem', 'config', `${CONFIG_PATH}: ${flat(errors.join('; '), 300)}`, 'fix the config (deliver config)'));
  const base = opt.base || config.base || null;
  // gh: installed, logged in, and which account can push
  const ver = run('gh', ['--version'], undefined, 15000);
  if (ver.code !== 0) out.push(finding('problem', 'gh', 'gh is not installed or does not run', 'install the GitHub CLI and run "gh auth login"'));
  else {
    const hint = accountHint(config.github.host);
    if (config.github.account) out.push(finding('info', 'gh', `github.account is set to "${flat(config.github.account, 40)}"`));
    else if (hint) out.push(finding(/accounts that can push/.test(hint) ? 'warn' : 'info', 'gh', `no github.account is set${hint}`));
    else out.push(finding('info', 'gh', 'no github.account is set; the gh default account is used'));
  }
  // A token without the workflow permission cannot push a change to a workflow file, and GitHub says so only at the push. SSH pushes do not need it.
  if (ver.code === 0 && isHttps(git('remote', 'get-url', '--push', 'origin').out)) {
    const s = run('gh', ['auth', 'status', '--hostname', config.github.host], undefined, 15000);
    const scopes = tokenScopes(`${s.out}\n${s.err}`, config.github.account);
    let specs = [];
    try { specs = discover(path.resolve(root, opt['features-dir'] || config.features_dir)).filter((x) => x.status === 'ready' && /\.github\/workflows\b/.test(fs.readFileSync(x.file, 'utf8'))).map((x) => x.id); } catch { /* no specs folder yet */ }
    if (scopes && !scopes.includes('workflow') && specs.length) out.push(finding('warn', 'gh', `${specs.slice(0, 5).join(', ')} name${specs.length === 1 ? 's' : ''} workflow files, and the gh login has no "workflow" permission: GitHub will refuse the push`, `gh auth refresh -h ${config.github.host} -s workflow`));
  }
  // git: worktrees, the base branch, hooks, tree state
  const wt = parseWorktrees(git('worktree', 'list', '--porcelain').out);
  const here = fs.realpathSync(root);
  const other = base ? wt.find((w) => w.branch === base && fs.existsSync(w.path) && fs.realpathSync(w.path) !== here) : null;
  if (other) out.push(finding('info', 'git', `"${base}" is checked out in another worktree (${flat(other.path, 100)}); this skill never checks out the base, so that is fine`));
  const stale = wt.filter((w) => w.prunable || !fs.existsSync(w.path));
  if (stale.length) out.push(finding('warn', 'git', `${stale.length} worktree(s) point at a missing folder: ${stale.slice(0, 3).map((w) => flat(w.path, 80)).join(', ')}`, 'git worktree prune'));
  if (!clean()) out.push(finding('problem', 'git', `${notClean()}; init and next refuse to start`, 'commit or stash your changes; if a session hook or a tool rewrote the files, commit its new output or turn it off, or every new session starts dirty'));
  const hp = git('config', '--get', 'core.hooksPath');
  const gp = git('rev-parse', '--git-path', 'hooks'); // right in a linked worktree too, where .git is a file
  const hooksDir = hp.code === 0 && hp.out ? path.resolve(root, hp.out) : path.resolve(root, gp.out || '.git/hooks');
  let hooks = [];
  try { hooks = fs.readdirSync(hooksDir).filter((n) => !n.endsWith('.sample') && ['pre-commit', 'pre-push', 'commit-msg', 'pre-merge-commit'].includes(n)); } catch { /* none */ }
  if (hooks.length) out.push(finding('warn', 'git', `git hooks are active (${hooks.join(', ')}${hp.out ? `, from core.hooksPath ${flat(hp.out, 60)}` : ''}): a hook that runs the whole test suite can fail a push for load reasons`, 'keep hooks fast, or make the slow check advisory (local_checks[].advisory) so CI is the gate'));
  const branches = git('for-each-ref', '--format=%(refname:short)', `refs/heads/${config.branch_prefix}`).out.split('\n').filter(Boolean);
  if (branches.length > 20) out.push(finding('warn', 'git', `${branches.length} local branches start with "${flat(config.branch_prefix, 20)}": old runs left them behind`, 'delete the merged ones'));
  // Claude Code deny rules that match commands a run needs
  // Which files hold the host's permission rules is the adapter's knowledge: it passes them with --permissions-file A,B (inside the repository).
  const docs = [];
  for (const f of parseList(opt['permissions-file'])) {
    try {
      const abs = path.resolve(root, f);
      const real = fs.realpathSync(abs); // a symlink out of the repository is not followed
      if (!(real + path.sep).startsWith(fs.realpathSync(root) + path.sep) || !fs.lstatSync(abs).isFile() || fs.statSync(abs).size > 200000) { out.push(finding('info', 'permissions', `${flat(f, 80)} is not a regular file inside the repository; not read`)); continue; }
      docs.push({ file: flat(f, 80), json: JSON.parse(fs.readFileSync(real, 'utf8')) });
    } catch { /* absent or unreadable */ }
  }
  for (const h of denyHits(docs)) out.push(finding('warn', 'permissions', `${h.file} denies ${h.rule} (${h.why}); the run will stop and ask`, 'allow it for this run, or keep it and expect a person to be asked'));
  // machine
  const lf = loadFinding(os.loadavg()[0], os.cpus().length); if (lf) out.push(lf);
  // run state
  if (fs.existsSync(file)) {
    try {
      const q = JSON.parse(fs.readFileSync(file, 'utf8'));
      const by = {}; for (const x of q.features) by[x.state] = (by[x.state] || 0) + 1;
      out.push(finding('info', 'run', `a run is in progress on "${flat(q.base, 60)}": ${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', ')}`));
    } catch { out.push(finding('problem', 'run', 'the run state file cannot be read', 'reset the run (deliver reset --yes) after saving what you need')); }
  }
  const rank = { problem: 0, warn: 1, info: 2 };
  out.sort((x, y) => rank[x.level] - rank[y.level]);
  emit({ ready: !out.some((x) => x.level === 'problem'), base, findings: out });
};

// A PR somebody opened by hand for a queued feature: put it in the machine at pr_open so ci / fix / reviewed / merge take it from there.
// The local checks run on the PR's head (as in built); CI, the review gate and the hold rules apply as for any PR.
C['adopt-pr'] = () => {
  const q = load(); const f = item(q);
  if (!['queued', 'building'].includes(f.state)) die(`${f.id} is ${f.state}; adopt-pr takes a feature that has no PR yet (queued or building)`);
  const n = Number(opt.pr);
  if (!Number.isInteger(n) || n < 1) die('--pr <number> is required');
  const tier = String(opt.tier || '').toUpperCase();
  if (!(tier in RANK)) die('--tier T0|T1|T2|T3 is required: the tier the implementer reported for this change');
  if (q.features.some((x) => x.id !== f.id && x.pr?.number === n)) die(`PR #${n} already belongs to another feature`);
  // The same order the queue keeps: a feature waits for its dependencies, and one feature is active at a time.
  const notMerged = f.deps.map((d) => q.features.find((x) => x.id === d)).filter((d) => d && d.state !== 'merged');
  if (notMerged.length) die(`${f.id} depends on ${notMerged.map((d) => `${d.id} (${d.state})`).join(', ')}; adopt it after they are merged`);
  const busy = q.features.find((x) => x.id !== f.id && ACTIVE.includes(x.state));
  if (busy) die(`${busy.id} is ${busy.state}; finish or block it before adopting a PR for ${f.id}`);
  if (!clean()) die(`${notClean()}; resolve it before adopting a PR`);
  const v = ghJson(['pr', 'view', String(n), '--json', 'number,url,state,baseRefName,headRefName,headRefOid,isCrossRepository'], 'gh pr view');
  if (v.state !== 'OPEN') die(`PR #${n} is ${flat(v.state, 20)}, not open`);
  if (v.isCrossRepository) die(`PR #${n} is from a fork; only branches of this repository are adopted`);
  if (v.baseRefName !== q.base) die(`PR #${n} targets "${flat(v.baseRefName, 60)}", this run targets "${q.base}"`);
  if (!validRef(v.headRefName) || !SHA.test(String(v.headRefOid))) die(`PR #${n} has a head branch or commit this helper will not use`);
  // Merging deletes the head branch: never one that is long-lived, the base itself, or another feature's.
  if (v.headRefName === q.base || isProtectedBranch(v.headRefName, q.policy.protected_branches)) die(`PR #${n} comes from "${flat(v.headRefName, 60)}", a protected or base branch; merging would delete it`);
  const clash = q.features.find((x) => x.id !== f.id && x.branch === v.headRefName);
  if (clash) die(`PR #${n} comes from ${flat(v.headRefName, 60)}, the branch of ${clash.id}`);
  must(gitNet('fetch', 'origin', `+refs/heads/${v.headRefName}:${OR(v.headRefName)}`), 'git fetch of the PR branch');
  if (git('rev-parse', OR(v.headRefName)).out !== v.headRefOid) die(`the PR branch moved while adopting (${v.headRefName}); run adopt-pr again`);
  const local = git('rev-parse', '--verify', '--quiet', `refs/heads/${v.headRefName}`);
  if (local.code === 0 && local.out !== v.headRefOid) die(`local branch ${v.headRefName} differs from the PR head; push or reset it first, then run adopt-pr again`);
  if (local.code !== 0) must(git('branch', v.headRefName, v.headRefOid), 'git branch');
  const mb = git('merge-base', OR(q.base), v.headRefOid);
  if (mb.code !== 0 || !mb.out) die(`PR #${n} shares no history with origin/${q.base}`);
  // Local checks run the PR's own code, unsandboxed. Only a person at a terminal does that here; otherwise CI is the evidence.
  const atTerminal = !!(process.stdin.isTTY && process.stdout.isTTY);
  if (!atTerminal && q.no_ci) die(`PR #${n} cannot be adopted unattended in a run without CI: its local checks would run its code; run adopt-pr yourself at a terminal`);
  if (atTerminal) {
    must(git('checkout', '--no-overwrite-ignore', v.headRefName), 'git checkout of the PR branch');
    const failing = runLocalChecks(q, f);
    if (failing.length) die(`local check "${failing[0].name}" fails on PR #${n} (exit ${failing[0].exit}): ${failing[0].tail}; fix the PR, then run adopt-pr again`);
  }
  const ledger = path.join(root, '.implementation', f.id.toLowerCase(), 'tasks.json');
  const tiers = [tier];
  if (fs.existsSync(ledger)) { try { tiers.push(JSON.parse(fs.readFileSync(ledger, 'utf8')).tier); } catch { /* ignore */ } }
  const onHead = git('show', `${v.headRefOid}:${path.relative(root, ledger)}`); // not checked out, so read it from the PR head
  if (onHead.code === 0) { try { tiers.push(JSON.parse(onHead.out).tier); } catch { die(`PR #${n} has an unreadable task ledger, so its tier cannot be confirmed`); } }
  const warnings = atTerminal ? [] : ['local checks were not run (not at a terminal): CI is the only check on this PR'];
  const sp = git('show', `${v.headRefOid}:${path.relative(root, f.file)}`);
  if (sp.code !== 0 || (frontmatter(sp.out).delivery || 'none').toLowerCase() !== 'complete') warnings.push('the spec on the PR branch does not say "delivery: complete"; a later init would queue this feature again after the merge');
  if (f.issue) warnings.push(`PR #${n} closes issue #${f.issue} only if its text already says so`);
  f.branch = v.headRefName;
  f.base_sha = mb.out;
  f.built_sha = v.headRefOid;
  f.tier = tiers.filter((t) => t in RANK).sort((x, y) => RANK[y] - RANK[x])[0];
  f.adopted = true; // someone else can push to the branch later: no unattended fix round, whoever adopted it
  f.ci_files = ciFiles(q, v.headRefOid);
  f.ts_start ||= new Date().toISOString();
  f.note = `adopted PR #${v.number} (opened by hand)`;
  f.pr = { number: v.number, url: v.url, head_sha: v.headRefOid };
  if (f.state === 'queued') transition(f, 'building', `adopting PR #${v.number}`);
  transition(f, 'built');
  transition(f, 'pr_open');
  save(q);
  extra.feature = f.id;
  emit({ id: f.id, state: f.state, pr: f.pr, branch: f.branch, tier: f.tier, ci_files_touched: f.ci_files, ...(warnings.length ? { warnings } : {}), next: 'ci' });
};

function checksOf(n) {
  const r = gh('pr', 'checks', String(n), '--json', 'name,bucket,link,state');
  try { return JSON.parse(r.out); } catch { /* fall through */ }
  if (/no checks reported/i.test(`${r.err} ${r.out}`)) return [];
  die(`gh pr checks failed: ${(r.err || r.out).split('\n')[0].slice(0, 200)}`);
}
function requiredOf(n) { // checks the base branch's protection requires; empty when none are configured
  const r = gh('pr', 'checks', String(n), '--required', '--json', 'name,bucket');
  try { const a = JSON.parse(r.out); return Array.isArray(a) ? a.map((c) => flat(c.name, 80)) : []; } catch { return []; }
}
const headOf = (n) => ghJson(['pr', 'view', String(n), '--json', 'headRefOid'], 'gh pr view').headRefOid;
const lc = (s) => String(s).toLowerCase();
const isIgnored = (q, name) => matchesAny(name, q.policy.checks.ignored); // e.g. a project without real e2e can list its flaky or absent suites

C.ci = () => {
  const q = load(); const f = item(q);
  need(f, 'pr_open');
  const timeout = Number(opt.timeout ?? 1800) * 1000, interval = Number(opt.interval ?? 20) * 1000, grace = Number(opt.grace ?? 90) * 1000;
  if (![timeout, interval, grace].every((n) => Number.isFinite(n) && n >= 0)) die('--timeout, --interval and --grace are seconds (numbers >= 0)');
  const start = Date.now();
  ciStart = start;
  let unstable = 0;
  for (;;) {
    // Head and checks are read around each other: checks of an older commit are never stamped onto a newer head.
    const before = headOf(f.pr.number);
    // After a recheck GitHub may still list the old failure for a moment: that job counts as pending until its new attempt replaces it.
    const old = f.rechecks?.at(-1);
    const checks = checksOf(f.pr.number).filter((c) => !isIgnored(q, c.name)).map((c) => (old?.sha === f.pr.head_sha && old.links.includes(c.link) ? { ...c, bucket: 'pending' } : c));
    // factory/verified is posted by the factory driver AFTER CI passed (verification runs on the CI-passed sha): waiting for it here
    // would never end. It is still required at merge (branch protection), where it must be on the commit.
    const required = requiredOf(f.pr.number).filter((n) => !isIgnored(q, n) && lc(n) !== 'factory/verified');
    const sha = headOf(f.pr.number);
    if (sha !== before) { if (++unstable > 5) die('the PR head keeps changing; stop pushing to it and run ci again'); continue; }
    const needed = q.checks.length ? q.checks : required;
    const by = new Map(checks.map((c) => [lc(c.name), c.bucket]));
    const failed = checks.filter((c) => ['fail', 'cancel'].includes(c.bucket));
    const pending = checks.some((c) => c.bucket === 'pending');
    const elapsed = Date.now() - start;
    const recheckNote = () => { const r = recheckOf(f, sha); return r ? { rechecked: { failed_before: r.failed, reason: r.reason } } : {}; };
    const verified = (how, names) => { tallyCi(f); f.pr.head_sha = sha; f.ci_sha = sha; f.ci = how; f.ci_checks = names; transition(f, 'ci_passed'); save(q); return emit({ id: f.id, result: how === 'verified' ? 'passed' : 'unverified-allowed', checks: names, sha, ...recheckNote(), ...(how === 'verified' ? {} : { note: 'no required or allowlisted check exists; proceeding because the run was started with --no-ci' }) }); };

    // Every check is waited for, so one fix round can deal with all failures and a review can be read at the same time.
    if (failed.length && pending && elapsed < timeout) { sleep(interval); continue; }
    const names = (list) => list.map((c) => flat(c.name, 80));
    if (failed.length && pending && (f.ci_waited_s || 0) + Math.round(elapsed / 1000) < q.ci_budget_s) return waited(q, f, elapsed, { pending: names(checks.filter((c) => c.bucket === 'pending')), failed_so_far: names(failed) });
    if (failed.length) {
      tallyCi(f);
      f.pr.head_sha = sha;
      transition(f, 'ci_failed', `failed: ${failed.map((c) => flat(c.name, 60)).join(', ')}`.slice(0, 200));
      const failing = failed.map((c) => ({ name: flat(c.name, 80), link: flat(c.link, 300) }));
      const left = f.fix_rounds < q.max_fix_rounds;
      const again = !pending && !recheckRefusal(q, f, sha, failed);
      if (!left && !again) { block(q, f, `CI still failing after ${f.fix_rounds} fix round(s)`); return outcome({ id: f.id, result: 'failed', state: f.state, reason: f.reason, failing, fix_allowed: false }); }
      save(q);
      return outcome({ id: f.id, result: 'failed', failing, fix_rounds_used: f.fix_rounds, fix_allowed: left, recheck_allowed: again });
    }
    if (needed.length) { // a named check must exist and pass: a lint or secret scanner passing proves nothing about the tests
      const missing = needed.filter((n) => !by.has(lc(n)));
      const notPassed = needed.filter((n) => by.has(lc(n)) && by.get(lc(n)) !== 'pass');
      if (!missing.length && !notPassed.length && !pending) return verified('verified', needed);
      if (elapsed >= timeout) return waited(q, f, elapsed, { pending: [...missing.map((n) => `${n} (not reported)`), ...notPassed] });
    } else if (!pending) {
      if (!checks.length || !checks.some((c) => c.bucket === 'pass')) { // nothing ran
        if (elapsed >= grace) {
          if (q.no_ci) return verified('unverified', []);
          return stopRun(q, f, 'no CI checks were reported, so nothing verifies the merge. Add CI, or run retry with --no-ci to merge on local test evidence.');
        }
      } else { // checks exist and passed, but none is required by branch protection or named in --checks
        if (q.no_ci) return verified('unverified', checks.map((c) => flat(c.name, 80)));
        return stopRun(q, f, `checks passed (${checks.map((c) => flat(c.name, 40)).join(', ')}) but none is required by branch protection or named in --checks, so it is unclear any of them runs the tests. Run retry with --checks "<name of the test check>" (or protect the base branch with required checks, or --no-ci).`);
      }
    } else if (elapsed >= timeout) return waited(q, f, elapsed, { pending: checks.filter((c) => c.bucket === 'pending').map((c) => flat(c.name, 80)) });
    sleep(interval);
  }
};
function waited(q, f, elapsed, more) {
  tallyCi(f);
  f.ci_waited_s = (f.ci_waited_s || 0) + Math.round(elapsed / 1000);
  if (f.ci_waited_s >= q.ci_budget_s) { block(q, f, `CI did not finish within ${q.ci_budget_s}s`); return outcome({ id: f.id, result: 'timeout', state: f.state, reason: f.reason }); }
  save(q);
  return outcome({ id: f.id, result: 'timeout', waited_total_s: f.ci_waited_s, budget_s: q.ci_budget_s, ...more });
}
function stopRun(q, f, why) {
  tallyCi(f);
  q.stop = why;
  transition(f, 'awaiting_human', flat(why, 160)); save(q);
  return outcome({ id: f.id, result: 'unconfirmed', stop: why });
}

// ---- recheck and sync: neither is a fix of the feature, so neither uses a fix round -----------------------------------------
const RECHECKS_MAX = 3; // per feature, and once per commit
const SYNCS_MAX = 3; // per feature
const recheckOf = (f, sha) => (f.rechecks || []).find((r) => r.sha === sha);
const actionsRun = (q, link) => {
  const m = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/actions\/runs\/(\d+)(?:\/|$)/.exec(String(link || ''));
  return m && lc(m[1]) === lc(pinHost(q)) && lc(m[2]) === lc(q.repo) ? m[3] : null;
};
// Why these failures cannot be run again on this commit, or null when they can.
function recheckRefusal(q, f, sha, failed) {
  if (queueInHome()) return 'the factory driver does not re-run checks'; // asked by ci too
  if (recheckOf(f, sha)) return `the checks of ${sha.slice(0, 8)} were run again already: a second failure is a real one, fix it`;
  if ((f.rechecks || []).length >= RECHECKS_MAX) return `checks were run again ${RECHECKS_MAX} times for this feature already`;
  const other = failed.filter((c) => !actionsRun(q, c.link)).map((c) => flat(c.name, 60));
  return other.length ? `not a GitHub Actions job of this repository: ${other.slice(0, 3).join(', ')}` : null;
}

C.recheck = () => {
  const q = load(); const f = item(q);
  need(f, 'ci_failed');
  if (queueInHome()) die('the factory driver does not re-run checks');
  const reason = flat(opt.reason === true ? '' : opt.reason, 300);
  if (reason.length < 10) die('--reason is required: what in the log shows that the failure is random and not caused by this change');
  const sha = headOf(f.pr.number);
  const checks = checksOf(f.pr.number).filter((c) => !isIgnored(q, c.name));
  const failed = checks.filter((c) => ['fail', 'cancel'].includes(c.bucket));
  // Somebody pushed, or ran the jobs again on GitHub (or this command died after it did): only the CI result has to be read again.
  if (sha !== f.pr.head_sha || !failed.length) {
    f.pr.head_sha = sha; f.ci_waited_s = 0;
    transition(f, 'pr_open', 'the failure is no longer the state of the PR'); save(q);
    return emit({ id: f.id, state: f.state, rechecking: [], note: 'nothing was started: the PR has a new commit, or its checks were run again already', next: 'ci' });
  }
  if (checks.some((c) => c.bucket === 'pending')) die('other checks are still running; GitHub re-runs failed jobs only when their run has finished');
  const no = recheckRefusal(q, f, sha, failed);
  if (no) die(no);
  const started = []; const warnings = [];
  for (const id of new Set(failed.map((c) => actionsRun(q, c.link)))) {
    const r = gh('run', 'rerun', id, '--failed', '--repo', q.repo);
    if (r.code === 0) started.push(...failed.filter((c) => actionsRun(q, c.link) === id));
    else warnings.push(`run ${id} was not started again: ${flat((r.err || r.out).split('\n')[0], 200)}`);
  }
  if (!started.length) die(warnings.join('; ')); // nothing was started, so nothing is recorded
  f.rechecks = [...(f.rechecks || []), { sha, reason, failed: started.map((c) => flat(c.name, 80)), links: started.map((c) => c.link), ts: new Date().toISOString() }];
  f.ci_waited_s = 0;
  transition(f, 'pr_open', `recheck: ${reason}`);
  save(q);
  emit({ id: f.id, state: f.state, rechecking: started.map((c) => flat(c.name, 80)), fix_rounds_used: f.fix_rounds, ...(warnings.length ? { warnings } : {}), next: 'ci' });
};

C.sync = () => {
  const q = load(); const f = item(q);
  need(f, 'pr_open', 'ci_failed', 'ci_passed');
  if (queueInHome()) die('the factory driver updates branches itself');
  if ((f.syncs || 0) >= SYNCS_MAX) die(`the base was merged into ${f.branch} ${SYNCS_MAX} times already; a person decides (deliver block)`);
  if (holdAdopted(q, f)) return undefined;
  // Cut off between a conflict and saving the state: MERGE_HEAD is the commit this command was merging, so go on from there.
  const half = f.syncing && branchNow() === f.branch && git('rev-parse', '--verify', '--quiet', 'MERGE_HEAD').out === f.syncing;
  let base = f.syncing;
  if (!half) {
    toRemoteTip(q, f);
    must(gitNet('fetch', 'origin', `+refs/heads/${q.base}:${OR(q.base)}`), 'git fetch of the base');
    base = git('rev-parse', OR(q.base)).out;
    if (git('merge-base', '--is-ancestor', base, OR(f.branch)).code === 0) die(`${f.branch} already contains origin/${q.base}; nothing to merge`);
    f.syncing = base;
    save(q);
  }
  // Merged here already when an earlier push failed: only the push is left. rerere must not stage a remembered resolution unseen.
  const m = half ? { code: 1 } : git('merge-base', '--is-ancestor', base, 'HEAD').code === 0 ? { code: 0 } : git('-c', 'rerere.autoupdate=false', 'merge', '--no-ff', '--no-edit', '--no-overwrite-ignore', '-m', `Merge ${q.base} into ${f.branch}`, base);
  if (m.code !== 0) {
    const files = git('-c', 'core.quotePath=false', 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean).map((x) => flat(x, 200));
    if (!files.length && !half) { git('merge', '--abort'); delete f.syncing; save(q); die(`git merge failed: ${flat(m.err || m.out, 300)}`); }
    f.syncs = (f.syncs || 0) + 1;
    transition(f, 'fixing', `merging ${q.base}: ${files.length} conflict(s)`);
    save(q);
    return outcome({ id: f.id, result: 'conflict', state: f.state, files, fix_rounds_used: f.fix_rounds, next: 'resolve only the conflicts, keeping both sides, run the tests, commit the merge, then push' });
  }
  if (refusedCiPush(q, f)) return undefined;
  mustPush(gitNet('push', 'origin', f.branch));
  delete f.syncing;
  f.ci_waited_s = 0;
  f.syncs = (f.syncs || 0) + 1;
  f.pr.head_sha = git('rev-parse', 'HEAD').out;
  f.ci_files = ciFiles(q, 'HEAD');
  if (f.state !== 'pr_open') transition(f, 'pr_open', `merged ${q.base}`);
  save(q);
  emit({ id: f.id, state: f.state, sha: f.pr.head_sha, merged: q.base, fix_rounds_used: f.fix_rounds, next: 'ci' });
};
// On the feature branch, at the tip GitHub has (it may have added an "update branch" merge), so the next push needs no force.
function toRemoteTip(q, f) {
  if (!clean()) die(notClean());
  if (branchNow() !== f.branch) must(git('checkout', '--no-overwrite-ignore', f.branch), 'git checkout');
  must(gitNet('fetch', 'origin', f.branch), 'git fetch');
  if (git('merge', '--ff-only', '--no-overwrite-ignore', OR(f.branch)).code === 0) return;
  // A sync whose push failed left a merge of the base here, and GitHub then merged the base itself: joining the two loses nothing.
  const own = git('rev-list', '--first-parent', '--no-merges', `${OR(f.branch)}..HEAD`, `^${OR(q.base)}`);
  if (own.code === 0 && own.out === '') {
    if (git('-c', 'rerere.autoupdate=false', 'merge', '--no-edit', '--no-overwrite-ignore', OR(f.branch)).code === 0) return;
    git('merge', '--abort');
  }
  die(`local ${f.branch} and origin/${f.branch} have diverged; resolve it by hand`);
}

// A fix round checks the branch out to edit and test it, which runs its code: not for an adopted PR without a person.
function holdAdopted(q, f, more = () => ({})) {
  if (!f.adopted || (process.stdin.isTTY && process.stdout.isTTY)) return false;
  f.hold_kind = null;
  transition(f, 'awaiting_human', 'an adopted PR needs a fix: its code is not run unattended, so a person fixes it');
  save(q); outcome({ id: f.id, state: f.state, reason: f.reason, ...more() });
  return true;
}

C.fix = () => {
  const q = load(); const f = item(q);
  need(f, 'ci_failed', 'verify_failed');
  if (holdAdopted(q, f)) return undefined;
  if (f.fix_rounds >= q.max_fix_rounds) { block(q, f, `${f.state === 'verify_failed' ? 'verification' : 'CI'} still failing after ${f.fix_rounds} fix round(s)`); return outcome({ id: f.id, state: f.state, reason: f.reason }); }
  toRemoteTip(q, f);
  delete f.syncing;
  f.fix_rounds++;
  transition(f, 'fixing');
  save(q);
  emit({ id: f.id, round: f.fix_rounds, of: q.max_fix_rounds, ...(f.review?.verdict === 'fail' && !f.review.fixed ? { also_fix: `the ${f.review.findings} finding(s) of the failed review of ${String(f.review.head).slice(0, 8)}` } : {}) });
};

// A commit made on the branch itself after the reviewed one. A merge of the base (by sync, or by GitHub's "update branch") fixes no finding.
const fixedSince = (q, sha) => {
  if (!SHA.test(String(sha)) || git('merge-base', '--is-ancestor', sha, 'HEAD').code !== 0) return false;
  const r = git('rev-list', '--first-parent', '--no-merges', `${sha}..HEAD`, `^${OR(q.base)}`);
  return r.code === 0 && r.out !== '';
};

C.push = () => {
  const q = load(); const f = item(q);
  need(f, 'fixing');
  if (branchNow() !== f.branch) die(`expected to be on ${f.branch}, on ${branchNow()}`);
  if (!clean()) die('uncommitted changes remain; commit the fix first');
  const head = git('rev-parse', 'HEAD').out;
  if (head === f.pr.head_sha) die('no new commit since CI failed; fix and commit first');
  if (f.syncing && git('merge-base', '--is-ancestor', f.syncing, 'HEAD').code !== 0) die(`the merge of ${q.base} is not in the branch: resolve the conflicts and commit the merge first`);
  if (refusedCiPush(q, f)) return undefined;
  mustPush(gitNet('push', 'origin', f.branch)); // never forced
  if (f.review?.verdict === 'fail' && fixedSince(q, f.review.head)) f.review.fixed = true;
  delete f.syncing;
  f.ci_waited_s = 0; // each pushed commit has its own CI run to wait for
  f.pr.head_sha = head;
  f.ci_files = ciFiles(q, 'HEAD');
  transition(f, 'pr_open');
  save(q);
  emit({ id: f.id, state: f.state, sha: head, ci_files_touched: f.ci_files });
};

// ---- verdict gate (merge) ----------------------------------------------------------------------------------------------
// Raw, hardened git for the gate: stdout untrimmed, real exit codes (checkDiff needs both), GIT_* scrubbed, neutralising -c flags,
// --no-ext-diff/--no-textconv on diffs, a timeout; signals, timeouts and overflows throw. Every command is read-only on objects and
// refs (rev-parse, merge-base, ls-tree, cat-file, diff between two shas). `verified: true` skips the per-call config listing: the gate
// runs gatePreflight() once first on the same cwd (config allowlist + planted repository metadata), as gitsafe requires.
const rawGit = (...a) => gitSafeOpts(root, a, { verified: true });
// Throws unless the checkout's config passes the gitsafe allowlist, no grafts / shallow / alternates / commit-graph / config.worktree
// exist, and there is no refs/replace/* ref.
// PRECONDITION (safety.md): merge with a verdict gate runs in a driver-owned clone the builder cannot write to.
const gatePreflight = () => { verifyGitConfig(root); checkRepoMetadata(root); checkNoReplaceRefs(root); };
// The queue file is trusted only as a private regular file under FACTORY_HOME (by realpath: a sibling "fhome-x" or a link out does
// not count), outside the repository, with FACTORY_HOME neither the repository nor an ancestor of it; one link, ours, not
// group/other writable.
const within = (p, d) => p === d || p.startsWith(d + path.sep);
const queueInHome = () => {
  try {
    const h = fs.realpathSync(factoryHome()), r = fs.realpathSync(root), q = fs.realpathSync(file);
    // The one repository allowed under FACTORY_HOME is the driver's own clone of this queue's repo (clones/<repo-key>), which
    // the builder cannot write (it works in a separate clone outside FACTORY_HOME).
    let driverClone = false;
    try { driverClone = !!curQ && fs.realpathSync(path.join(h, 'clones', repoKey(curQ.repo))) === r; } catch { driverClone = false; }
    if (!q.startsWith(h + path.sep) || within(q, r) || (within(r, h) && !driverClone)) return false;
    const st = fs.lstatSync(q);
    return st.isFile() && st.nlink === 1 && st.uid === process.getuid() && (st.mode & 0o022) === 0;
  } catch { return false; }
};
const SPEC_MAX = 256 * 1024;
const PART_OK = (p) => p.split('/').every((x) => x !== '' && x !== '.' && x !== '..');
const specTooBig = (t) => t.length > SPEC_MAX || t.split('\n').some((l) => l.length > MAX_LINE); // never parse a hostile size
// The feature's spec, repo-relative: must be <...>/<ID>.md inside the repository (the queue's absolute path is only a pointer).
function specRel(f) {
  const rel = path.relative(root, String(f.file || '')).split(path.sep).join('/');
  if (!rel || path.isAbsolute(rel) || !PART_OK(rel) || /[\0\n:\\]/.test(rel) || path.posix.basename(rel) !== `${f.id}.md`) throw new Error('feature spec path is not a normalised repo-relative path');
  return rel;
}
// G5 covers every feature spec in the base config's features_dir on origin/<base>, plus this feature's spec.
function specList(base, featuresDir, own) {
  const dir = String(featuresDir).replace(/^(\.\/)+/, '').replace(/\/+$/, '');
  if (!dir || !PART_OK(dir) || /[\0\n:\\*?[]/.test(dir)) throw new Error('features_dir is not a normalised repo-relative path');
  const r = rawGit('ls-tree', '-z', '--name-only', '--full-tree', OR(base), '--', `${dir}/`);
  if (r.code !== 0) throw new Error('ls-tree failed');
  const names = r.out.split('\0').filter((n) => n.startsWith(`${dir}/`) && /^FEATURE-\d+\.md$/.test(n.slice(dir.length + 1)));
  if (names.length > 5000) throw new Error('too many specs');
  return [...new Set([...names, own])];
}
const antiGamingHits = (q, f, bc, headSha) => checkDiff({ git: (...a) => rawGit('-c', 'core.commitGraph=false', ...a), baseRef: OR(q.base), headSha, config: bc, specPaths: specList(q.base, bc.features_dir, specRel(f)) });
// null when the merge may go on; otherwise { why, kind } with a category reason only (never scenario text, ids or paths).
function verdictGate(q, f, bc, headSha) {
  const G = (why, kind = 'verification') => ({ why, kind });
  const rk = repoKey(q.repo);
  let crHash, rel;
  try {
    rel = specRel(f);
    const s = specFromBase(rawGit, q.base, rel);
    if (!s.ok) return G(`verification gate: the feature spec on origin/${q.base} cannot be read (${s.reason}): the criteria_hash cannot be recomputed`);
    if (specTooBig(s.text)) return G(`verification gate: the feature spec on origin/${q.base} is too large to hash safely`);
    crHash = criteriaHash(extractCriteria(s.text).sections);
  } catch { return G('verification gate: the criteria_hash could not be recomputed from the base spec'); }
  const vd = readVerdict(rk, f.id, headSha); // fail-closed: null unless a shape-valid file for exactly this feature and sha
  if (!vd) return G(`verification gate: no valid verification verdict for commit ${headSha.slice(0, 8)}: a person reviews it, or verify again`);
  let doc, scHash;
  try { doc = loadScenarios(rk, f.id); if (doc) scHash = scenariosHash(doc); } catch { doc = null; }
  if (!doc || doc.feature !== f.id || typeof scHash !== 'string') return G('verification gate: the stored scenarios are missing or unreadable, so the verdict cannot be bound to them');
  if (!verdictMatches(vd, { sha: headSha, scenariosHash: scHash, criteriaHash: crHash })) {
    const what = vd.verdict !== 'pass' ? 'the verdict for this commit is not a pass'
      : vd.scenarios_hash !== scHash ? 'the scenarios changed after verification (scenarios_hash mismatch)'
        : vd.criteria_hash !== crHash ? 'the spec criteria changed after verification (criteria_hash mismatch)' : 'the verdict does not match this commit';
    return G(`verification gate: ${what}; verify again`);
  }
  // The base config's approval mode applies here too: under "human", an "auto" approval does not count.
  if (!isCurrentApproved(doc, crHash, bc?.verification?.scenario_approval ?? 'human')) return G('verification gate: the stored scenarios are not approved for the current criteria');
  let hits;
  try {
    hits = antiGamingHits(q, f, bc, headSha);
    if (classify(hits, 'merge') === 'clean') return null;
  } catch { return { ...G('anti-gaming checks could not run on the merge commit (fail-closed): a person reviews it', 'antigaming'), ids: [] }; }
  // A person's override (retry --note at a terminal) counts only for this exact head and only for the G-ids it was given for,
  // and only from a queue the builder cannot write.
  const ids = holdReason(hits).ids;
  if (queueInHome() && overrideValid(f, headSha, ids)) return null;
  return { ...G(`anti-gaming check ${ids.join(', ')} hit on the merge commit: a person reviews it (deliver retry ${f.id} --note at a terminal overrides it for this commit)`, 'antigaming'), ids };
}

// Fetch for merge: an EXPLICIT refspec (a planted remote.origin.fetch cannot leave a stale or forged tracking ref in place).
// origin must resolve (`remote get-url --all`, i.e. after repo-config insteadOf rewriting) to EXACTLY one URL that is the pinned
// repository: host equal to the configured GitHub host, path equal to q.repo. Driver mode (after the preflight) additionally
// refuses any remote.origin.pushurl, and fetches from a URL REBUILT from the pinned host + q.repo (scheme and ssh user follow the
// checked origin, so the configured credentials still apply), never from the named remote; the fetch is hardened with the gitSafe
// neutralising flags (hooks off, ext:: off, plain ssh, no redirects, no submodules, no gc/maintenance, no commit-graph) on top of
// gitNet. protocol.file and the credential flags are left to gitNet (gitNet supplies the account token). Interactive mode keeps the
// named-remote gitNet fetch through your own config (env and global-config rewrites are yours and are not seen by this check).
const HARD = (() => { const out = []; for (let i = 0; i < GIT_SAFE_FLAGS.length; i += 2) if (!/^(protocol\.file\.allow|credential\.helper|core\.askPass)=/.test(GIT_SAFE_FLAGS[i + 1])) out.push(GIT_SAFE_FLAGS[i], GIT_SAFE_FLAGS[i + 1]); return out; })();
const urlPath = (u) => { const m = /^(?:(?:https|ssh):\/\/[^/]+\/|[A-Za-z0-9._-]+@[^:/]+:)(.+?)(?:\.git)?\/?$/i.exec(String(u)); return m ? m[1].toLowerCase() : null; };
const pinHost = (q) => (GH_HOSTNAME || q.policy?.github?.host || 'github.com').toLowerCase();
// The single URL origin resolves to, when it is the pinned repository; otherwise null.
function originUrl(q, driver) {
  const r = og('remote', 'get-url', '--all', 'origin');
  const urls = r.code === 0 ? r.out.split('\n').map((x) => x.trim()).filter(Boolean) : [];
  if (urls.length !== 1) return null;
  const url = urls[0];
  if (remoteHost(url) !== pinHost(q) || urlPath(url) !== String(q.repo).toLowerCase()) return null;
  if (driver) { const p = og('config', '--get-all', 'remote.origin.pushurl'); if (p.code !== 1 || p.out.trim()) return null; } // 1 = key absent
  return url;
}
// Rebuilt from the pin, never copied from config: https://<host>/<owner>/<repo>.git, or <user>@<host>:<owner>/<repo>.git for ssh.
const pinnedUrl = (q, url) => (/^https:/i.test(url) ? `https://${pinHost(q)}/${q.repo}.git` : `${(/^(?:ssh:\/\/)?([A-Za-z0-9._-]+)@/.exec(url) || [, 'git'])[1]}@${pinHost(q)}:${q.repo}.git`);
const fetchRef = (q, url, branch, driver) => (driver ? gitNet(...HARD, 'fetch', pinnedUrl(q, url), `+refs/heads/${branch}:${OR(branch)}`) : gitNet('fetch', 'origin', `+refs/heads/${branch}:${OR(branch)}`));
// The files of the change that need a person, computed with gitSafe (no replace objects, raw output); throws on any git failure.
function ciFilesAt(pq, rev) {
  const mb = rawGit('-c', 'core.commitGraph=false', 'merge-base', OR(pq.base), rev);
  const base = mb.code === 0 ? mb.out.trim() : '';
  if (!SHA.test(base) || !SHA.test(rev)) throw new Error('merge-base failed');
  const r = rawGit('-c', 'core.commitGraph=false', '-c', 'core.quotePath=false', 'diff', '--name-only', '-z', '--no-renames', base, rev);
  if (r.code !== 0) throw new Error('diff failed');
  const files = r.out.split('\0').filter(Boolean);
  const policy = files.filter((x) => PROTECTED_FILES.includes(x.toLowerCase()) || matchesAny(x, pq.policy.hold_paths) || matchesAny(x, pq.policy.review.human_paths));
  return [...new Set([...touchesCi(files), ...policy])];
}

// ---- review gate --------------------------------------------------------------------------------------------------------
const SEVERITIES = ['critical', 'high', 'medium', 'low'];
const CONFIDENCES = ['high', 'medium', 'low'];
// Findings quote code and are kept on disk, so what looks like a secret is taken out. Unlike proc.mjs redact() this keeps file paths and
// URLs without a login, which a finding needs.
const noSecrets = (s) => String(s ?? '')
  .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '<secret>')
  .replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1<secret>@')
  .replace(/\b(?:Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, '<secret>')
  .replace(/([\w-]{0,40}(?:password|passwd|pwd|passphrase|secret|token|auth|credential|(?:api|access|private|signing|encryption)[_-]?key)[\w-]{0,40}\\{0,3}["']?\s{0,5}[=:]\s{0,5}\\{0,3})(?:"(?:\\[\s\S]|[^"\\])*(?:"|\\?$)|'(?:\\[\s\S]|[^'\\])*(?:'|\\?$)|`(?:\\[\s\S]|[^`\\])*(?:`|\\?$)|[^\s"',;)]{6,})/gi, '$1<secret>') // a quote left open runs to the end of the text
  .replace(/\b(?:AKIA|ASIA|AIza|gh[opusr]_|github_pat_|glpat-|xox[baprs]-|sk[-_]|eyJ)[\w.-]{8,}/g, '<secret>')
  .replace(/\b(?=\w*\d)(?=\w*[A-Za-z])\w{32,}\b/g, '<secret>');
// The findings file is reviewer output: inside .delivery/, a regular file, small, an array of up to 50 objects. Everything in it is
// data: strings are flattened and capped, an unknown severity or confidence becomes "medium".
function readFindings(file, flag = '--findings') {
  const abs = file ? path.resolve(root, file) : '';
  const real = abs && fs.existsSync(abs) ? fs.realpathSync(abs) : '';
  const state = fs.existsSync(dirState) ? fs.realpathSync(dirState) : '';
  if (!real || !state || !real.startsWith(state + path.sep) || !fs.statSync(real).isFile() || fs.statSync(real).size > 60000) die(`${flag} must be a file inside .delivery/ (up to 60 KB)`);
  let raw;
  try { raw = JSON.parse(fs.readFileSync(real, 'utf8')); } catch { die(`${flag} is not valid JSON (expected an array of { severity, confidence, file, line, title, evidence })`); }
  if (!Array.isArray(raw) || raw.length > 50) die(`${flag} must be an array of at most 50 findings`);
  const word = (v) => String(v ?? '').trim().toLowerCase();
  // --minor feeds the pass gate: nothing in it may be dropped or read as "medium" because it is misspelt.
  if (flag === '--minor' && !raw.every((x) => x && typeof x === 'object' && !Array.isArray(x) && flat(x.title, 160) && SEVERITIES.includes(word(x.severity)))) die(`${flag}: every entry needs a title and a severity (${SEVERITIES.join(', ')})`);
  return raw.filter((x) => x && typeof x === 'object' && !Array.isArray(x) && flat(x.title, 160)).map((x) => ({
    severity: SEVERITIES.includes(word(x.severity)) ? word(x.severity) : 'medium',
    confidence: CONFIDENCES.includes(word(x.confidence)) ? word(x.confidence) : 'medium',
    file: flat(noSecrets(x.file), 120),
    line: Number.isInteger(x.line) && x.line > 0 ? x.line : null,
    title: flat(noSecrets(x.title), 160), // redacted before the cut: a shortened token would no longer be recognised
    evidence: flat(noSecrets(x.evidence), 300),
    ...(lessons.isPattern(word(x.pattern)) ? { pattern: word(x.pattern) } : {}),
  }));
}
const findingsSig = (list) => crypto.createHash('sha256').update(list.map((x) => `${x.file}|${x.title.toLowerCase()}`).sort().join('\n')).digest('hex').slice(0, 16);

const storeFile = (kind, key) => path.join(factoryHome(), kind, `${key}.jsonl`);
// Every finding is kept in FACTORY_HOME/findings/<repo-key>.jsonl: outside the project, so it survives a removed worktree and is never
// committed. It is what shows that the same mistake keeps coming back. Best effort: a failed write never changes the verdict.
function keepFindings(q, f, verdict, round, sets) {
  let key; try { key = repoKey(q.repo); } catch { return false; }
  if (!/^[A-Za-z0-9._-]+$/.test(key) || key.startsWith('.')) return false;
  const at = storeFile('findings', key);
  const base = { kind: 'review-finding', ts: new Date().toISOString(), repo: q.repo, feature: f.id, pr: f.pr.number, head: opt.head, verdict, round };
  return sets.flatMap(([list, minor]) => list.map((x) => appendRecordTo(at, { ...base, minor, ...x }))).every(Boolean);
}

// Records the verdict of an independent review of the PR head that passed CI. pass: merge may go ahead. fail: the findings go back to
// the implementer (fixing), at most review.max_rounds times; the same findings twice, or too many rounds, hold the feature.
C.reviewed = () => {
  const q = load(); const f = item(q);
  if (!['pass', 'fail'].includes(opt.verdict)) die('--verdict must be pass or fail');
  // A review can run beside CI. Its findings are recorded at once, also when CI is red; only a pass has to wait for CI.
  need(f, ...(opt.verdict === 'fail' ? ['ci_passed', 'ci_failed', 'pr_open'] : ['ci_passed']));
  const early = f.state !== 'ci_passed';
  if (!SHA.test(String(opt.head))) die('--head must be the full 40-character commit sha that was reviewed');
  const bc = baseConfigNow(q.base);
  if (!bc) die(`${CONFIG_PATH} on origin/${q.base} cannot be read; not recording a verdict`);
  if (!bc.review.required && bc.review.hold_mode !== 'review' && f.review?.verdict !== 'fail') die(`neither review.required nor review.hold_mode "review" is set in ${CONFIG_PATH} on origin/${q.base}: no verdict is recorded`);
  const v = ghJson(['pr', 'view', String(f.pr.number), '--json', 'state,headRefOid'], 'gh pr view');
  if (v.state !== 'OPEN') die(`PR #${f.pr.number} is ${v.state}`);
  if (v.headRefOid !== opt.head) die(`${flat(opt.head, 40).slice(0, 8)} is not the PR head (${flat(v.headRefOid, 40).slice(0, 8)}): review the current head`);
  if (!early && f.ci_sha !== opt.head) die(`CI passed on ${String(f.ci_sha).slice(0, 8)}, not ${opt.head.slice(0, 8)}: run CI on the head first`);
  const ts = new Date().toISOString();
  const minor = Object.hasOwn(opt, 'minor') ? readFindings(opt.minor, '--minor') : []; // a flag without a value is an error, not "no findings"
  const kept = (ok, list = []) => {
    const n = [...list, ...minor].filter((x) => !x.pattern).length;
    return { ...(ok ? {} : { warnings: ['the findings could not be saved under FACTORY_HOME/findings'] }), ...(n ? { unlabelled_findings: n } : {}) };
  };
  const open = f.review?.verdict === 'fail' && !f.review.fixed; // a failed review nobody has pushed a fix for
  if (opt.verdict === 'pass') {
    if (f.review?.verdict === 'fail' && f.review.head === opt.head) die(`a review of ${opt.head.slice(0, 8)} failed already: fix the findings and review the new commit. If that review was wrong, stop here (deliver block) and let a person merge the PR`);
    if (Object.hasOwn(opt, 'findings')) die('--findings is what a fail sends back to be fixed; with --verdict pass list what is left in --minor FILE');
    if (minor.some((x) => ['critical', 'high'].includes(x.severity) && x.confidence !== 'low')) die('a critical or high finding that is not low confidence cannot be minor: the verdict is fail');
    f.review = { verdict: 'pass', head: opt.head, round: f.review_rounds || 0, ts };
    f.review_sigs = []; // a pass ends the streak: later findings are compared with later findings only
    save(q);
    return emit({ id: f.id, state: f.state, review: 'pass', head: opt.head, minor: minor.length, ...kept(keepFindings(q, f, 'pass', f.review_rounds || 0, [[minor, true]])) });
  }
  if (!opt.findings || opt.findings === true) die('--findings FILE is required with --verdict fail (what to fix, as JSON, inside .delivery/)');
  const list = readFindings(opt.findings);
  if (!list.length) die('a fail needs at least one finding (an array of { severity, confidence, file, line, title, evidence })');
  const sig = findingsSig(list);
  const max = bc.review.max_rounds;
  // The same report recorded before CI had passed, with no fix pushed since, is not a repeated finding, and is in the log already.
  const known = open && !!f.review.early && f.review.sig === sig;
  const rounds = (f.review_rounds || 0) + (early ? 0 : 1); // an early report is fixed in the CI fix round, or counted once CI has passed
  const same = !known && (f.review_sigs || []).at(-1) === sig;
  f.review_rounds = rounds;
  if (!known) f.review_sigs = [...(f.review_sigs || []), sig].slice(-4);
  f.review = { verdict: 'fail', head: opt.head, round: rounds, findings: list.length, sig, ts, ...(early ? { early: true } : {}) };
  const keep = () => kept(keepFindings(q, f, 'fail', rounds, [[known ? [] : list, false], [minor, true]]), list); // after save(): an aborted command records nothing
  const holdFor = (why) => { f.hold_kind = 'review'; transition(f, 'awaiting_human', flat(why, 200)); save(q); return outcome({ id: f.id, state: f.state, reason: f.reason, hold_kind: 'review', round: rounds, of: max, findings: list, ...keep() }); };
  if (same) return holdFor(`review reported the same findings again after a fix: a person looks at them`);
  if (early) { save(q); return emit({ id: f.id, state: f.state, review: 'fail', head: opt.head, recorded: true, findings: list, next: f.state === 'ci_failed' ? 'fix' : 'ci', ...keep() }); }
  if (rounds > max) return holdFor(`review findings still open after ${max} review round(s): a person looks at them`);
  if (holdAdopted(q, f, keep)) return undefined;
  toRemoteTip(q, f);
  delete f.syncing;
  transition(f, 'fixing', `review round ${rounds}: ${list.length} finding(s)`);
  save(q);
  emit({ id: f.id, state: f.state, round: rounds, of: max, findings: list, ...keep() });
};

C.merge = () => {
  const q = load(); const f = item(q);
  need(f, 'ci_passed', 'verified');
  // kind: 'verification' (plain retry re-runs CI and verification) or 'antigaming' (retry needs a person at a terminal, --note).
  // An anti-gaming hold records the held commit and G-ids: retry --note can only override exactly those (see C.retry).
  const hold = (why, kind, at) => { if (kind || f.hold_kind) f.hold_kind = kind || null; if (at) { f.hold_sha = at.sha; f.hold_ids = at.ids; } transition(f, 'awaiting_human', flat(why, 200)); save(q); return outcome({ id: f.id, state: f.state, reason: flat(why, 200), pr: f.pr, ...(kind ? { hold_kind: kind } : {}) }); };
  // An advisory local check that failed was waved through only because CI was the gate. If the gate was switched off since (retry --no-ci),
  // the local failure is the only evidence left: a person decides.
  if (q.no_ci && (f.local || []).some((c) => c.advisory && c.failed)) return hold(`local check "${flat((f.local.find((c) => c.advisory && c.failed) || {}).name, 60)}" failed as advisory and this run no longer has a CI gate (--no-ci): fix it, or a person decides`);
  // Driver mode (a trusted queue, or the local copy of the base config already asks for verification): the checkout must pass the
  // preflight and have no hooks BEFORE the fetch, which then runs hardened. The stale local config only picks the mode; never policy.
  const driver = queueInHome() || !!baseConfigNow(q.base)?.verification.required;
  if (driver) { try { gatePreflight(); checkNoHooks(root); } catch { return hold('verification gate: this checkout is not a trusted clone (git config outside the allowlist, a hook, or planted grafts, shallow, alternates, commit-graph, config.worktree or replace refs): run merge from the driver-owned clone', 'verification'); } }
  const oUrl = originUrl(q, driver);
  if (!oUrl) return hold(`origin's URL is not ${q.repo} on ${pinHost(q)} (it must resolve to exactly one URL${driver ? ', with no pushurl' : ''}): the base branch and its policy cannot be fetched from a trusted remote`, 'verification');
  if (fetchRef(q, oUrl, q.base, driver).code !== 0) return hold(`${CONFIG_PATH} on origin/${q.base} cannot be read: fetching refs/heads/${q.base} from origin failed`, 'verification');
  // The policy is read from exactly the commit just fetched, and the tracking ref every later check uses must point at it.
  const fh = og('rev-parse', '--verify', '--quiet', 'FETCH_HEAD^{commit}'), tr = og('rev-parse', '--verify', '--quiet', `${OR(q.base)}^{commit}`);
  const baseSha = fh.code === 0 ? fh.out.trim() : '';
  if (!SHA.test(baseSha) || tr.code !== 0 || tr.out.trim() !== baseSha) return hold(`${CONFIG_PATH} on origin/${q.base} cannot be read: the tracking ref does not match the commit just fetched`, 'verification');
  const view = () => ghJson(['pr', 'view', String(f.pr.number), '--json', 'state,isDraft,mergeStateStatus,headRefOid,headRefName,baseRefName,mergeCommit,autoMergeRequest,isCrossRepository'], 'gh pr view');
  let v = view();
  if (v.isCrossRepository || v.headRefName !== f.branch || v.baseRefName !== q.base) die(`PR #${f.pr.number} is ${v.headRefName} -> ${v.baseRefName}${v.isCrossRepository ? ' (from a fork)' : ''}, expected ${f.branch} -> ${q.base} in this repository`);
  if (v.state === 'MERGED' && v.headRefOid === f.ci_sha) return merged(q, f, v.mergeCommit?.oid, ['GitHub had already merged this PR (an earlier run was interrupted)']);
  // Policy in force is the config on origin/<base> now, for every state (checked after the already-merged recovery so a hand-merged
  // PR still resolves). The queue's `policy` copy is never consulted below: a forged copy has no effect.
  const bc = baseConfigNow(q.base, baseSha);
  if (!bc) return hold(`${CONFIG_PATH} on origin/${q.base} cannot be read (missing ref or invalid): not assuming defaults; fix it, then retry`, 'verification');
  const required = bc.verification.required;
  if (required && f.state === 'ci_passed') die(`verification is required by ${CONFIG_PATH} on origin/${q.base}: ${f.id} must be verified before it can merge`);
  const pq = { ...q, policy: bc }; // base policy for ciFiles / isIgnored
  // Verified mode: the queue holds the override fields and the run flags, so it must live where the builder cannot write (FACTORY_HOME).
  if (required && !queueInHome()) return hold(`verification is required but the queue file is not under FACTORY_HOME (it may be builder-writable): run merges through the factory driver`, 'verification');
  if (q.protected_base || isProtectedBranch(q.base, bc.protected_branches)) return hold(`"${q.base}" is a protected branch in this project's config (protected_branches): this skill never merges into it. The PR is ready for a person`);
  if (!q.merge) return hold('merging was not authorised for this run (config merge.mode is "pr-only" and --merge was not given): the PR is ready for you');
  // The build plan asked for a person on this feature (it can add a hold, never remove one).
  if (f.plan_hold === 'human') return hold(`the build plan says a person reviews ${f.id} before it merges${f.plan_note ? `: ${flat(f.plan_note, 120)}` : ''}`);
  // Review gate: a pass recorded for exactly the commit that passed CI. The verdict is written by `deliver reviewed` (the lead, from a
  // fresh-context reviewer), so this is tamper-evident, not tamper-proof. Not a hold: the next step is the review, not a person.
  // Only a pass of a newer commit clears a failed review: a pushed commit alone does not show that the findings are gone.
  if (f.review?.verdict === 'fail' && f.review.head !== f.ci_sha) die(`the review of ${String(f.review.head).slice(0, 8)} failed: ${f.id} needs a new review of ${String(f.ci_sha).slice(0, 8)}, then "deliver reviewed ${f.id} --verdict pass|fail --head ${f.ci_sha}"`);
  if (f.review?.verdict === 'fail' && f.review.head === f.ci_sha) die(`the review of ${String(f.ci_sha).slice(0, 8)} failed: run "deliver reviewed ${f.id} --verdict fail --head ${f.ci_sha} --findings FILE" again now that CI has passed, and fix the findings`);
  if (bc.review.required && !(f.review?.verdict === 'pass' && f.review.head === f.ci_sha)) die(`review is required by ${CONFIG_PATH} on origin/${q.base}: ${f.id} has no passing review for ${String(f.ci_sha).slice(0, 8)}; run the independent review, then "deliver reviewed ${f.id} --verdict pass --head ${f.ci_sha}"`);
  if (og('cat-file', '-e', `${f.ci_sha}^{commit}`).code !== 0) must(fetchRef(q, oUrl, f.branch, driver), 'git fetch');
  let ci = null; // recomputed on the verified commit with gitSafe, renames included; a git failure holds (after the gate, below)
  // Grafts, a shallow file or replace refs change what the diff (and so the hold list) is computed from: they leave ci null.
  try { checkRepoMetadata(root, { skip: ['commit-graph', 'commit-graphs', 'config.worktree', 'alternates', 'http-alternates'] }); checkNoReplaceRefs(root); ci = [...new Set([...(f.ci_files || []), ...ciFilesAt(pq, f.ci_sha)])]; } catch { /* ci stays null */ }
  // review.hold_mode "review" (interactive loop only): an independent review of the commit that passed CI clears hold_paths changes, and a
  // tier-3 change that merge.allow_tier3 allowed, in place of a person. The verified (factory) mode keeps the evaluator's verdict.
  const reviewMode = bc.review.hold_mode === 'review' && !required;
  const reviewed = f.review?.verdict === 'pass' && f.review.head === f.ci_sha;
  const needReview = (why) => die(`${why}: ${f.id} has no passing review for ${String(f.ci_sha).slice(0, 8)}; run the independent review, then "deliver reviewed ${f.id} --verdict pass|fail --head ${f.ci_sha}"`);
  // T3 needs the opt-in AND a passing verdict: the evaluator's verdict, or in review mode the independent review's. With verification required every feature needs the evaluator's.
  if (f.tier === 'T3' && !q.merge_t3) return hold('T3 work (auth, data, migrations or public API) needs a person to review before merge');
  // In review mode there is no evaluator verdict, so the opt-in must still be on the base branch now, not only when the run started.
  if (f.tier === 'T3' && reviewMode && !bc.merge.allow_tier3) return hold(`T3 work needs a person: merge.allow_tier3 is not true in ${CONFIG_PATH} on origin/${q.base} (--merge-t3 alone does not apply when review.hold_mode is "review")`);
  if (f.tier === 'T3' && reviewMode) {
    if (!reviewed) needReview('T3 work is cleared by an independent review (review.hold_mode "review")');
    let hits;
    // An ordinary clone has a commit-graph, so it is not refused here but not read either; anything that rewrites history is refused.
    try {
      checkRepoMetadata(root, { skip: ['commit-graph', 'commit-graphs'] }); checkNoReplaceRefs(root);
      hits = antiGamingHits(q, f, bc, f.ci_sha);
    } catch { return hold('T3 work: anti-gaming checks could not run on the merge commit (fail-closed): a person reviews and merges it'); }
    if (classify(hits, 'merge') !== 'clean') return hold(`T3 work: anti-gaming check ${holdReason(hits).ids.join(', ')} hit on the merge commit: a person reviews and merges it`); // no override here: the queue of an interactive run is writable by the builder
  }
  else if (required || f.tier === 'T3') {
    if (required && (v.state !== 'OPEN' || v.isDraft)) die(`PR #${f.pr.number} is ${v.isDraft ? 'a draft' : v.state}`);
    // Required: the verdict must be for the PR head as GitHub reports it now, and that must be the commit CI passed on.
    const headSha = required ? v.headRefOid : f.ci_sha;
    if (required && !(SHA.test(String(headSha)) && headSha === f.ci_sha)) return hold(`the PR head moved after verification (or cannot be resolved): ${f.id} is verified for ${String(f.ci_sha).slice(0, 8)} only; retry to run CI and verification again`, 'verification');
    try { gatePreflight(); } catch { return hold('verification gate: this checkout is not a trusted clone (git config outside the allowlist, or planted grafts, shallow, alternates or config.worktree), so no verdict can be checked here: run merge from the driver-owned clone', 'verification'); }
    let g;
    try { g = verdictGate(q, f, bc, headSha); } catch { g = { why: 'verification gate: the verdict could not be checked (fail-closed)', kind: 'verification' }; }
    if (g) return hold(`${f.tier === 'T3' && !required ? 'T3 work: ' : ''}${g.why}`, g.kind, g.kind === 'antigaming' ? { sha: headSha, ids: g.ids || [] } : null);
  }
  if (!ci) return hold('the changed files could not be listed on the verified commit (fail-closed): a person reviews it', 'verification');
  // In review mode a path that only matches hold_paths is cleared by the review; CI and ownership files, the config file and
  // review.human_paths always wait for a person, and so does anything the base config no longer lists (stay on the safe side).
  const reviewable = (x) => reviewMode && matchesAny(x, bc.hold_paths) && !touchesCi([x]).length && !PROTECTED_FILES.includes(x.toLowerCase()) && !matchesAny(x, bc.review.human_paths);
  const humanFiles = ci.filter((x) => !reviewable(x));
  const viaReview = ci.filter(reviewable);
  if (humanFiles.length) return hold(`the change touches CI or ownership files (${humanFiles.slice(0, 3).join(', ')}): a person must review it`);
  if (viaReview.length && !reviewed) needReview(`the change touches hold_paths paths (${viaReview.slice(0, 3).join(', ')}), which an independent review clears (review.hold_mode "review")`);
  if (v.state !== 'OPEN' || v.isDraft) die(`PR #${f.pr.number} is ${v.isDraft ? 'a draft' : v.state}`);
  if (v.headRefOid !== f.ci_sha) { transition(f, 'pr_open'); save(q); return outcome({ id: f.id, result: 'stale', reason: 'the PR head changed after CI passed: wait for CI again', next: 'ci' }); }
  // Do not trust the state file for "CI passed": ask GitHub again about this exact commit, whatever the file says.
  const needed = q.checks.length ? q.checks : requiredOf(f.pr.number).filter((n) => !isIgnored(pq, n));
  const now = new Map(checksOf(f.pr.number).filter((c) => !isIgnored(pq, c.name)).map((c) => [lc(c.name), c.bucket]));
  const bad = [...now.values()].some((x) => ['fail', 'cancel', 'pending'].includes(x)) || needed.some((n) => now.get(lc(n)) !== 'pass');
  if (bad || (!needed.length && !q.no_ci)) return hold('GitHub does not show the required checks passing on this commit: a person decides');
  if (v.autoMergeRequest) return hold('auto-merge or a merge queue is already enabled on this PR: a person decides');
  for (let i = 0; v.mergeStateStatus === 'UNKNOWN' && i < 5; i++) { sleep(Number(opt.settle ?? 2) * 1000); v = view(); } // GitHub computes this lazily
  if (v.mergeStateStatus === 'BEHIND') {
    f.update_rounds = (f.update_rounds || 0) + 1;
    if (f.update_rounds > 2) return hold('the base keeps moving: the branch was updated twice already');
    must(gh('pr', 'update-branch', String(f.pr.number)), 'gh pr update-branch'); transition(f, 'pr_open'); save(q);
    return outcome({ id: f.id, result: 'updated', reason: 'the branch was behind the base and was updated on GitHub: wait for CI again', next: 'ci' });
  }
  if (v.mergeStateStatus === 'DIRTY' && !driver && !f.adopted && (f.syncs || 0) < SYNCS_MAX) return outcome({ id: f.id, result: 'conflict', state: f.state, reason: 'merge conflict with the base branch', next: `sync ${f.id}` });
  if (v.mergeStateStatus === 'DIRTY') { block(q, f, 'merge conflict with the base branch'); return outcome({ id: f.id, state: f.state, reason: f.reason }); }
  if (v.mergeStateStatus === 'UNSTABLE') return hold('a non-required check is failing: a person decides');
  if (!['CLEAN', 'HAS_HOOKS'].includes(v.mergeStateStatus)) return hold(`GitHub reports the PR is "${v.mergeStateStatus}" (required reviews, required checks or branch protection): a person must act`);
  const m = gh('pr', 'merge', String(f.pr.number), '--squash', '--match-head-commit', f.ci_sha);
  const after = view();
  if (after.state === 'MERGED') return merged(q, f, after.mergeCommit?.oid, m.code === 0 ? [] : ['gh reported an error after the merge went through; verified on GitHub']);
  if (after.autoMergeRequest) { gh('pr', 'merge', String(f.pr.number), '--disable-auto'); return hold('GitHub queued the merge or enabled auto-merge instead of merging now; auto-merge was switched off. A person decides'); }
  return hold(m.code !== 0 ? `gh pr merge refused: ${flat(m.err || m.out, 160)}` : `gh pr merge returned success but the PR is "${after.state}"`);
};
function merged(q, f, sha, warn = []) {
  const more = hasMoreParts(f);
  const was = { branch: f.branch, pr: f.pr, part: f.part || 1 };
  f.merged_sha = sha || null;
  if (more) advancePart(f, sha, 'merged'); else transition(f, 'merged');
  gitNet('push', 'origin', '--delete', was.branch); // best effort: many repos delete merged branches themselves
  if (gitNet('fetch', 'origin').code !== 0) warn.push(`could not fetch origin; the next feature will fetch again`);
  if (git('checkout', '--detach', '--no-overwrite-ignore', OR(q.base)).code !== 0) warn.push(`could not move to origin/${q.base}; check the remote before the next feature`); // the already-fetched ref is used even when the fetch failed, so the feature branch can be deleted below
  if (git('rev-parse', '--verify', '--quiet', `refs/heads/${was.branch}`).code === 0) git('branch', '-D', was.branch);
  save(q);
  emit({ id: f.id, state: f.state, pr: was.pr.url, merged_sha: sha || null, ...(more ? { part_merged: was.part, parts_total: f.parts_total, next: 'next' } : {}), ...(warn.length ? { warnings: warn } : {}) });
}

C.retry = () => { // a feature held for a CI reason goes back to waiting for CI, with the run's CI policy changed on purpose
  const q = load(); const f = item(q);
  need(f, 'awaiting_human', 'blocked');
  const wasBlocked = f.state === 'blocked';
  // A budget hold is released by raising the cap (the driver continues the step it was parked in), never by a CI retry.
  if (!wasBlocked && f.hold_kind === 'budget') die(`${f.id} is held for its budget: run "factory run --raise-budget ${f.id}" to raise its cap and continue it`);
  if (!f.pr) die(`${f.id} has no PR`);
  const anti = !wasBlocked && f.hold_kind === 'antigaming';
  const note = flat(opt.note, 500);
  if (wasBlocked) {
    // Reviving a blocked feature is for a PR a person fixed by hand: the note says what was fixed, and two revivals at most, so an
    // agent cannot retry a failing feature forever. A blocked feature without a PR (the build never produced one) is skipped or reset.
    if (!note || note.startsWith('--')) die(`${f.id} is blocked: retry needs --note "<what was fixed by hand>"; it is recorded on the feature`);
    if ((f.revivals || 0) >= 2) die(`${f.id} was revived twice already; skip it (deliver skip) or reset the run`);
  }
  if (anti) {
    // A human decision: needs a real terminal (no env var or flag can stand in for one; the builder controls its own environment).
    if (!(process.stdin.isTTY && process.stdout.isTTY)) die(`${f.id} is held by an anti-gaming rule: only a person at an interactive terminal can override it`);
    if (!note || note.startsWith('--')) die(`${f.id} is held by an anti-gaming rule: retry needs --note "<why this is acceptable>"; it is recorded on the feature`);
  }
  const v = ghJson(['pr', 'view', String(f.pr.number), '--json', 'state,headRefOid'], 'gh pr view');
  if (v.state !== 'OPEN') die(`PR #${f.pr.number} is ${v.state}`);
  if (anti) { // valid only for the commit that was held and only for the G-ids it was held for: see overrideValid
    const held = f.hold_sha || f.ci_sha;
    if (!SHA.test(String(held))) die(`${f.id} has no held commit recorded; an override cannot be bound to one`);
    if (v.headRefOid !== held) die(`${f.id}: the PR head moved since the hold (held ${held.slice(0, 8)}, now ${flat(v.headRefOid, 40).slice(0, 8)}): an override covers only the held commit; the new commits need CI, verification and the anti-gaming checks again`);
    const ids = Array.isArray(f.hold_ids) ? f.hold_ids.filter((x) => /^G[1-7]$/.test(x)) : [];
    console.error(`override for ${f.id}: commit ${held}, anti-gaming checks ${ids.length ? ids.join(', ') : '(none recorded: nothing will be waived)'}`);
    f.override_note = note; f.override_sha = held; f.override_ids = ids; f.hold_kind = null;
  }
  if (opt['no-ci']) q.no_ci = true;
  if (opt.checks) q.checks = parseList(opt.checks);
  q.stop = null;
  // Phase 1c: releasing the refusal after the infra holds were used up gives the feature its infra holds back (a person fixed Docker).
  if (f.hold_kind === 'infra_limit') f.infra_holds = 0;
  const wasReview = f.hold_kind === 'review';
  f.hold_kind = null; delete f.budget_hold;
  // Phase 4: a person looked at the feature; the convergence stop starts counting again from the next failure.
  f.fail_sigs = [];
  if (wasBlocked) { f.revivals = (f.revivals || 0) + 1; f.revive_note = note; f.ci_waited_s = 0; f.timeouts = 0; f.evaluator_holds = 0; f.resumes = 0; f.interrupted_resumes = 0; delete f.interrupted; } // a person fixed it: CI gets a fresh waiting budget
  if (wasReview) { f.review_rounds = 0; f.review_sigs = []; f.review = null; } // a person looked at the findings: the review rounds start again
  transition(f, 'pr_open', 'retry');
  save(q);
  emit({ id: f.id, state: f.state, no_ci: q.no_ci, checks: q.checks, next: 'ci' });
};

// The factory driver parks a feature for a person (an anti-gaming hit at built, a verification that could not reach a verdict, ...),
// so the transition goes through save() and gets its run record. Only from a trusted queue (under FACTORY_HOME). An anti-gaming hold
// records the held commit and the G-ids, so `retry --note` can override exactly those.
C.hold = () => {
  const q = load(); const f = item(q);
  if (!queueInHome()) die('hold is a factory driver command: the queue file must be a private file under FACTORY_HOME');
  if (!(TRANSITIONS[f.state] || []).includes('awaiting_human')) die(`${f.id} is "${f.state}", which cannot wait for a person`);
  const reason = flat(opt.reason);
  if (!reason) die('--reason is required');
  const kind = opt.kind === undefined ? null : String(opt.kind);
  if (kind !== null && !/^[a-z_]{1,32}$/.test(kind)) die('--kind must be 1-32 characters of a-z and _');
  // A running step (building, fixing) can only be parked by the run-control budget; every other hold there is the driver's attention-and-stop path.
  if ((f.state === 'building' || f.state === 'fixing') && kind !== 'budget') die(`${f.id} is "${f.state}", which cannot wait for a person`);
  // ci_failed and verify_failed: only the driver's convergence stop (the same failure after a fix round) parks them (Phase 4).
  if ((f.state === 'ci_failed' || f.state === 'verify_failed') && kind !== 'no_progress') die(`${f.id} is "${f.state}", which waits for a person only when its fix loop repeats the same failure (--kind no_progress)`);
  if (kind === 'budget') {
    // ci_passed: the verification cap (budgets.feature.verify_tokens) ran out before or during the ui evaluator sessions (U48).
    if (!['building', 'fixing', 'ci_passed'].includes(f.state)) die(`${f.id} is "${f.state}", which cannot be held for a budget (only building, fixing and ci_passed)`);
    f.budget_hold = { from: f.state }; f.budget_hit = true; // sticky: survives the unhold
  }
  if (kind === 'antigaming') {
    const ids = parseList(opt.ids).filter((x) => /^G[1-7]$/.test(x));
    if (!SHA.test(String(opt.sha || '')) || !ids.length) die('an anti-gaming hold needs --sha <40-hex> and --ids G1..G7');
    f.hold_sha = opt.sha; f.hold_ids = [...new Set(ids)].sort();
  }
  f.hold_kind = kind;
  transition(f, 'awaiting_human', reason);
  save(q);
  outcome({ id: f.id, state: f.state, hold_kind: kind });
};

// Resumes a budget hold: back to the step it was parked in. building and fixing are marked interrupted so the driver continues that
// step from the branch; ci_passed is not (no builder step was interrupted: the driver verifies the same PR head again).
C.unhold = () => {
  const q = load(); const f = item(q);
  if (!queueInHome()) die('unhold is a factory driver command: the queue file must be a private file under FACTORY_HOME');
  if (f.state !== 'awaiting_human' || f.hold_kind !== 'budget') die(`${f.id} is not held for a budget (state "${f.state}", hold_kind ${JSON.stringify(f.hold_kind ?? null)})`);
  const to = opt.to;
  const STEPS = ['building', 'fixing', 'ci_passed'];
  if (!STEPS.includes(to)) die('--to must be building, fixing or ci_passed');
  const from = f.budget_hold?.from;
  if (!STEPS.includes(from)) die(`${f.id} has no building, fixing or ci_passed budget hold recorded`);
  if (to !== from) die(`${f.id} was held from "${from}": --to must be ${from}`);
  delete f.budget_hold; f.hold_kind = null;
  if (to !== 'ci_passed') f.interrupted = { kind: 'budget', step: to === 'building' ? 'build' : 'fix', ts: new Date().toISOString() };
  transition(f, to, 'budget hold released');
  save(q);
  emit({ id: f.id, state: f.state, ...(f.interrupted ? { interrupted: f.interrupted } : {}) });
};

C.block = () => {
  const q = load(); const f = item(q);
  if (!flat(opt.reason)) die('--reason is required');
  if (['merged', 'skipped', 'blocked'].includes(f.state)) die(`${f.id} is already ${f.state}`);
  if (f.state === 'queued' || f.state === 'awaiting_human') { transition(f, f.state === 'queued' ? 'blocked' : 'skipped', flat(opt.reason)); save(q); return emit({ id: f.id, state: f.state }); }
  block(q, f, opt.reason);
  emit({ id: f.id, state: f.state, note: 'uncommitted work was stashed; parked detached on origin/<base>' });
};
C.skip = () => {
  const q = load(); const f = item(q);
  if (!flat(opt.reason)) die('--reason is required');
  if (['queued', 'blocked', 'awaiting_human'].includes(f.state)) transition(f, 'skipped', flat(opt.reason));
  else die(`${f.id} is "${f.state}"; block it first`);
  save(q);
  emit({ id: f.id, state: f.state });
};

C.status = () => {
  const q = load(); const before = JSON.stringify(q);
  refresh(q); if (JSON.stringify(q) !== before) save(q);
  const stop = runStop(q);
  const out = { repo: q.repo, base: q.base, protected_base: q.protected_base, merge: q.merge, no_ci: q.no_ci, checks: q.checks, stop: stop || null, summary: counts(q), waiting: waiting(q), features: q.features.map(pub), ...lessonsPart(q.repo) };
  if (opt.json) return emit(out);
  for (const f of q.features) console.log(`${f.id}  ${f.state.padEnd(15)} ${f.pr ? f.pr.url : ''}${f.reason ? `  (${f.reason})` : ''}`);
  if (stop) console.log(`STOPPED: ${stop}`);
};

// ---- status issue (config status_issue) ------------------------------------------------------------------------------
// One pinned GitHub issue, a view of the specs on origin/<base>, this run's queue and open PRs. It is never read back as state, and a
// problem with it never changes what a command did: updatePage() returns { problem } and does not exit.
const PAGE_MS = 20000;
let pageHost = 'github.com';
const ghPage = (...a) => run('gh', [...a, '--repo', REPO], { GH_HOST: pageHost, ...GH_ENV }, PAGE_MS);
function pageBody(q, { base, config }) {
  // The page is about this checkout's repository: never publish it to another repository or host that gh happens to resolve.
  const url = git('config', '--get', 'remote.origin.url').out;
  pageHost = config.github.host;
  if (remoteHost(url) !== pageHost.toLowerCase() || !new RegExp(`[/:]${REPO.toLowerCase().replace(/[.]/g, '\\.')}$`).test(url.toLowerCase().replace(/\/+$/, '').replace(/\.git$/, ''))) throw new Error(`git's origin (${shownUrl(url)}) is not ${REPO} on ${pageHost}`);
  const ref = OR(base); const dir = config.features_dir.replace(/\/+$/, '');
  const ls = git('ls-tree', '-z', ref, '--', `${dir}/`);
  if (ls.code !== 0) throw new Error(`the specs on origin/${base} could not be listed`);
  const files = ls.out.split('\0').map((l) => /^100(?:644|755) blob ([0-9a-f]+)\t(.*)$/s.exec(l)).filter(Boolean).map(([, oid, p]) => ({ oid, id: /^(FEATURE-\d+)\.md$/.exec(path.posix.basename(p))?.[1] })).filter((x) => x.id);
  const cat = spawnSync('git', ['cat-file', '--batch'], { cwd: root, input: files.map((x) => `${x.oid}\n`).join(''), maxBuffer: 64 * 1024 * 1024 });
  if (cat.status !== 0) throw new Error(`the specs on origin/${base} could not be read`);
  const specs = []; let at = 0;
  for (const x of files) {
    const nl = cat.stdout.indexOf(10, at); const size = Number(cat.stdout.toString('utf8', at, nl).split(' ')[2]);
    if (nl === -1 || !Number.isInteger(size)) throw new Error('git cat-file gave an unexpected answer');
    specs.push(specInfo(x.id, cat.stdout.toString('utf8', nl + 1, nl + 1 + size))); at = nl + 1 + size + 1;
  }
  const log = git('log', '-p', '-U0', '--no-ext-diff', '--no-textconv', '--no-color', '--src-prefix=a/', '--dst-prefix=b/', '--format=%x01%cs%x02%s', '-G^delivery:', ref, '--', `${dir}/`);
  if (log.code !== 0) console.error('warning: status issue: delivery dates are missing (the spec history could not be read)');
  const delivered = log.code === 0 ? parseDelivered(log.out) : new Map();
  // Open PRs of features this machine has no queue for. A fork can use any branch name, so its PRs do not count.
  const prs = new Map();
  const r = ghPage('pr', 'list', '--state', 'open', '--base', base, '--limit', '500', '--json', 'number,headRefName,isCrossRepository');
  if (r.code !== 0) throw new Error(`gh pr list failed: ${flat(r.err || r.out)}`);
  for (const p of JSON.parse(r.out)) {
    const n = p.isCrossRepository ? null : String(p.headRefName).startsWith(config.branch_prefix) && /^feature-(\d+)(?:-|$)/i.exec(String(p.headRefName).slice(config.branch_prefix.length))?.[1];
    if (n && Number.isInteger(p.number)) prs.set(`FEATURE-${n}`, p.number);
  }
  const groups = sortPage({ specs, features: q?.features || [], prs, delivered });
  return renderPage(groups, { web: `https://${config.github.host}/${REPO}`, base, dir, now: new Date() });
}
function updatePage(q, where) {
  try {
    const body = pageBody(q, where);
    const l = ghPage('issue', 'list', '--author', '@me', '--state', 'all', '--limit', '1000', '--json', 'number,title,state,url');
    if (l.code !== 0) return { problem: `gh issue list failed: ${flat(l.err || l.out)}` };
    const named = JSON.parse(l.out).filter((i) => i.title === PAGE_TITLE).slice(0, 10);
    for (const i of named) {
      const v = ghPage('issue', 'view', String(i.number), '--json', 'body');
      if (v.code !== 0) return { problem: `gh issue view failed: ${flat(v.err || v.out)}` };
      i.body = JSON.parse(v.out).body;
    }
    const have = findIssue(named);
    if (have && have.state !== 'OPEN') return { issue: have.url, updated: false, note: 'the issue is closed, so it is not updated; reopen it to resume' };
    if (have) {
      if (samePage(have.body, body)) return { issue: have.url, updated: false };
      const e = ghPage('issue', 'edit', String(have.number), '--body', body);
      return e.code === 0 ? { issue: have.url, updated: true } : { problem: `gh issue edit failed: ${flat(e.err || e.out)}` };
    }
    const c = ghPage('issue', 'create', '--title', PAGE_TITLE, '--body', body);
    const url = /https:\/\/\S+\/issues\/(\d+)/.exec(c.out);
    if (c.code !== 0 || !url) return { problem: `gh issue create failed: ${flat(c.err || c.out)}` };
    // Locked so only people with write access can comment; pinned so it is easy to find. Neither is worth failing for.
    const warnings = [['lock', 'locked'], ['pin', 'pinned']].filter(([v]) => ghPage('issue', v, url[1]).code !== 0).map(([, w]) => `the issue could not be ${w}; do it by hand on GitHub`);
    return { issue: url[0], created: true, updated: true, ...(warnings.length ? { warnings } : {}) };
  } catch (e) { return { problem: flat(e.message) }; }
}

const baseConfig = (base) => { try { const { config, errors } = parseConfig(JSON.parse(git('show', `${OR(base)}:${CONFIG_PATH}`).out)); return errors.length ? null : config; } catch { return null; } };
// After a command that saved the run, also when it then stopped with an error. The setting is the one on the base branch as last fetched.
function flushPage() {
  if (!saved || cmd === 'status' || cmd === 'page' || !curQ) return;
  saved = false;
  REPO = curQ.repo; // init has not pinned it yet
  const config = baseConfig(curQ.base); // unreadable or absent: off
  if (config?.status_issue !== true) return;
  const r = updatePage(curQ, { base: curQ.base, config });
  for (const w of [...(r.problem ? [r.problem] : []), ...(r.warnings || [])]) console.error(`warning: status issue: ${w}`);
}

// `deliver page` updates the issue now; `--dry-run` prints the page and changes nothing. Neither writes the queue.
C.page = () => {
  if (git('rev-parse', '--show-toplevel').code !== 0) die('not a git repository');
  const { config: own, errors } = parseConfig(readConfigFile());
  if (errors.length) die(`${CONFIG_PATH}: ${errors.join('; ')}`);
  let q = null;
  if (fs.existsSync(file)) q = load(); // also selects the account and the repository
  else {
    useAccount(own.github.account, own.github.host);
    const repo = ghJson(['repo', 'view', '--json', 'nameWithOwner,defaultBranchRef'], 'gh repo view');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.nameWithOwner || '')) die('gh repo view gave no repository name');
    REPO = repo.nameWithOwner;
    own.base ||= repo.defaultBranchRef?.name;
  }
  // A factory driver keeps its own queue. A live one is the current run; else the one written last. Read only.
  const fq = path.join(factoryHome(), 'queues', `${repoKey(REPO)}.json`);
  let live = false; try { live = inspect(repoKey(REPO), { home: factoryHome() }).state === 'live'; } catch { /* no lock */ }
  if (!queueOverride && fs.existsSync(fq) && (!q || live || fs.statSync(fq).mtimeMs > fs.statSync(file).mtimeMs)) {
    const d = readJson(fq);
    if (d && d.repo === REPO && Array.isArray(d.features)) q = { base: d.base, features: d.features.filter((f) => f && FEATURE_ID.test(f.id) && f.state in TRANSITIONS) };
  }
  const base = q?.base || own.base;
  if (!validRef(base)) die(`could not determine a valid base branch; set "base" in ${CONFIG_PATH}`);
  must(gitNet('fetch', 'origin'), 'git fetch');
  const config = baseConfig(base);
  if (q?.policy) refresh(q); // in memory: a PR somebody merged by hand shows as delivered
  if (opt['dry-run']) return console.log(pageBody(q, { base, config: config || own }));
  if (!config?.status_issue) die(`the status issue is off: set "status_issue": true in ${CONFIG_PATH} and merge it to ${base} (deliver page --dry-run shows the page)`);
  const r = updatePage(q, { base, config });
  if (r.problem) die(`the status issue was not updated: ${r.problem}`);
  emit(r);
};

// ---- lessons: mistakes that keep coming back (lib/lessons.mjs). Local files under FACTORY_HOME only; nothing here reaches GitHub ----
const STORE_MAX = 5 * 1024 * 1024;
function readStore(kind, key) {
  const f = storeFile(kind, key);
  let st; try { st = fs.lstatSync(f); } catch { return []; }
  if (!st.isFile() || st.size > STORE_MAX) throw new Error(`${kind}/${key}.jsonl under FACTORY_HOME is not a regular file of at most 5 MB`);
  return lessons.parseLines(fs.readFileSync(f, 'utf8'));
}
const lessonsOf = (key) => { const events = readStore('lessons', key); return { key, events, ...lessons.fold(readStore('findings', key), events) }; };
function allLessons() {
  const keys = new Set();
  for (const kind of ['findings', 'lessons']) { try { for (const n of fs.readdirSync(path.join(factoryHome(), kind))) if (/^[A-Za-z0-9_-][A-Za-z0-9._-]*\.jsonl$/.test(n)) keys.add(n.slice(0, -6)); } catch { /* none yet */ } }
  const repos = []; const unreadable = []; // another product's unreadable file never stops this one, but it is named
  for (const k of keys) { try { repos.push(lessonsOf(k)); } catch { unreadable.push(k); } }
  return { repos, unreadable };
}
const sharedOf = (repos, key) => lessons.shared(repos).filter((s) => s.seen_in.includes(key) || s.fixed_in.includes(key));
// Best effort: a problem with these files never stops a run.
function lessonsNote(repo) {
  try {
    const key = repoKey(repo); const { repos, unreadable } = allLessons();
    const own = repos.find((r) => r.key === key);
    const n = own ? lessons.attention(own, sharedOf(repos, key)) : null;
    return unreadable.length ? { ...n, unreadable } : n;
  } catch { return null; }
}
const lessonsPart = (repo) => { const n = lessonsNote(repo); return n ? { lessons: { ...n, next: 'deliver lessons' } } : {}; };
// The repository of this folder without asking GitHub: the run's, else the one origin points at.
function lessonsRepo() {
  const q = fs.existsSync(file) ? readJson(file) : null;
  const name = typeof q?.repo === 'string' ? q.repo : /[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(git('config', '--get', 'remote.origin.url').out)?.[1];
  if (!name || !/^[\w-][\w.-]*\/[\w.-]+$/.test(name)) die('cannot tell which repository this is: run it inside the project, with a GitHub remote named origin');
  return name;
}
C.lessons = () => {
  const repo = lessonsRepo(); const key = repoKey(repo);
  const now = lessonsOf(key);
  const known = (p) => now.patterns.find((x) => x.pattern === p);
  const text = (name, max = 300) => { const v = opt[name] === true ? '' : flat(noSecrets(opt[name]), Infinity); if (!v) die(`--${name} is required`); if (v.length > max) die(`--${name} is longer than ${max} characters: shorten it`); return v; };
  const link = () => { let u; try { u = new URL(String(opt.ref)); } catch { /* below */ } if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash || u.href.length > 300 || noSecrets(u.href.replace(/\b[0-9a-f]{40}\b/g, '')) !== u.href.replace(/\b[0-9a-f]{40}\b/g, '')) die('--ref must be a plain web link (at most 300 characters, without a login, a secret, "?" or "#")'); return u.href; };
  const name = (v) => { if (!lessons.isPattern(v)) die('a pattern is 2 to 8 lower-case words joined by "-", at most 60 characters, for example money-rounding-off-by-one'); return v; };
  const write = (event, o) => { const e = { kind: 'lesson', event, ts: new Date().toISOString(), ...o }; if (!appendRecordTo(storeFile('lessons', key), e)) die('could not write under FACTORY_HOME/lessons'); };
  const show = (p) => { const x = lessonsOf(key).patterns.find((y) => y.pattern === p); emit({ pattern: p, state: x.state, features: x.count }); };
  const target = () => { const p = name(pos[2]); const x = known(p); if (!x) die(`no mistake named "${p}" is recorded for ${repo}`); return x; };
  if (arg === 'label') {
    const p = name(opt.pattern); const all = String(pos[2] || '').split(',').filter(Boolean);
    const ids = new Set(readStore('findings', key).map(lessons.findingId));
    if (!all.length || all.some((i) => !ids.has(i))) die('name one or more finding ids as "deliver lessons" prints them');
    for (const finding of all) write('label', { finding, pattern: p });
    return show(p);
  }
  if (arg === 'add') {
    const p = name(opt.pattern);
    if (!lessons.SOURCES.includes(opt.source)) die(`--source must be one of: ${lessons.SOURCES.join(', ')} (review findings are recorded by "deliver reviewed")`);
    if (!FEATURE_ID.test(String(opt.feature))) die('--feature ID is required: repeats are counted per feature');
    write('seen', { pattern: p, source: opt.source, feature: opt.feature, title: text('title', 160) });
    return show(p);
  }
  if (arg === 'propose') {
    const x = target();
    if (!['due', 'came_back'].includes(x.state) && !(['watching', 'declined'].includes(x.state) && opt.note && opt.note !== true)) die(`"${x.pattern}" is ${x.state} (${x.count} feature(s)): a fix is proposed after ${lessons.REPEATS}, or when it came back after a fix, or earlier when the user asked for it (--note "<their words>")`);
    if (!['project', 'skill'].includes(opt.where)) die('--where must be project or skill');
    write('propose', { pattern: x.pattern, fix: text('fix', 600), where: opt.where, ...(opt.note ? { note: text('note') } : {}) });
    return show(x.pattern);
  }
  if (arg === 'decide') {
    const x = target();
    if (x.state !== 'proposed' && !(x.state === 'approved' && opt.verdict === 'declined')) die(`"${x.pattern}" is ${x.state}: propose a fix first`);
    if (!['approved', 'declined'].includes(opt.verdict)) die('--verdict must be approved or declined');
    write('decide', { pattern: x.pattern, verdict: opt.verdict, by: text('by', 60), note: text('note') });
    return show(x.pattern);
  }
  if (arg === 'fixed') {
    const x = target();
    if (x.state !== 'approved') die(`"${x.pattern}" is ${x.state}: only an approved fix can be recorded as delivered`);
    write('fixed', { pattern: x.pattern, ref: link() });
    return show(x.pattern);
  }
  if (arg === 'shared') {
    const x = target();
    const s = lessons.shared(allLessons().repos).find((y) => y.pattern === x.pattern);
    if (s?.state !== 'due') die(`"${x.pattern}" ${s ? `is ${s.state}` : 'has no delivered fix in any product yet'}: a shared fix is recorded once a second product shows a mistake fixed in one`);
    write('shared', { pattern: x.pattern, ref: link() });
    return emit({ pattern: x.pattern, shared: 'done' });
  }
  if (arg) die('lessons takes: label, add, propose, decide, fixed or shared');
  const { repos, unreadable } = allLessons();
  const sh = sharedOf(repos, key);
  const elsewhere = [...new Set(repos.filter((r) => r.key !== key).flatMap((r) => r.patterns.map((p) => p.pattern)))].filter((p) => !known(p)).sort();
  const clean1 = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? flat(v, 300) : v]));
  const patterns = now.patterns.map((p) => ({ ...p, seen: p.seen.map(clean1) }));
  const unlabelled = now.unlabelled.map(({ id, feature, pr, severity, file: at, title }) => clean1({ id, feature, pr, severity, file: at, title }));
  if (opt.json) return emit({ repo, repeats: lessons.REPEATS, patterns, unlabelled, shared: sh, other_products: elsewhere, unreadable });
  for (const k of unreadable) console.error(`warning: the records of ${k} under FACTORY_HOME cannot be read and are left out`);
  if (!patterns.length && !unlabelled.length && !elsewhere.length) return console.log('No mistakes recorded yet.');
  for (const p of patterns) {
    console.log(`${p.state.padEnd(9)}  ${p.pattern}  (${p.count} feature(s)${p.total !== p.count ? `, ${p.total} in all` : ''})`);
    for (const s of p.seen.slice(-5)) console.log(`             ${s.feature} ${s.source}: ${s.title}`);
    if (p.proposal && ['proposed', 'approved'].includes(p.state)) console.log(`             proposal (${flat(p.proposal.where, 10)}): ${flat(p.proposal.fix, 600)}`);
  }
  for (const s of sh.filter((x) => x.state !== 'done')) console.log(`shared: ${s.pattern} is fixed in ${s.fixed_in.length} product(s) and seen in ${s.seen_in.length}: ${s.state === 'due' ? 'propose it for the shared skills' : 'kept for the shared skills until a second product shows it'}`);
  if (elsewhere.length) console.log(`\nNames used in other products (reuse one for the same mistake): ${elsewhere.join(', ')}`);
  if (unlabelled.length) console.log('\nWithout a pattern:');
  for (const u of unlabelled) console.log(`  ${u.id}  ${u.feature} ${u.severity} ${u.file}: ${u.title}`);
};

C.reset = () => {
  if (!opt.yes) die('reset discards the run state (merged PRs stay merged on GitHub); pass --yes');
  const old = readJson(file);
  if (old && typeof old.repo === 'string') factoryGuard(old.repo);
  fs.rmSync(file, { force: true });
  const on = old && validRef(old.base) && baseConfig(old.base)?.status_issue === true;
  emit({ reset: true, ...(on ? { next: 'the status issue still shows the discarded run: "deliver page" updates it' } : {}) });
};

// ---- helpers ---------------------------------------------------------------------------------------------------------
const pub = (f) => ({ id: f.id, title: f.title, spec: path.relative(root, f.file), state: f.state, branch: f.branch, note: f.note, tier: f.tier, plan_hold: f.plan_hold, plan_note: f.plan_note, pr: f.pr?.url, fix_rounds: f.fix_rounds, ...(f.rechecks?.length ? { rechecks: f.rechecks.map(({ sha, reason, failed }) => ({ sha, reason, failed })) } : {}), ...(f.syncs ? { syncs: f.syncs } : {}), reason: f.reason, merged_sha: f.merged_sha, ci: f.ci, ...((f.parts_total || 1) > 1 ? { part: f.part || 1, parts_total: f.parts_total, part_scope: f.part_scopes?.[(f.part || 1) - 1], parts_done: f.parts_done } : {}) });
const counts = (q) => Object.fromEntries(Object.entries(summarize(q)).map(([k, v]) => [k, v.map((f) => f.id)]));

if (!C[cmd]) die(`unknown command "${cmd}". ${HELP}`);
try { await C[cmd](); } catch (e) { die(e.message); }
flushPage();
