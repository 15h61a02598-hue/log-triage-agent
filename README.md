# log-triage-agent — JavaScript / Node.js

MCP Server — Error Log Analysis Agent

## Run on StackBlitz (no install needed)
1. Go to stackblitz.com/fork/node
2. Delete index.js, create folders: src  logs  reports
3. Paste each file from src/ into the src folder on StackBlitz
4. Paste test.log into the logs folder
5. In the terminal: node src/demo.js
6. Open reports/report.html to view the report

## Run Locally
```
npm install
node src/demo.js
```

## Files
- src/knowledgeBase.js   — 14 known error patterns with root causes and fix steps
- src/logParser.js       — reads log files in 6 different formats
- src/triageEngine.js    — matches errors against the knowledge base
- src/reportGenerator.js — builds the HTML report
- src/demo.js            — standalone runner, no Claude needed
- src/server.js          — MCP server for Claude Desktop
- logs/test.log          — sample log with 3 servers
