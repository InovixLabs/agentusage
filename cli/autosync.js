// Background auto-sync with each OS's own scheduler: launchd (macOS), systemd user timer or cron (Linux),
// Task Scheduler (Windows). The job runs a private copy of this CLI in <home>/app, so it keeps working
// after npx clears its cache.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const LABEL = 'app.agentusage.sync';
const UNIT = 'agentusage-sync';
const MARK = '# agentusage-autosync';
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sh = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** Pure: what to write and run for a platform. `o` = { node, script, home, minutes, log, userHome, uid, systemd }. */
export function plan(platform, o) {
  const args = [o.node, o.script, 'sync', '--quiet'];
  if (platform === 'darwin') {
    const file = join(o.userHome, 'Library', 'LaunchAgents', `${LABEL}.plist`);
    const content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>${args.map((a) => `<string>${xml(a)}</string>`).join('')}</array>
  <key>EnvironmentVariables</key>
  <dict><key>AGENT_USAGE_HOME</key><string>${xml(o.home)}</string></dict>
  <key>StartInterval</key><integer>${o.minutes * 60}</integer>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>LowPriorityIO</key><true/>
  <key>StandardOutPath</key><string>${xml(o.log)}</string>
  <key>StandardErrorPath</key><string>${xml(o.log)}</string>
</dict>
</plist>
`;
    const domain = `gui/${o.uid}`;
    return {
      describe: `launchd agent ${LABEL} (every ${o.minutes} min)`,
      files: [{ path: file, content }],
      enable: [['launchctl', ['bootout', domain, file], true], ['launchctl', ['bootstrap', domain, file]]],
      disable: [['launchctl', ['bootout', domain, file], true]],
      remove: [file],
    };
  }
  if (platform === 'linux' && o.systemd) {
    const dir = join(o.userHome, '.config', 'systemd', 'user');
    const service = `[Unit]
Description=Agent Usage sync

[Service]
Type=oneshot
Environment=AGENT_USAGE_HOME=${o.home}
ExecStart=${args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}
StandardOutput=append:${o.log}
StandardError=append:${o.log}
Nice=10
`;
    const timer = `[Unit]
Description=Agent Usage sync every ${o.minutes} minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=${o.minutes}min
Persistent=true

[Install]
WantedBy=timers.target
`;
    return {
      describe: `systemd user timer ${UNIT}.timer (every ${o.minutes} min)`,
      files: [{ path: join(dir, `${UNIT}.service`), content: service }, { path: join(dir, `${UNIT}.timer`), content: timer }],
      enable: [['systemctl', ['--user', 'daemon-reload']], ['systemctl', ['--user', 'enable', '--now', `${UNIT}.timer`]]],
      disable: [['systemctl', ['--user', 'disable', '--now', `${UNIT}.timer`], true]],
      remove: [join(dir, `${UNIT}.service`), join(dir, `${UNIT}.timer`)],
    };
  }
  if (platform === 'linux') {
    const line = `*/${o.minutes} * * * * AGENT_USAGE_HOME=${sh(o.home)} ${args.map(sh).join(' ')} >> ${sh(o.log)} 2>&1 ${MARK}`;
    return { describe: `cron job (every ${o.minutes} min)`, cron: line, files: [], enable: [], disable: [], remove: [] };
  }
  if (platform === 'win32') {
    const tr = args.map((a) => `"${a}"`).join(' ');
    return {
      describe: `scheduled task AgentUsageSync (every ${o.minutes} min)`,
      files: [],
      enable: [['schtasks', ['/Create', '/F', '/SC', 'MINUTE', '/MO', String(o.minutes), '/TN', 'AgentUsageSync', '/TR', tr]]],
      disable: [['schtasks', ['/Delete', '/F', '/TN', 'AgentUsageSync'], true]],
      remove: [],
    };
  }
  throw new Error(`Auto-sync isn't supported on ${platform} — run \`agentusage watch\` instead`);
}

/** Replaces our line in a crontab, leaving everything else untouched. */
export function editCrontab(current, line) {
  const kept = current.split('\n').filter((l) => l.trim() && !l.includes(MARK));
  return [...kept, ...(line ? [line] : [])].join('\n') + '\n';
}

const run = ([cmd, args, mayFail]) => {
  try { execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { if (!mayFail) throw new Error(`${cmd} ${args.join(' ')} failed: ${String(e.stderr || e.message).trim()}`); }
};
const hasSystemd = () => { try { execFileSync('systemctl', ['--user', 'is-system-running'], { stdio: 'ignore' }); return true; } catch (e) { return e.status !== undefined && e.status !== 127 && existsSync('/run/systemd/system'); } };
const readCrontab = () => { try { return execFileSync('crontab', ['-l'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const writeCrontab = (text) => execFileSync('crontab', ['-'], { input: text });

function options(home, minutes) {
  return {
    node: process.execPath, script: join(home, 'app', 'bin.js'), home, minutes,
    log: join(home, 'autosync.log'), userHome: homedir(), uid: process.getuid?.() ?? 0,
    systemd: process.platform === 'linux' && hasSystemd(),
  };
}

/** Copies this CLI into <home>/app so the scheduled job doesn't depend on the npx cache. */
function installCopy(home) {
  const src = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const dest = join(home, 'app');
  mkdirSync(dest, { recursive: true });
  for (const f of ['bin.js', 'collect.js', 'autosync.js', 'package.json']) copyFileSync(join(src, f), join(dest, f));
}

export function enable(home, minutes = 30) {
  installCopy(home);
  const p = plan(process.platform, options(home, minutes));
  for (const f of p.files) { mkdirSync(dirname(f.path), { recursive: true }); writeFileSync(f.path, f.content); }
  if (p.cron) writeCrontab(editCrontab(readCrontab(), p.cron));
  p.enable.forEach(run);
  return p.describe;
}

export function disable(home) {
  let p;
  try { p = plan(process.platform, options(home, 30)); } catch { return; }
  p.disable.forEach(run);
  for (const f of p.remove) rmSync(f, { force: true });
  if (p.cron !== undefined) { const cur = readCrontab(); if (cur.includes(MARK)) writeCrontab(editCrontab(cur, null)); }
}

export function isEnabled() {
  if (process.platform === 'darwin') return existsSync(join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`));
  if (process.platform === 'linux') return existsSync(join(homedir(), '.config', 'systemd', 'user', `${UNIT}.timer`)) || readCrontab().includes(MARK);
  if (process.platform === 'win32') { try { execFileSync('schtasks', ['/Query', '/TN', 'AgentUsageSync'], { stdio: 'ignore' }); return true; } catch { return false; } }
  return false;
}
