/**
 * reportGenerator.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Converts a TriageResult into a self-contained, interactive HTML report.
 * Features:
 *   • Dashboard stat cards (errors, warnings, servers, categories)
 *   • Segregation tabs: All | By Severity | By Category | By Server | By Status
 *   • Expandable finding cards with evidence table
 *   • Unmatched errors section
 *   • Zero external dependencies — fully offline viewable
 * ─────────────────────────────────────────────────────────────────────────────
 */

const SEV_COLORS = {
  CRITICAL: { bg: "#fef2f2", border: "#dc2626", badge: "#dc2626" },
  HIGH:     { bg: "#fff7ed", border: "#ea580c", badge: "#ea580c" },
  MEDIUM:   { bg: "#fefce8", border: "#ca8a04", badge: "#ca8a04" },
  LOW:      { bg: "#f0fdf4", border: "#16a34a", badge: "#16a34a" },
};

const STATUS_COLORS = {
  open:         { bg: "#fee2e2", text: "#dc2626" },
  acknowledged: { bg: "#fef9c3", text: "#92400e" },
  resolved:     { bg: "#dcfce7", text: "#166534" },
};

const CAT_ICONS = {
  MEMORY: "🧠", CPU: "⚙️", STORAGE: "💾",
  NETWORK: "🌐", OS: "🖥️", GPU: "🎮", DEFAULT: "🔧",
};

