"""
log_parser.py
─────────────
Reads raw log text and returns structured entries.
Supports: bracketed timestamps, ISO timestamps, syslog,
bare keywords (notepad exports), markdown, and plain pasted text.
"""

import re
from dataclasses import dataclass, field
from typing import List, Dict, Optional

# ── Supported log formats ──────────────────────────────────────────────────────

FMT_BRACKETED = re.compile(
    r"^\[(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2})\]\s+(INFO|PASS|WARN|ERROR)\s+(.*)",
    re.IGNORECASE,
)
FMT_ISO = re.compile(
    r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z?)\s+(INFO|PASS|WARN|ERROR)\s+(.*)",
    re.IGNORECASE,
)
FMT_BARE = re.compile(
    r"^(INFO|PASS|WARN|WARNING|ERROR|CRITICAL)[:\s]\s*(.*)",
    re.IGNORECASE,
)
FMT_KEYWORD = re.compile(r"\b(ERROR|WARN(?:ING)?|CRITICAL|FAIL(?:ED)?)\b", re.IGNORECASE)
SERVER_RE   = re.compile(r"(?:server|host|node|device)[=:\s]+([A-Za-z0-9][\w\-.]{1,40})", re.IGNORECASE)
MD_SKIP     = re.compile(r"^(#{1,6}\s|```|---)")


@dataclass
class LogEntry:
    line_number: int
    timestamp:   str
    level:       str
    message:     str
    server_name: str
    source:      str


@dataclass
class ParseSummary:
    total:      int = 0
    by_level:   Dict[str, int] = field(default_factory=lambda: {"INFO": 0, "PASS": 0, "WARN": 0, "ERROR": 0})
    by_server:  Dict[str, int] = field(default_factory=dict)
    source:     str = "input"


def _normalise_level(raw: str) -> str:
    u = raw.upper()
    if u in ("WARNING", "CRITICAL"):
        return "ERROR"
    return u


def _extract_server(message: str) -> str:
    m = SERVER_RE.search(message)
    return m.group(1) if m else "unknown"


def parse_logs(raw_text: str, source_label: str = "input"):
    """
    Parse raw log text into a list of LogEntry objects.
    Returns (entries, summary).
    """
    from datetime import datetime
    now = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    entries: List[LogEntry] = []
    summary = ParseSummary(source=source_label)

    for idx, line in enumerate(raw_text.splitlines()):
        line_number = idx + 1
        trimmed = line.strip()

        if not trimmed or trimmed.startswith("#") or MD_SKIP.match(trimmed):
            continue

        timestamp = level = message = None
        server_name = "unknown"

        m = FMT_BRACKETED.match(trimmed)
        if m:
            timestamp, level, message = m.group(1), _normalise_level(m.group(2)), m.group(3)

        if not level:
            m = FMT_ISO.match(trimmed)
            if m:
                timestamp, level, message = m.group(1), _normalise_level(m.group(2)), m.group(3)

        if not level:
            m = FMT_BARE.match(trimmed)
            if m:
                timestamp = now
                level = _normalise_level(m.group(1))
                message = m.group(2).strip()

        if not level:
            kw = FMT_KEYWORD.search(trimmed)
            if not kw:
                continue
            timestamp = now
            level = _normalise_level(kw.group(1))
            message = trimmed

        if not message:
            continue

        message = message.strip()
        server_name = _extract_server(message)

        entry = LogEntry(
            line_number=line_number,
            timestamp=timestamp,
            level=level,
            message=message,
            server_name=server_name,
            source=source_label,
        )
        entries.append(entry)

        summary.total += 1
        if level in summary.by_level:
            summary.by_level[level] += 1
        summary.by_server[server_name] = summary.by_server.get(server_name, 0) + 1

    return entries, summary
