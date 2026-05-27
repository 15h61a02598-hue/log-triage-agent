"""
report_generator.py
───────────────────
Converts a triage result into a self-contained HTML report.
No external dependencies — works fully offline.
"""

from datetime import datetime
import html

SEV_COLORS = {
    "CRITICAL": {"bg": "#fef2f2", "border": "#dc2626"},
    "HIGH":     {"bg": "#fff7ed", "border": "#ea580c"},
    "MEDIUM":   {"bg": "#fefce8", "border": "#ca8a04"},
    "LOW":      {"bg": "#f0fdf4", "border": "#16a34a"},
}
CAT_ICONS = {
    "MEMORY": "🧠", "CPU": "⚙️", "STORAGE": "💾",
    "NETWORK": "🌐", "OS": "🖥️",
}
STATUS_COLORS = {
    "open":         {"bg": "#fee2e2", "text": "#dc2626"},
    "acknowledged": {"bg": "#fef9c3", "text": "#92400e"},
    "resolved":     {"bg": "#dcfce7", "text": "#166534"},
}


def _esc(s):
    return html.escape(str(s or ""))


def _render_finding(f, prefix=""):
    uid = (prefix + f.id).replace("-", "_").replace(" ", "_")
    c   = SEV_COLORS.get(f.severity, SEV_COLORS["LOW"])
    icon = CAT_ICONS.get(f.category, "🔧")
    sc   = STATUS_COLORS.get(f.status, STATUS_COLORS["open"])

    srv_tags = " ".join(
        f'<span style="background:#e0f2fe;color:#0369a1;font-size:11px;padding:1px 7px;border-radius:4px;font-weight:600">🖥 {_esc(s)}</span>'
        for s in f.servers if s != "unknown"
    )

    evidence_rows = "".join(
        f"""<tr>
          <td style="padding:4px 8px">{ml.line_number}</td>
          <td style="padding:4px 8px;font-family:monospace;font-size:12px">{_esc(ml.timestamp)}</td>
          <td style="padding:4px 8px">
            <span style="background:{'#dc2626' if ml.level=='ERROR' else '#ca8a04'};color:#fff;font-size:11px;padding:1px 7px;border-radius:99px">{ml.level}</span>
          </td>
          <td style="padding:4px 8px;font-size:12px">{_esc(ml.server_name if ml.server_name != 'unknown' else '—')}</td>
          <td style="padding:4px 8px;font-family:monospace;font-size:11px">{_esc(ml.message)}</td>
        </tr>"""
        for ml in f.matched_lines
    )

    action_items = "".join(f"<li style='margin-bottom:4px;font-size:13px'>{_esc(a)}</li>" for a in f.action)

    return f"""
<div style="border:1.5px solid {c['border']};background:{c['bg']};border-radius:12px;margin-bottom:16px;overflow:hidden">
  <div onclick="var b=document.getElementById('b{uid}');var i=document.getElementById('i{uid}');b.style.display=b.style.display==='block'?'none':'block';i.textContent=b.style.display==='block'?'▲':'▼'"
    style="display:flex;align-items:center;gap:8px;padding:12px 16px;cursor:pointer;background:{c['border']}18;flex-wrap:wrap">
    <span style="font-size:18px">{icon}</span>
    <span style="font-family:monospace;font-size:12px;background:rgba(0,0,0,0.08);padding:2px 7px;border-radius:4px">{f.id}</span>
    <span style="background:{c['border']};color:#fff;font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px">{f.severity}</span>
    <span style="background:{sc['bg']};color:{sc['text']};font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px">{f.status.upper()}</span>
    <strong style="font-size:13px">{f.category}</strong>
    <span style="font-size:12px;color:#64748b">{len(f.matched_lines)} line(s) matched</span>
    {srv_tags}
    <span id="i{uid}" style="margin-left:auto;font-size:12px">▼</span>
  </div>
  <div id="b{uid}" style="display:none;padding:16px">
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px">🔎 Root Cause</p>
    <p style="font-size:13px;margin-bottom:12px">{_esc(f.root_cause)}</p>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px">✅ Actions</p>
    <ol style="padding-left:20px;margin-bottom:12px">{action_items}</ol>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:6px">📋 Evidence</p>
    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:12px">
        <thead><tr style="background:rgba(0,0,0,0.05)">
          <th style="padding:4px 8px;text-align:left">Line</th>
          <th style="padding:4px 8px;text-align:left">Timestamp</th>
          <th style="padding:4px 8px;text-align:left">Level</th>
          <th style="padding:4px 8px;text-align:left">Server</th>
          <th style="padding:4px 8px;text-align:left">Message</th>
        </tr></thead>
        <tbody>{evidence_rows}</tbody>
      </table>
    </div>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px">📚 Reference</p>
    <span style="font-family:monospace;font-size:12px;background:#f1f5f9;padding:3px 8px;border-radius:4px">{_esc(f.reference)}</span>
  </div>
</div>"""


def _render_group(group_dict):
    if not group_dict:
        return "<p style='color:#64748b;font-size:14px'>No data.</p>"
    out = ""
    for key, findings in group_dict.items():
        if not findings:
            continue
        out += f'<div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#475569;margin:20px 0 8px">{_esc(key)} ({len(findings)})</div>'
        out += "".join(_render_finding(f, key + "_") for f in findings)
    return out


