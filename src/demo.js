/**
 * demo.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Standalone demo — runs the full analysis pipeline directly (no MCP host
 * needed). Useful for testing, CI, or presenting the PoC without a Claude
 * Desktop / Claude Code setup.
 *
 * Run:
 *   node src/demo.js
 * ─────────────────────────────────────────────────────────────────────────────
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { parseLogs } from "./logParser.js";
import { triageLogs } from "./triageEngine.js";
import { generateHtmlReport } from "./reportGenerator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

// ── Config ───────────────────────────────────────────────────────────────────

const LOG_FILE = path.join(ROOT, "logs", "sample_hardware.log");
const REPORT_DIR = path.join(ROOT, "reports");

// ── Colors for terminal output ───────────────────────────────────────────────

const C = {
  reset:    "\x1b[0m",
  bold:     "\x1b[1m",
  red:      "\x1b[31m",
  yellow:   "\x1b[33m",
  green:    "\x1b[32m",
  cyan:     "\x1b[36m",
  magenta:  "\x1b[35m",
  gray:     "\x1b[90m",
  bgRed:    "\x1b[41m",
  bgYellow: "\x1b[43m",
};

function severityColor(sev) {
  return { CRITICAL: C.red, HIGH: C.yellow, MEDIUM: C.magenta, LOW: C.green }[sev] || C.reset;
}

// ── Main ─────────────────────────────────────────────────────────────────────

console.log(`\n${C.bold}${C.cyan}╔══════════════════════════════════════════════════════╗`);
console.log(`║      MCP Error Log Analysis Agent — Demo Run          ║`);
console.log(`╚══════════════════════════════════════════════════════╝${C.reset}\n`);

// Step 1 — Read log file
console.log(`${C.bold}[1/4] Reading log file...${C.reset}`);
if (!fs.existsSync(LOG_FILE)) {
  console.error(`${C.red}✗ Log file not found: ${LOG_FILE}${C.reset}`);
  process.exit(1);
}
const rawText = fs.readFileSync(LOG_FILE, "utf-8");
console.log(`${C.green}✓ Loaded:${C.reset} ${LOG_FILE}\n`);

// Step 2 — Parse
console.log(`${C.bold}[2/4] Parsing log entries...${C.reset}`);
const { entries, summary } = parseLogs(rawText);
console.log(`${C.green}✓ Parsed ${summary.total} log lines${C.reset}`);
console.log(
  `   INFO: ${summary.byLevel.INFO}  PASS: ${summary.byLevel.PASS}  ` +
  `${C.yellow}WARN: ${summary.byLevel.WARN}${C.reset}  ${C.red}ERROR: ${summary.byLevel.ERROR}${C.reset}\n`
);

// Step 3 — Triage
console.log(`${C.bold}[3/4] Running triage against knowledge base...${C.reset}`);
const triageResult = triageLogs(entries);
const { findings, unmatchedErrors, stats } = triageResult;

console.log(`${C.green}✓ Triage complete${C.reset}`);
console.log(`   Total findings  : ${C.bold}${stats.findingsCount}${C.reset}`);
console.log(`   ${C.red}CRITICAL         : ${stats.criticalCount}${C.reset}`);
console.log(`   ${C.yellow}HIGH             : ${stats.highCount}${C.reset}`);
console.log(`   ${C.magenta}MEDIUM           : ${stats.mediumCount}${C.reset}`);
console.log(`   Unmatched lines  : ${unmatchedErrors.length}\n`);

// Step 4 — Print findings summary to terminal
console.log(`${C.bold}[4/4] Findings Summary${C.reset}`);
console.log("─".repeat(70));

findings.forEach((f, i) => {
  const sc = severityColor(f.severity);
  console.log(
    `\n${C.bold}${i + 1}. [${sc}${f.severity}${C.reset}${C.bold}] ${f.id} — ${f.category}${C.reset}`
  );
  console.log(`   Root Cause : ${f.rootCause.slice(0, 120)}...`);
  console.log(`   Actions    :`);
  f.action.slice(0, 2).forEach((a) => console.log(`     • ${a}`));
  if (f.action.length > 2) console.log(`     ${C.gray}... + ${f.action.length - 2} more action(s)${C.reset}`);
  console.log(`   Evidence   : ${f.matchedLines.length} log line(s) matched`);
  console.log(`   Reference  : ${C.gray}${f.reference}${C.reset}`);
});

// Step 5 — Generate HTML report
console.log("\n" + "─".repeat(70));
console.log(`\n${C.bold}Generating HTML report...${C.reset}`);
fs.mkdirSync(REPORT_DIR, { recursive: true });

const ts = new Date().toISOString().replace(/[:.]/g, "-");
const reportPath = path.join(REPORT_DIR, `sample_hardware_report_${ts}.html`);
const html = generateHtmlReport(triageResult, "sample_hardware.log");
fs.writeFileSync(reportPath, html, "utf-8");

console.log(`${C.green}✓ HTML report saved:${C.reset}`);
console.log(`   ${C.cyan}${reportPath}${C.reset}`);
console.log(`\n${C.bold}Open the HTML file in your browser to view the full report.${C.reset}\n`);
