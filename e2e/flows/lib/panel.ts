/**
 * The step panel injected into every actor's tab. Nothing here ships with the
 * app: the runner injects it with `orca browser eval` and re-injects it after
 * page loads.
 *
 * Buttons push commands onto window.__flowCmds; the runner drains them.
 */

export type PanelRole = 'acting' | 'waiting' | 'idle';
export type PanelStatus = 'ready' | 'running' | 'passed' | 'failed' | 'done' | 'stopped';

export interface PanelState {
  flow: string;
  actor: string;
  step: number;
  total: number;
  stepName: string;
  describe: string;
  role: PanelRole;
  waitingFor?: string;
  mode: 'auto' | 'click';
  status: PanelStatus;
  message?: string;
  last?: { name: string; ok: boolean; detail?: string };
}

// Plain browser JS (no TypeScript): it is sent as a string and run in the page.
const PANEL_FN = String.raw`function (state) {
  var root = document.getElementById('__flow-panel');
  if (!root) {
    root = document.createElement('div');
    root.id = '__flow-panel';
    document.body.appendChild(root);
    window.__flowCmds = window.__flowCmds || [];
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cmd]');
      if (!b) return;
      e.stopPropagation();
      var cmd = b.getAttribute('data-cmd');
      if (cmd === 'min') { root.classList.toggle('min'); return; }
      window.__flowCmds.push(cmd);
      b.classList.add('pressed');
    }, true);
    var css = document.createElement('style');
    css.id = '__flow-panel-css';
    css.textContent = [
      '#__flow-panel{position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;max-width:calc(100vw - 32px);font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#0f172a;background:#fff;border-radius:14px;box-shadow:0 12px 40px rgba(15,23,42,.28);overflow:hidden;border:1px solid #e2e8f0}',
      '#__flow-panel .hd{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#0b2545;color:#fff}',
      '#__flow-panel .hd b{flex:1;font-size:12px;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#__flow-panel .who{font-size:11px;padding:2px 8px;border-radius:99px;background:rgba(255,255,255,.16)}',
      '#__flow-panel .bd{padding:12px}',
      '#__flow-panel .stepno{font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.06em}',
      '#__flow-panel .name{font-size:15px;font-weight:800;margin:2px 0 4px}',
      '#__flow-panel .desc{color:#475569}',
      '#__flow-panel .bar{height:4px;background:#e2e8f0;border-radius:2px;margin:10px 0 0;overflow:hidden}',
      '#__flow-panel .bar i{display:block;height:100%;background:#f59e0b}',
      '#__flow-panel .msg{margin-top:10px;padding:8px 10px;border-radius:8px;font-size:12px}',
      '#__flow-panel .ok{background:#dcfce7;color:#166534}',
      '#__flow-panel .bad{background:#fee2e2;color:#991b1b;white-space:pre-wrap;word-break:break-word}',
      '#__flow-panel .info{background:#f1f5f9;color:#334155}',
      '#__flow-panel .btns{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 12px}',
      '#__flow-panel button{all:unset;cursor:pointer;padding:7px 12px;border-radius:8px;font-weight:700;font-size:12px;border:1px solid #cbd5e1;color:#0f172a;background:#fff}',
      '#__flow-panel button.pri{background:#0b2545;border-color:#0b2545;color:#fff;flex:1;text-align:center;font-size:14px;padding:10px 12px}',
      '#__flow-panel button.pressed{opacity:.5}',
      '#__flow-panel .x{all:unset;cursor:pointer;color:inherit;opacity:.8;font-size:14px;padding:0 4px}',
      '#__flow-panel.min .bd,#__flow-panel.min .btns{display:none}',
      /* Your turn: amber header and border, big Next button, pulses when the turn arrives. */
      '#__flow-panel.act{border:3px solid #f59e0b;box-shadow:0 0 0 6px rgba(245,158,11,.22),0 16px 44px rgba(15,23,42,.35)}',
      '#__flow-panel.act .hd{background:#f59e0b;color:#1c1917}',
      '#__flow-panel.act .hd b{font-size:14px;font-weight:900}',
      '#__flow-panel.act .who{background:rgba(0,0,0,.12)}',
      '#__flow-panel.act button.pri{background:#f59e0b;border-color:#d97706;color:#1c1917}',
      '#__flow-panel.pulse{animation:__flowpulse 0.9s ease-in-out 3}',
      '@keyframes __flowpulse{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}',
      /* Not your turn: small grey strip, nothing to click. */
      '#__flow-panel.wait{width:auto;max-width:360px;background:#f1f5f9;border-color:#cbd5e1;box-shadow:0 4px 14px rgba(15,23,42,.15);opacity:.92;pointer-events:none}',
      '#__flow-panel.wait .hd{background:transparent;color:#475569;padding:8px 14px}',
      '#__flow-panel.wait .hd b{font-weight:600;white-space:normal}',
      '#__flow-panel.wait .who{background:#e2e8f0;color:#334155}',
      '#__flow-panel.wait .bd,#__flow-panel.wait .btns,#__flow-panel.wait .x{display:none}',
      /* A step is running in this tab: slim strip at the top, out of the app's way. */
      '#__flow-panel.run{pointer-events:none;width:auto;right:50%;transform:translateX(50%);bottom:auto;top:10px;border-radius:99px;opacity:.92}',
      '#__flow-panel.run .bd,#__flow-panel.run .btns,#__flow-panel.run .x{display:none}',
      '#__flow-panel.run .hd{padding:6px 14px}',
    ].join('');
    document.head.appendChild(css);
  }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var s = state;
  var pct = Math.round(((s.status === 'done' ? s.total : s.step - 1) / Math.max(1, s.total)) * 100);
  var running = s.status === 'running';
  var acting = s.role === 'acting' && (s.status === 'ready' || s.status === 'failed');
  var waiting = s.role === 'waiting';
  root.classList.toggle('run', running);
  root.classList.toggle('act', acting);
  root.classList.toggle('wait', waiting);
  root.classList.remove('min');
  if (acting && window.__flowLastRole !== 'acting') {
    root.classList.remove('pulse'); void root.offsetWidth; root.classList.add('pulse');
  }
  window.__flowLastRole = acting ? 'acting' : s.role;

  // Tab title, so the right tab is easy to spot in the tab bar. Re-applied on
  // every command poll because the app may change the title.
  window.__flowTitle = running ? '⏳ ' + s.actor + ' · running step ' + s.step
    : acting ? '▶ YOUR TURN · ' + s.actor
    : waiting ? s.actor + ' · waiting'
    : s.actor + ' · ' + (s.status === 'done' ? 'done ✓' : 'stopped');
  document.title = window.__flowTitle;

  var html;
  if (waiting) {
    html = '<div class="hd"><span class="who">' + esc(s.actor) + '</span><b>Waiting — ' + esc(s.waitingFor) + '’s turn · step ' + s.step + '/' + s.total + ': ' + esc(s.stepName) + '</b></div>';
    root.innerHTML = html;
    return true;
  }
  var head = running ? '⏳ Running step ' + s.step + '/' + s.total + ': ' + esc(s.stepName)
    : acting ? '▶ YOUR TURN — ' + esc(s.actor)
    : esc(s.flow);
  html = '<div class="hd"><b>' + head + '</b>' + (acting ? '' : '<span class="who">' + esc(s.actor) + '</span>') +
    '<button class="x" data-cmd="min" title="Minimise">–</button></div>';
  html += '<div class="bd">';
  if (s.status === 'done') {
    html += '<div class="name">Flow complete</div><div class="desc">All ' + s.total + ' steps passed.</div>';
  } else if (s.status === 'stopped') {
    html += '<div class="name">Stopped</div><div class="desc">' + esc(s.message || 'The run was stopped.') + '</div>';
  } else {
    html += '<div class="stepno">' + esc(s.flow) + ' · step ' + s.step + ' of ' + s.total + '</div>';
    html += '<div class="name">' + esc(s.stepName) + '</div>';
    html += '<div class="desc">' + esc(s.describe) + '</div>';
  }
  html += '<div class="bar"><i style="width:' + pct + '%"></i></div>';
  if (s.status === 'failed') html += '<div class="msg bad">✗ ' + esc(s.message) + '</div>';
  else if (s.last) html += '<div class="msg ' + (s.last.ok ? 'ok' : 'bad') + '">' + (s.last.ok ? '✓ ' : '✗ ') + 'Last step: ' + esc(s.last.name) + (s.last.detail ? ' — ' + esc(s.last.detail) : '') + '</div>';
  if (s.message && s.status !== 'failed' && s.status !== 'stopped') html += '<div class="msg info">' + esc(s.message) + '</div>';
  html += '</div><div class="btns">';
  var modeBtn = '<button data-cmd="' + (s.mode === 'auto' ? 'click' : 'auto') + '">' + (s.mode === 'auto' ? '⏸ Click mode' : '▶ Auto mode') + '</button>';
  if (acting && s.status === 'ready') {
    html += '<button class="pri" data-cmd="next">Next ▸</button><button data-cmd="skip">Skip</button>' + modeBtn + '<button data-cmd="stop">Stop</button>';
  } else if (acting && s.status === 'failed') {
    html += '<button class="pri" data-cmd="retry">Retry</button><button data-cmd="skip">Skip</button><button data-cmd="stop">Stop</button>';
  }
  html += '</div>';
  root.innerHTML = html;
  return true;
}`;

/** JS expression that (re)creates the panel if needed and renders `state`. */
export const renderPanelJs = (state: PanelState) => `(${PANEL_FN})(${JSON.stringify(state)})`;

/** JS expression that returns and clears the commands pressed in this tab. */
export const takeCommandsJs = `(() => {
  if (window.__flowTitle && document.title !== window.__flowTitle) document.title = window.__flowTitle;
  const c = window.__flowCmds || []; window.__flowCmds = []; return c;
})()`;

export const removePanelJs = `(() => { document.getElementById('__flow-panel')?.remove(); return true; })()`;