def generate_html_report(triage_result, source_label="unknown"):
    findings        = triage_result["findings"]
    unmatched       = triage_result["unmatched_errors"]
    stats           = triage_result["stats"]
    by_server       = triage_result["by_server"]
    by_category     = triage_result["by_category"]
    by_severity     = triage_result["by_severity"]
    by_status       = triage_result["by_status"]
    ts              = datetime.utcnow().strftime("%a, %d %b %Y %H:%M:%S UTC")

    tabs  = ["All Findings", "By Severity", "By Category", "By Server", "By Status", f"Unmatched ({len(unmatched)})"]
    all_cards = "".join(_render_finding(f) for f in findings)

    if unmatched:
        rows = "".join(
            f"""<tr>
              <td style="padding:6px 10px">{e.line_number}</td>
              <td style="padding:6px 10px;font-family:monospace;font-size:12px">{_esc(e.timestamp)}</td>
              <td style="padding:6px 10px"><span style="background:#dc2626;color:#fff;font-size:11px;padding:1px 7px;border-radius:99px">{e.level}</span></td>
              <td style="padding:6px 10px;font-size:12px">{_esc(e.server_name)}</td>
              <td style="padding:6px 10px;font-family:monospace;font-size:11px">{_esc(e.message)}</td>
            </tr>"""
            for e in unmatched
        )
        unmatched_html = f"""<table style="width:100%;border-collapse:collapse;font-size:13px">
          <thead><tr style="background:#f1f5f9">
            <th style="padding:6px 10px;text-align:left">Line</th><th style="padding:6px 10px;text-align:left">Timestamp</th>
            <th style="padding:6px 10px;text-align:left">Level</th><th style="padding:6px 10px;text-align:left">Server</th>
            <th style="padding:6px 10px;text-align:left">Message</th>
          </tr></thead><tbody>{rows}</tbody></table>"""
    else:
        unmatched_html = "<p style='color:#64748b;font-size:14px'>✅ All ERROR/WARN lines matched the knowledge base.</p>"

    panels_html = [all_cards, _render_group(by_severity), _render_group(by_category), _render_group(by_server), _render_group(by_status), unmatched_html]

    panels = "".join(
        f'<div class="panel{"active" if i == 0 else ""}" id="panel{i}"><p class="subnote">{_esc(tabs[i])}</p>{panels_html[i]}</div>'
        for i, _ in enumerate(tabs)
    )

    tab_btns = "".join(
        f'<div class="tab{"active" if i == 0 else ""}" onclick="switchTab({i})">{t}</div>'
        for i, t in enumerate(tabs)
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Log Analysis Report — {_esc(source_label)}</title>
<style>
*{{box-sizing:border-box;margin:0;padding:0}}
body{{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f1f5f9;color:#1e293b}}
.header{{background:linear-gradient(135deg,#0f172a,#1e3a5f);color:#fff;padding:28px 32px;border-bottom:4px solid #3b82f6}}
.header h1{{font-size:24px;font-weight:700;margin-bottom:4px}}
.header p{{font-size:13px;color:#94a3b8}}
.stats{{display:flex;flex-wrap:wrap;gap:10px;padding:16px 32px;background:#fff;border-bottom:1px solid #e2e8f0}}
.stat{{flex:1;min-width:100px;background:#f8fafc;border-radius:10px;padding:12px;text-align:center;border:1px solid #e2e8f0}}
.stat .n{{font-size:28px;font-weight:800}}.stat .l{{font-size:11px;color:#64748b;text-transform:uppercase}}
.tabs{{display:flex;background:#fff;border-bottom:2px solid #e2e8f0;padding:0 32px;overflow-x:auto}}
.tab{{padding:10px 16px;cursor:pointer;font-size:13px;font-weight:600;color:#64748b;border-bottom:3px solid transparent;white-space:nowrap}}
.tab.active{{color:#3b82f6;border-bottom-color:#3b82f6}}
.panel{{display:none;padding:24px 32px}}.panel.active{{display:block}}
.subnote{{color:#64748b;font-size:13px;margin-bottom:16px}}
</style>
</head>
<body>
<div class="header">
  <h1>🔍 Error Log Analysis Report</h1>
  <p>📄 {_esc(source_label)} &nbsp;|&nbsp; 🕒 {ts} &nbsp;|&nbsp; 🐍 Python Log Triage Agent v1.0</p>
</div>
<div class="stats">
  <div class="stat"><div class="n">{stats['total_entries']}</div><div class="l">Lines</div></div>
  <div class="stat"><div class="n" style="color:#dc2626">{stats['errors_found']}</div><div class="l">Errors</div></div>
  <div class="stat"><div class="n" style="color:#ca8a04">{stats['warnings_found']}</div><div class="l">Warnings</div></div>
  <div class="stat"><div class="n" style="color:#dc2626">{stats['critical_count']}</div><div class="l">Critical</div></div>
  <div class="stat"><div class="n" style="color:#ea580c">{stats['high_count']}</div><div class="l">High</div></div>
  <div class="stat"><div class="n" style="color:#ca8a04">{stats['medium_count']}</div><div class="l">Medium</div></div>
  <div class="stat"><div class="n" style="color:#3b82f6">{stats['findings_count']}</div><div class="l">Findings</div></div>
  <div class="stat"><div class="n" style="color:#3b82f6">{stats['servers_affected']}</div><div class="l">Servers</div></div>
</div>
<div class="tabs">{tab_btns}</div>
{panels}
<script>
function switchTab(i){{
  document.querySelectorAll('.tab').forEach((t,j)=>t.classList.toggle('active',i===j));
  document.querySelectorAll('.panel').forEach((p,j)=>p.classList.toggle('active',i===j));
}}
</script>
</body></html>"""
