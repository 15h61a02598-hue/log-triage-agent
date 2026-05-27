/**
 * server.js — MCP Error Log Analysis Agent
 * ─────────────────────────────────────────────────────────────────────────────
 * Exposes four tools over the Model Context Protocol (MCP):
 *
 *   1. analyze_log_file   — read a .log/.txt/.md file → JSON triage result
 *   2. analyze_log_text   — analyze pasted/raw text directly (no file needed)
 *   3. generate_report    — produce a self-contained HTML report from a file
 *   4. list_known_patterns — list all KB pattern IDs and descriptions
 *
 * Transport: stdio (Claude Desktop, Claude Code, any MCP host)
 *
 * MCP Host config (claude_desktop_config.json):
 *   {
 *     "mcpServers": {
 *       "log-analyzer": {
 *         "command": "node",
 *         "args": ["/absolute/path/to/mcp-log-analyzer/src/server.js"]
 *       }
 *     }
 *   }
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from "fs";
import path from "path";

import { parseLogs } from "./logParser.js";
import { triageLogs } from "./triageEngine.js";
import { generateHtmlReport } from "./reportGenerator.js";
import { knowledgeBase } from "./knowledgeBase.js";

// ── Server bootstrap ─────────────────────────────────────────────────────────

const server = new Server(
  { name: "mcp-log-analyzer", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ── Tool definitions ─────────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "analyze_log_file",
      description:
        "Parse a hardware/test log file (.log, .txt, .md, notepad export), match errors against the knowledge base, and return a structured JSON triage result with root-cause hints, suggested actions, and segregation by severity, category, server name, and status.",
      inputSchema: {
        type: "object",
        properties: {
          log_file_path: {
            type: "string",
            description: "Absolute or relative path to the log file (.log, .txt, .md).",
          },
          min_level: {
            type: "string",
            enum: ["INFO", "PASS", "WARN", "ERROR"],
            description: "Minimum log level to include. Default: WARN",
            default: "WARN",
          },
        },
        required: ["log_file_path"],
      },
    },
    {
      name: "analyze_log_text",
      description:
        "Analyze raw log text pasted directly (no file needed). Supports the same formats as analyze_log_file. Returns the same structured JSON triage result.",
      inputSchema: {
        type: "object",
        properties: {
          log_text: {
            type: "string",
            description: "Raw log content as a string (pasted text, notepad export, etc.).",
          },
          source_label: {
            type: "string",
            description: "Optional label for this input (e.g. 'pasted-text', 'clipboard').",
            default: "pasted-text",
          },
        },
        required: ["log_text"],
      },
    },
    {
      name: "generate_report",
      description:
        "Analyze a log file and produce a self-contained interactive HTML report with findings, root-cause analysis, remediation steps, and segregation tabs (by severity, category, server, status). Returns the path of the saved report.",
      inputSchema: {
        type: "object",
        properties: {
          log_file_path: {
            type: "string",
            description: "Path to the .log/.txt/.md file to analyze.",
          },
          output_dir: {
            type: "string",
            description: "Directory for the HTML report. Defaults to ./reports/",
            default: "./reports",
          },
        },
        required: ["log_file_path"],
      },
    },
    {
      name: "list_known_patterns",
      description:
        "List all error patterns in the knowledge base — IDs, categories, severities, and regex descriptions.",
      inputSchema: { type: "object", properties: {} },
    },
  ],
}));

// ── Tool handlers ────────────────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    // ── analyze_log_file ─────────────────────────────────────────────────────
    if (name === "analyze_log_file") {
      const filePath = args.log_file_path;
      if (!fs.existsSync(filePath)) return errorResponse(`File not found: ${filePath}`);

      const rawText = fs.readFileSync(filePath, "utf-8");
      const { entries, summary } = parseLogs(rawText, path.basename(filePath));
      const triageResult = triageLogs(entries);

      return jsonResponse({ file: path.basename(filePath), parseSummary: summary, ...triageResult });
    }

    // ── analyze_log_text ─────────────────────────────────────────────────────
    if (name === "analyze_log_text") {
      const label = args.source_label || "pasted-text";
      const { entries, summary } = parseLogs(args.log_text, label);
      const triageResult = triageLogs(entries);

      return jsonResponse({ source: label, parseSummary: summary, ...triageResult });
    }

    // ── generate_report ──────────────────────────────────────────────────────
    if (name === "generate_report") {
      const filePath = args.log_file_path;
      const outputDir = args.output_dir || "./reports";

      if (!fs.existsSync(filePath)) return errorResponse(`File not found: ${filePath}`);

      fs.mkdirSync(outputDir, { recursive: true });

      const rawText = fs.readFileSync(filePath, "utf-8");
      const { entries } = parseLogs(rawText, path.basename(filePath));
      const triageResult = triageLogs(entries);

      const baseName = path.basename(filePath, path.extname(filePath));
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const reportPath = path.join(outputDir, `${baseName}_report_${stamp}.html`);

      const html = generateHtmlReport(triageResult, path.basename(filePath));
      fs.writeFileSync(reportPath, html, "utf-8");

      return jsonResponse({
        status: "success",
        reportPath: path.resolve(reportPath),
        stats: triageResult.stats,
        message: `Report generated with ${triageResult.stats.findingsCount} finding(s). Open in a browser to view.`,
      });
    }

    // ── list_known_patterns ──────────────────────────────────────────────────
    if (name === "list_known_patterns") {
      const patterns = knowledgeBase.map((kb) => ({
        id: kb.id,
        category: kb.category,
        severity: kb.severity,
        pattern: kb.pattern.toString(),
        reference: kb.reference,
      }));
      return jsonResponse({ totalPatterns: patterns.length, patterns });
    }

    return errorResponse(`Unknown tool: ${name}`);
  } catch (err) {
    return errorResponse(`Internal error: ${err.message}`);
  }
});

// ── Start ────────────────────────────────────────────────────────────────────

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("✅ MCP Log Analyzer ready on stdio.");

// ── Helpers ──────────────────────────────────────────────────────────────────

function jsonResponse(obj) {
  return { content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] };
}
function errorResponse(msg) {
  return { content: [{ type: "text", text: JSON.stringify({ error: msg }) }], isError: true };
}
