// scripts/ci/install-browser.sh with made-up commands: `timeout` cannot stop root's apt-get, so a retry has to wait for it.
import { afterEach, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true }); });

/** `apt` holds the number of times pgrep still sees the old apt-get; an install fails while it is above 0, and the first one always fails. */
function install({ apt, patience = 5, starts = true }: { apt: number; patience?: number; starts?: boolean }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-install-')); dirs.push(dir);
  const cmd = (name: string, body: string) => fs.writeFileSync(path.join(dir, name), `#!/bin/bash\ncd "${dir}"\n${body}\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'apt'), '0');
  fs.mkdirSync(path.join(dir, '.cache/ms-playwright'), { recursive: true });
  cmd('timeout', `echo install >> log; if [ ! -e first ]; then touch first; echo ${apt} > apt; exit 124; fi; [ "$(cat apt)" = 0 ]`);
  cmd('pgrep', 'n=$(cat apt); [ "$n" -gt 0 ] || exit 1; echo $((n - 1)) > apt');
  cmd('sudo', 'echo "$*" >> log; [ "$1" = pkill ] && echo 0 > apt; exit 0');
  cmd('sleep', 'exit 0');
  cmd('node', starts ? 'exit 0' : 'exit 1');
  const r = spawnSync('bash', ['scripts/ci/install-browser.sh', 'firefox'], { encoding: 'utf8', env: { HOME: dir, PATH: `${dir}:/usr/bin:/bin`, APT_PATIENCE: String(patience), APT_POLL: '1' } });
  return { code: r.status, log: fs.readFileSync(path.join(dir, 'log'), 'utf8').trim().split('\n'), cache: fs.existsSync(path.join(dir, '.cache/ms-playwright')) };
}

it('waits for the apt-get of the attempt before, then the second attempt works and the downloaded browser is kept', () => {
  expect(install({ apt: 3 })).toEqual({ code: 0, log: ['install', 'install'], cache: true });
});

it('stops an apt-get that takes too long and repairs the package state before the next attempt', () => {
  expect(install({ apt: 99 })).toEqual({ code: 0, log: ['install', 'pkill -x apt-get|dpkg', 'dpkg --configure -a', 'install'], cache: true });
});

it('downloads a browser that does not start again, and fails after three attempts', () => {
  expect(install({ apt: 0, starts: false })).toEqual({ code: 1, log: ['install', 'install', 'install'], cache: false });
});
