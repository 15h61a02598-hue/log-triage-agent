# log-triage-agent — Python

Error Log Analysis Agent — Python version

## How to Run
No dependencies needed. Just Python 3.8+.

```
python src/demo.py
```

Open reports/report.html in your browser to see the full report.

## Files
- src/knowledge_base.py   — 14 known error patterns with root causes and fix steps
- src/log_parser.py       — reads log files in 6 different formats
- src/triage_engine.py    — matches errors against the knowledge base
- src/report_generator.py — builds the HTML report
- src/demo.py             — run this to see everything working
- logs/test.log           — sample log with 3 servers

## Adding New Patterns
Add one entry to knowledge_base.py. No other files change.
