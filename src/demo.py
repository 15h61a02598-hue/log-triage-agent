"""
demo.py
───────
Standalone demo — runs the full pipeline without needing Claude Desktop.
Run: python src/demo.py
"""

import sys
import os
from pathlib import Path

# Make src importable
sys.path.insert(0, str(Path(__file__).parent))

from log_parser import parse_logs
from triage_engine import triage_logs
from report_generator import generate_html_report

ROOT       = Path(__file__).parent.parent
LOG_FILE   = ROOT / "logs" / "test.log"
REPORT_DIR = ROOT / "reports"


def main():
    print("\n==========================================")
    print("   MCP Log Triage Agent — Python Demo")
    print("==========================================\n")

    # Step 1 — Read
    print("[1/3] Reading log file...")
    if not LOG_FILE.exists():
        print(f"ERROR: Log file not found at {LOG_FILE}")
        sys.exit(1)

    raw_text = LOG_FILE.read_text(encoding="utf-8")
    print(f"✓ Loaded: {LOG_FILE}\n")

    # Step 2 — Parse + Triage
    print("[2/3] Parsing and triaging...")
    entries, summary = parse_logs(raw_text, "test.log")
    result = triage_logs(entries)
    stats  = result["stats"]

    print(f"✓ Lines parsed  : {summary.total}")
    print(f"  Errors        : {summary.by_level['ERROR']}")
    print(f"  Warnings      : {summary.by_level['WARN']}")

    print(f"\n--- FINDINGS ---")
    print(f"  Total         : {stats['findings_count']}")
    print(f"  CRITICAL      : {stats['critical_count']}")
    print(f"  HIGH          : {stats['high_count']}")
    print(f"  MEDIUM        : {stats['medium_count']}")
    print(f"  Servers hit   : {stats['servers_affected']}")

    print(f"\n--- BREAKDOWN ---")
    for i, f in enumerate(result["findings"], 1):
        servers = ", ".join(s for s in f.servers if s != "unknown") or "—"
        print(f"  {i}. [{f.severity}] {f.id} ({f.category})")
        print(f"     Server: {servers}")
        print(f"     Action: {f.action[0]}")

    # Step 3 — Report
    print("\n[3/3] Generating HTML report...")
    REPORT_DIR.mkdir(exist_ok=True)
    report_path = REPORT_DIR / "report.html"
    html = generate_html_report(result, "test.log")
    report_path.write_text(html, encoding="utf-8")
    print(f"✓ Report saved : {report_path}")
    print("\nOpen reports/report.html in your browser to view the full report.")
    print("==========================================\n")


if __name__ == "__main__":
    main()
