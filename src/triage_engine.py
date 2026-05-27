"""
triage_engine.py
────────────────
Matches parsed log entries against the knowledge base.
Groups findings by severity, category, server, and status.
"""

from dataclasses import dataclass, field
from typing import List, Dict, Set
from knowledge_base import KNOWLEDGE_BASE

SEVERITY_ORDER = {"CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1}


@dataclass
class MatchedLine:
    line_number:  int
    timestamp:    str
    level:        str
    message:      str
    server_name:  str


@dataclass
class Finding:
    id:            str
    category:      str
    severity:      str
    status:        str
    root_cause:    str
    action:        List[str]
    reference:     str
    matched_lines: List[MatchedLine] = field(default_factory=list)
    servers:       List[str]         = field(default_factory=list)


def triage_logs(entries):
    """
    Match entries against the knowledge base.
    Returns a dict with findings, unmatched_errors, stats,
    by_server, by_category, by_severity, by_status.
    """
    findings_map: Dict[str, Finding] = {}
    matched_line_numbers: Set[int]   = set()

    error_warn = [e for e in entries if e.level in ("ERROR", "WARN")]

    for entry in error_warn:
        for kb in KNOWLEDGE_BASE:
            if kb["pattern"].search(entry.message):
                matched_line_numbers.add(entry.line_number)

                if kb["id"] not in findings_map:
                    findings_map[kb["id"]] = Finding(
                        id=kb["id"],
                        category=kb["category"],
                        severity=kb["severity"],
                        status=kb["default_status"],
                        root_cause=kb["root_cause"],
                        action=kb["action"],
                        reference=kb["reference"],
                    )

                f = findings_map[kb["id"]]
                f.matched_lines.append(MatchedLine(
                    line_number=entry.line_number,
                    timestamp=entry.timestamp,
                    level=entry.level,
                    message=entry.message,
                    server_name=entry.server_name,
                ))
                if entry.server_name not in f.servers:
                    f.servers.append(entry.server_name)

    # Sort by severity
    findings = sorted(
        findings_map.values(),
        key=lambda f: SEVERITY_ORDER.get(f.severity, 0),
        reverse=True,
    )

    unmatched = [e for e in error_warn if e.line_number not in matched_line_numbers]

    # Build grouping views
    by_server:   Dict[str, List[Finding]] = {}
    by_category: Dict[str, List[Finding]] = {}
    by_severity: Dict[str, List[Finding]] = {"CRITICAL": [], "HIGH": [], "MEDIUM": [], "LOW": []}
    by_status:   Dict[str, List[Finding]] = {"open": [], "acknowledged": [], "resolved": []}

    for f in findings:
        by_category.setdefault(f.category, []).append(f)
        by_severity.setdefault(f.severity, []).append(f)
        by_status.setdefault(f.status, []).append(f)
        for srv in f.servers:
            by_server.setdefault(srv, []).append(f)

    stats = {
        "total_entries":      len(entries),
        "errors_found":       sum(1 for e in entries if e.level == "ERROR"),
        "warnings_found":     sum(1 for e in entries if e.level == "WARN"),
        "findings_count":     len(findings),
        "critical_count":     sum(1 for f in findings if f.severity == "CRITICAL"),
        "high_count":         sum(1 for f in findings if f.severity == "HIGH"),
        "medium_count":       sum(1 for f in findings if f.severity == "MEDIUM"),
        "servers_affected":   len([s for s in by_server if s != "unknown"]),
        "categories_affected": len(by_category),
    }

    return {
        "findings":        findings,
        "unmatched_errors": unmatched,
        "stats":           stats,
        "by_server":       by_server,
        "by_category":     by_category,
        "by_severity":     by_severity,
        "by_status":       by_status,
    }
