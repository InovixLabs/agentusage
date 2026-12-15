import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editCrontab, plan } from './autosync.js';

const o = { node: '/usr/bin/node', script: '/h/.agent-usage/app/bin.js', home: '/h/.agent-usage', minutes: 30, log: '/h/.agent-usage/autosync.log', userHome: '/h', uid: 501 };

test('macOS: launchd agent runs the private copy every 30 min', () => {
  const p = plan('darwin', { ...o, home: '/h/a&b' });
  assert.equal(p.files[0].path, '/h/Library/LaunchAgents/app.agentusage.sync.plist');
  assert.match(p.files[0].content, /<string>\/usr\/bin\/node<\/string><string>\/h\/.agent-usage\/app\/bin.js<\/string><string>sync<\/string><string>--quiet<\/string>/);
  assert.match(p.files[0].content, /<integer>1800<\/integer>/);
  assert.match(p.files[0].content, /<string>\/h\/a&amp;b<\/string>/); // escaped
  assert.deepEqual(p.enable.at(-1), ['launchctl', ['bootstrap', 'gui/501', p.files[0].path]]);
});

test('Linux: systemd user timer, else a cron line', () => {
  const s = plan('linux', { ...o, systemd: true });
  assert.deepEqual(s.files.map((f) => f.path.split('/').pop()), ['agentusage-sync.service', 'agentusage-sync.timer']);
  assert.match(s.files[0].content, /ExecStart=\/usr\/bin\/node \/h\/.agent-usage\/app\/bin.js sync --quiet/);
  assert.match(s.files[1].content, /OnUnitActiveSec=30min/);
  const c = plan('linux', { ...o, systemd: false });
  assert.match(c.cron, /^\*\/30 \* \* \* \* AGENT_USAGE_HOME='\/h\/.agent-usage' '\/usr\/bin\/node' .* # agentusage-autosync$/);
});

test('cron edits keep the rest of the crontab', () => {
  const mine = plan('linux', { ...o, systemd: false }).cron;
  const before = '0 3 * * * backup.sh\n';
  const on = editCrontab(before, mine);
  assert.equal(on, `0 3 * * * backup.sh\n${mine}\n`);
  assert.equal(editCrontab(editCrontab(on, mine), null), before); // idempotent, then removable
});

test('Windows: scheduled task; other platforms refuse', () => {
  const w = plan('win32', o);
  assert.deepEqual(w.enable[0][1].slice(0, 9), ['/Create', '/F', '/SC', 'MINUTE', '/MO', '30', '/TN', 'AgentUsageSync', '/TR']);
  assert.throws(() => plan('aix', o), /isn't supported/);
});
