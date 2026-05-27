/**
 * triageEngine.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Matches parsed log entries against the knowledge base and produces a
 * structured TriageResult segregated by severity, category, server name,
 * and status (open / acknowledged / resolved).
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { knowledgeBase } from "./knowledgeBase.js";

const SEVERITY_ORDER = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

/**
 * triageLogs(entries)
 * ─────────────────────────────────────────────────────────────────────────────
 * @param {LogEntry[]} entries  - from logParser.js
 * @returns {TriageResult}
 *
 * TriageResult shape:
 * {
 *   findings: Finding[],              // sorted by severity desc
 *   unmatchedErrors: LogEntry[],
 *   stats: { ... },
 *   byServer: Record<string, Finding[]>,
 *   byCategory: Record<string, Finding[]>,
 *   bySeverity: Record<string, Finding[]>,
 *   byStatus: Record<string, Finding[]>,   // open / acknowledged / resolved
 * }
 */
export function triageLogs(entries) {
  const findingsMap = new Map();
  const matchedLineNumbers = new Set();

  const errorAndWarnEntries = entries.filter(
    (e) => e.level === "ERROR" || e.level === "WARN"
  );

  for (const entry of errorAndWarnEntries) {
    for (const kb of knowledgeBase) {
      if (kb.pattern.test(entry.message)) {
        matchedLineNumbers.add(entry.lineNumber);

        if (!findingsMap.has(kb.id)) {
          // Derive status from KB or default to "open"
          findingsMap.set(kb.id, {
            id: kb.id,
            category: kb.category,
            severity: kb.severity,
            status: kb.defaultStatus || "open",  // open | acknowledged | resolved
            rootCause: kb.rootCause,
            action: kb.action,
            reference: kb.reference,
            matchedLines: [],
            servers: new Set(),
          });
        }

        const finding = findingsMap.get(kb.id);
        finding.matchedLines.push({
          lineNumber: entry.lineNumber,
          timestamp: entry.timestamp,
          level: entry.level,
          message: entry.message,
          serverName: entry.serverName,
        });
        finding.servers.add(entry.serverName);
      }
    }
  }

  // Finalise findings: convert Set → Array, sort by severity
  const findings = [...findingsMap.values()]
    .map((f) => ({ ...f, servers: [...f.servers] }))
    .sort(
      (a, b) =>
        (SEVERITY_ORDER[b.severity] ?? 0) - (SEVERITY_ORDER[a.severity] ?? 0)
    );

  // Unmatched error/warn lines
  const unmatchedErrors = errorAndWarnEntries.filter(
    (e) => !matchedLineNumbers.has(e.lineNumber)
  );

  // ── Segregation views ──────────────────────────────────────────────────────

  const byServer = {};
  const byCategory = {};
  const bySeverity = { CRITICAL: [], HIGH: [], MEDIUM: [], LOW: [] };
  const byStatus = { open: [], acknowledged: [], resolved: [] };

  for (const f of findings) {
    // by category
    if (!byCategory[f.category]) byCategory[f.category] = [];
    byCategory[f.category].push(f);

    // by severity
    if (!bySeverity[f.severity]) bySeverity[f.severity] = [];
    bySeverity[f.severity].push(f);

    // by status
    if (!byStatus[f.status]) byStatus[f.status] = [];
    byStatus[f.status].push(f);

    // by server
    for (const srv of f.servers) {
      if (!byServer[srv]) byServer[srv] = [];
      byServer[srv].push(f);
    }
  }

  const stats = {
    totalEntries: entries.length,
    errorsFound: entries.filter((e) => e.level === "ERROR").length,
    warningsFound: entries.filter((e) => e.level === "WARN").length,
    findingsCount: findings.length,
    criticalCount: findings.filter((f) => f.severity === "CRITICAL").length,
    highCount: findings.filter((f) => f.severity === "HIGH").length,
    mediumCount: findings.filter((f) => f.severity === "MEDIUM").length,
    serversAffected: Object.keys(byServer).filter((s) => s !== "unknown").length,
    categoriesAffected: Object.keys(byCategory).length,
  };

  return {
    findings,
    unmatchedErrors,
    stats,
    byServer,
    byCategory,
    bySeverity,
    byStatus,
  };
}