export function generateHtmlReport(triageResult, sourceLabel = "unknown") {
  const { findings, unmatchedErrors, stats, byServer, byCategory, bySeverity, byStatus } = triageResult;
  const ts = new Date().toUTCString();

  const allCards     = findings.map(renderFinding).join("\n");
  const sevCards     = renderGroup(bySeverity, "severity");
  const catCards     = renderGroup(byCategory, "category");
  const srvCards     = renderGroup(byServer, "server");
  const statusCards  = renderGroup(byStatus, "status");
  const unmatchedTbl = renderUnmatched(unmatchedErrors);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Log Analysis Report — ${esc(sourceLabel)}</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f1f5f9;color:#1e293b;line-height:1.6}

/* ── header ── */
.header{background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 100%);color:#fff;padding:2rem 2.5rem;border-bottom:4px solid #3b82f6}
.header h1{font-size:1.7rem;font-weight:800;margin-bottom:.3rem}
.header .meta{font-size:.82rem;color:#94a3b8}
.header .meta span{margin-right:1.8rem}

/* ── stat bar ── */
.stats-bar{display:flex;flex-wrap:wrap;gap:.8rem;padding:1.2rem 2.5rem;background:#fff;border-bottom:1px solid #e2e8f0}
.stat{flex:1;min-width:110px;background:#f8fafc;border-radius:10px;padding:.9rem 1rem;text-align:center;border:1px solid #e2e8f0}
.stat .num{font-size:1.9rem;font-weight:800}
.stat .lbl{font-size:.7rem;color:#64748b;text-transform:uppercase;letter-spacing:.06em}
.stat.c .num{color:#dc2626}.stat.h .num{color:#ea580c}
.stat.m .num{color:#ca8a04}.stat.b .num{color:#3b82f6}

/* ── tabs ── */
.tabs{display:flex;gap:0;background:#fff;border-bottom:2px solid #e2e8f0;padding:0 2.5rem;overflow-x:auto}
.tab{padding:.75rem 1.3rem;cursor:pointer;font-size:.875rem;font-weight:600;color:#64748b;border-bottom:3px solid transparent;white-space:nowrap;transition:all .15s}
.tab:hover{color:#3b82f6}
.tab.active{color:#3b82f6;border-bottom-color:#3b82f6}

/* ── content ── */
.container{max-width:1150px;margin:0 auto;padding:1.8rem 2.5rem}
.panel{display:none}.panel.active{display:block}

.section-title{font-size:1.1rem;font-weight:700;margin-bottom:1rem;padding-bottom:.5rem;border-bottom:2px solid #e2e8f0}
.sub-note{color:#64748b;font-size:.85rem;margin-bottom:1.2rem}

/* ── group headers ── */
.group-header{margin:1.5rem 0 .6rem;font-size:.95rem;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.07em}

/* ── finding cards ── */
.finding{border-radius:12px;border:1.5px solid;margin-bottom:1.3rem;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.07)}
.finding-header{display:flex;align-items:center;gap:.8rem;padding:.9rem 1.3rem;cursor:pointer;user-select:none}
.finding-header:hover{filter:brightness(.97)}
.finding-body{padding:1.3rem;border-top:1px solid rgba(0,0,0,.07);display:none}
.finding-body.open{display:block}

.badge{display:inline-block;padding:.18em .65em;border-radius:999px;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#fff}
.badge-CRITICAL{background:#dc2626}.badge-HIGH{background:#ea580c}
.badge-MEDIUM{background:#ca8a04}.badge-LOW{background:#16a34a}
.badge-ERROR{background:#dc2626}.badge-WARN{background:#ca8a04}
.badge-INFO{background:#3b82f6}.badge-PASS{background:#16a34a}

.status-chip{display:inline-block;padding:.15em .7em;border-radius:999px;font-size:.72rem;font-weight:700;text-transform:uppercase}

.id-tag{font-family:monospace;font-size:.78rem;background:rgba(0,0,0,.09);padding:.12em .55em;border-radius:4px}
.cat-icon{font-size:1.2rem}
.srv-tags{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.3rem}
.srv-tag{background:#e0f2fe;color:#0369a1;font-size:.72rem;padding:.1em .5em;border-radius:4px;font-weight:600}

.section-lbl{font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#64748b;margin-bottom:.35rem}
.root-cause-text{font-size:.9rem;margin-bottom:1rem}
.actions ol{padding-left:1.3rem;margin-bottom:1rem}
.actions li{font-size:.88rem;margin-bottom:.3rem}
.ref-chip{font-family:monospace;font-size:.78rem;background:#f1f5f9;padding:.25rem .6rem;border-radius:4px;display:inline-block}

/* ── evidence table ── */
.etable{width:100%;border-collapse:collapse;font-size:.8rem;margin-bottom:1rem}
.etable th{background:rgba(0,0,0,.05);text-align:left;padding:.4rem .7rem;font-weight:600;color:#475569}
.etable td{padding:.4rem .7rem;border-top:1px solid rgba(0,0,0,.05)}
.mono{font-family:"Consolas","SF Mono",monospace}

/* ── log table (unmatched) ── */
.log-table{width:100%;border-collapse:collapse;font-size:.8rem}
.log-table th{background:#f1f5f9;padding:.5rem .8rem;font-weight:600;border-bottom:2px solid #e2e8f0;text-align:left}
.log-table td{padding:.5rem .8rem;border-top:1px solid #f1f5f9}

.toggle-icon{margin-left:auto;font-size:1rem;transition:transform .2s}
.toggle-icon.open{transform:rotate(180deg)}

.footer{text-align:center;padding:1.5rem;font-size:.78rem;color:#94a3b8;border-top:1px solid #e2e8f0;margin-top:2rem}
</style>
</head>
<body>

<div class="header">
  <h1>🔍 Error Log Analysis Report</h1>
  <div class="meta">
    <span>📄 <strong>${esc(sourceLabel)}</strong></span>
    <span>🕒 <strong>${ts}</strong></span>
    <span>🧠 MCP Log Analyzer v1.0</span>
  </div>
</div>

<div class="stats-bar">
  <div class="stat b"><div class="num">${stats.totalEntries}</div><div class="lbl">Lines Parsed</div></div>
  <div class="stat c"><div class="num">${stats.errorsFound}</div><div class="lbl">Errors</div></div>
  <div class="stat m"><div class="num">${stats.warningsFound}</div><div class="lbl">Warnings</div></div>
  <div class="stat c"><div class="num">${stats.criticalCount}</div><div class="lbl">Critical</div></div>
  <div class="stat h"><div class="num">${stats.highCount}</div><div class="lbl">High</div></div>
  <div class="stat m"><div class="num">${stats.mediumCount}</div><div class="lbl">Medium</div></div>
  <div class="stat b"><div class="num">${stats.findingsCount}</div><div class="lbl">KB Matches</div></div>
  <div class="stat b"><div class="num">${stats.serversAffected}</div><div class="lbl">Servers</div></div>
  <div class="stat b"><div class="num">${stats.categoriesAffected}</div><div class="lbl">Categories</div></div>
</div>

<div class="tabs">
  <div class="tab active" onclick="switchTab('all',this)">All Findings</div>
  <div class="tab" onclick="switchTab('sev',this)">By Severity</div>
  <div class="tab" onclick="switchTab('cat',this)">By Category</div>
  <div class="tab" onclick="switchTab('srv',this)">By Server</div>
  <div class="tab" onclick="switchTab('status',this)">By Status</div>
  <div class="tab" onclick="switchTab('unmatched',this)">Unmatched (${unmatchedErrors.length})</div>
</div>

<div class="container">

  <div id="panel-all" class="panel active">
    <p class="sub-note">All ${findings.length} findings, sorted by severity. Click a card to expand.</p>
    ${allCards}
  </div>

  <div id="panel-sev" class="panel">
    <p class="sub-note">Findings grouped by severity level.</p>
    ${sevCards}
  </div>

  <div id="panel-cat" class="panel">
    <p class="sub-note">Findings grouped by hardware/software category.</p>
    ${catCards}
  </div>

  <div id="panel-srv" class="panel">
    <p class="sub-note">Findings grouped by affected server or host name.</p>
    ${srvCards}
  </div>

  <div id="panel-status" class="panel">
    <p class="sub-note">Findings grouped by triage status (open / acknowledged / resolved).</p>
    ${statusCards}
  </div>

  <div id="panel-unmatched" class="panel">
    <p class="sub-note">ERROR/WARN lines that matched no knowledge base pattern. Manual review recommended.</p>
    ${unmatchedTbl}
  </div>

</div>

<div class="footer">
  Generated by <strong>MCP Error Log Analysis Agent</strong> — PoC v1.0<br/>
  Validate all findings against official hardware vendor documentation before acting.
</div>

<script>
function switchTab(id, el) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('panel-' + id).classList.add('active');
  el.classList.add('active');
}
function toggleFinding(id) {
  const body = document.getElementById('body-' + id);
  const icon = document.getElementById('icon-' + id);
  body.classList.toggle('open');
  icon.classList.toggle('open');
}
</script>
</body>
</html>`;
}

// ── Render helpers ────────────────────────────────────────────────────────────

function renderFinding(f, prefix = "") {
  const uid = prefix + f.id.replace(/[^a-z0-9]/gi, "_");
  const c = SEV_COLORS[f.severity] || SEV_COLORS.LOW;
  const icon = CAT_ICONS[f.category] || CAT_ICONS.DEFAULT;
  const sc = STATUS_COLORS[f.status] || STATUS_COLORS.open;

  const srvTags = f.servers
    .filter(s => s !== "unknown")
    .map(s => `<span class="srv-tag">🖥 ${esc(s)}</span>`)
    .join("");

  const evidenceRows = f.matchedLines
    .map(l => `<tr>
      <td>${l.lineNumber}</td>
      <td class="mono">${esc(l.timestamp)}</td>
      <td><span class="badge badge-${l.level}">${l.level}</span></td>
      <td>${esc(l.serverName !== "unknown" ? l.serverName : "—")}</td>
      <td class="mono">${esc(l.message)}</td>
    </tr>`).join("");

  const actionItems = f.action.map(a => `<li>${esc(a)}</li>`).join("");

  return `
<div class="finding" style="border-color:${c.border};background:${c.bg}">
  <div class="finding-header" onclick="toggleFinding('${uid}')" style="background:${c.border}12">
    <span class="cat-icon">${icon}</span>
    <span class="id-tag">${f.id}</span>
    <span class="badge badge-${f.severity}">${f.severity}</span>
    <span class="status-chip" style="background:${sc.bg};color:${sc.text}">${f.status.toUpperCase()}</span>
    <strong style="font-size:.9rem">${f.category}</strong>
    <span style="font-size:.82rem;color:#64748b">${f.matchedLines.length} line(s) matched</span>
    ${srvTags ? `<div class="srv-tags">${srvTags}</div>` : ""}
    <span class="toggle-icon" id="icon-${uid}">▼</span>
  </div>
  <div class="finding-body" id="body-${uid}">
    <div style="margin-bottom:1rem">
      <div class="section-lbl">🔎 Root Cause</div>
      <p class="root-cause-text">${esc(f.rootCause)}</p>
    </div>
    <div class="actions" style="margin-bottom:1rem">
      <div class="section-lbl">✅ Recommended Actions</div>
      <ol>${actionItems}</ol>
    </div>
    <div style="margin-bottom:1rem">
      <div class="section-lbl">📋 Evidence</div>
      <table class="etable">
        <thead><tr><th>Line</th><th>Timestamp</th><th>Level</th><th>Server</th><th>Message</th></tr></thead>
        <tbody>${evidenceRows}</tbody>
      </table>
    </div>
    <div>
      <div class="section-lbl">📚 Reference</div>
      <span class="ref-chip">${esc(f.reference)}</span>
    </div>
  </div>
</div>`;
}

function renderGroup(groupObj, groupType) {
  if (!groupObj || Object.keys(groupObj).length === 0) {
    return `<p class="sub-note">No data to display.</p>`;
  }
  return Object.entries(groupObj)
    .filter(([, arr]) => arr.length > 0)
    .map(([key, arr]) => `
      <div class="group-header">${groupType === "server" ? "🖥 " : ""}${esc(key)} <span style="font-weight:400;color:#94a3b8">(${arr.length})</span></div>
      ${arr.map(f => renderFinding(f, key + "_")).join("\n")}
    `).join("\n");
}

function renderUnmatched(list) {
  if (!list.length) return `<p class="sub-note">✅ All ERROR/WARN lines were matched by the knowledge base.</p>`;
  const rows = list.map(e => `<tr>
    <td>${e.lineNumber}</td>
    <td class="mono">${esc(e.timestamp)}</td>
    <td><span class="badge badge-${e.level}">${e.level}</span></td>
    <td>${esc(e.serverName)}</td>
    <td class="mono">${esc(e.message)}</td>
  </tr>`).join("");
  return `<table class="log-table">
    <thead><tr><th>Line</th><th>Timestamp</th><th>Level</th><th>Server</th><th>Message</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
