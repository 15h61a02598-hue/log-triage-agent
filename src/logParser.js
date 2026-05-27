/**
 * logParser.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Parses raw hardware/test log text into structured log entries.
 *
 * Supported input formats:
 *   • Standard timestamped:  [YYYY-MM-DD HH:MM:SS] LEVEL  message
 *   • Syslog style:          May 27 08:01:15 hostname process[pid]: message
 *   • Windows Event style:   YYYY-MM-DDTHH:MM:SSZ LEVEL message
 *   • Notepad export:        Plain text with ERROR/WARN/INFO keywords
 *   • Markdown (.md):        Lines with keywords parsed, headers skipped
 *   • Pasted raw text:       Best-effort keyword extraction
 *
 * Each entry captures:
 *   { timestamp, level, message, lineNumber, serverName, source }
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const LOG_LEVELS = { INFO: 0, PASS: 1, WARN: 2, ERROR: 3 };

// ── Format patterns ───────────────────────────────────────────────────────────

// [2026-05-27 08:01:15] ERROR  message
const FMT_BRACKETED =
  /^\[(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})?)\]\s+(INFO|PASS|WARN|ERROR|WARNING|CRITICAL|DEBUG)\s+(.*)/i;

// 2026-05-27T08:01:15Z ERROR message  (Windows Event / ISO)
const FMT_ISO =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})?)\s+(INFO|PASS|WARN|ERROR|WARNING|CRITICAL|DEBUG)\s+(.*)/i;

// May 27 08:01:15 hostname process[pid]: message  (syslog)
const FMT_SYSLOG =
  /^([A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+(\S+)\s+\S+(?:\[\d+\])?:\s*(.*)/;

// Bare keyword lines — "ERROR something happened" or "ERROR: something"
const FMT_BARE_KEYWORD =
  /^(INFO|PASS|WARN|WARNING|ERROR|CRITICAL|DEBUG)[:\s]\s*(.*)/i;

// Hostname patterns within a message
const SERVER_NAME_RE =
  /(?:server|host|node|device|rig|machine)[=:\s]+([A-Za-z0-9][\w\-.]{1,40})/i;
const HOSTNAME_LEADING_RE = /^(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2}\S*)\s+(\S{3,40})\s+(INFO|WARN|ERROR|CRITICAL|DEBUG)\s+(.*)/i;

// Markdown header / fence — skip these lines
const MD_SKIP_RE = /^(#{1,6}\s|```|---|\*\*\*|___)/;

/**
 * Normalise level strings to canonical 5-char set
 */
function normaliseLevel(raw) {
  const u = raw.toUpperCase();
  if (u === "WARNING" || u === "CRITICAL") return "ERROR";
  if (u === "DEBUG") return "INFO";
  return u; // INFO | PASS | WARN | ERROR
}

/**
 * Attempt to extract a server/hostname from the message text.
 */
function extractServerName(message, syslogHost = null) {
  if (syslogHost) return syslogHost;
  const m = message.match(SERVER_NAME_RE);
  return m ? m[1] : "unknown";
}

/**
 * parseLogs(rawText, sourceLabel?)
 * ─────────────────────────────────────────────────────────────────────────────
 * @param {string} rawText       Raw contents of any supported format
 * @param {string} sourceLabel   Optional label (filename or "pasted-text")
 * @returns {{ entries: LogEntry[], summary: ParseSummary }}
 */
export function parseLogs(rawText, sourceLabel = "input") {
  const lines = rawText.split(/\r?\n/);
  const entries = [];
  const summary = {
    total: 0,
    byLevel: { INFO: 0, PASS: 0, WARN: 0, ERROR: 0 },
    byServer: {},
    byCategory: {},
    source: sourceLabel,
  };

  lines.forEach((line, idx) => {
    const lineNumber = idx + 1;
    const trimmed = line.trim();

    // Skip blank / markdown structural lines
    if (!trimmed || trimmed.startsWith("#") || MD_SKIP_RE.test(trimmed)) return;

    let timestamp = null,
      level = null,
      message = null,
      serverName = "unknown";

    // Try formats in priority order ─────────────────────────────────────────

    let m;

    // 1. Bracketed timestamp
    if ((m = trimmed.match(FMT_BRACKETED))) {
      [, timestamp, level, message] = m;
      level = normaliseLevel(level);
    }
    // 2. ISO timestamp with leading hostname
    else if ((m = trimmed.match(HOSTNAME_LEADING_RE))) {
      timestamp = m[1];
      serverName = m[2];
      level = normaliseLevel(m[3]);
      message = m[4];
    }
    // 3. Bare ISO timestamp
    else if ((m = trimmed.match(FMT_ISO))) {
      [, timestamp, level, message] = m;
      level = normaliseLevel(level);
    }
    // 4. Syslog
    else if ((m = trimmed.match(FMT_SYSLOG))) {
      timestamp = m[1];
      serverName = m[2]; // syslog host field
      message = m[3];
      // infer level from keywords in message
      const kw = message.match(/\b(error|warn|info|critical|fail)\b/i);
      level = kw ? normaliseLevel(kw[1]) : "INFO";
    }
    // 5. Bare keyword (notepad / pasted text)
    else if ((m = trimmed.match(FMT_BARE_KEYWORD))) {
      timestamp = new Date().toISOString().slice(0, 19).replace("T", " ");
      level = normaliseLevel(m[1]);
      message = m[2].trim();
    }
    // 6. Unstructured line — scan for keywords
    else {
      const kw = trimmed.match(/\b(ERROR|WARN(?:ING)?|CRITICAL|FAIL(?:ED)?)\b/i);
      if (!kw) return; // no signal — skip
      timestamp = new Date().toISOString().slice(0, 19).replace("T", " ");
      level = normaliseLevel(kw[1]);
      message = trimmed;
    }

    if (!message) return;
    message = message.trim();

    // Extract server name from message if not already set
    if (serverName === "unknown") {
      serverName = extractServerName(message);
    }

    const entry = { timestamp, level, message, lineNumber, serverName, source: sourceLabel };
    entries.push(entry);

    summary.total++;
    if (summary.byLevel[level] !== undefined) summary.byLevel[level]++;
    summary.byServer[serverName] = (summary.byServer[serverName] || 0) + 1;
  });

  return { entries, summary };
}

/**
 * filterByLevel(entries, minLevel)
 */
export function filterByLevel(entries, minLevel = "WARN") {
  const threshold = LOG_LEVELS[minLevel] ?? 0;
  return entries.filter((e) => (LOG_LEVELS[e.level] ?? 0) >= threshold);
}
