"""
knowledge_base.py
─────────────────
List of known hardware error patterns.
Each entry has: id, pattern (regex), category, severity,
default_status, root_cause, action (list), reference.
"""

import re

KNOWLEDGE_BASE = [
    {
        "id": "MEM-001",
        "pattern": re.compile(r"Uncorrectable ECC error", re.IGNORECASE),
        "category": "MEMORY",
        "severity": "CRITICAL",
        "default_status": "open",
        "root_cause": "Uncorrectable ECC error means the DIMM has a hard fault. Data written to this region may be silently corrupted.",
        "action": [
            "Replace the faulty DIMM module immediately.",
            "Run memtest86+ for 2 full passes on the replacement.",
            "Check motherboard QVL for compatibility.",
        ],
        "reference": "KB-MEM-ECC-001",
    },
    {
        "id": "MEM-002",
        "pattern": re.compile(r"row hammer", re.IGNORECASE),
        "category": "MEMORY",
        "severity": "CRITICAL",
        "default_status": "open",
        "root_cause": "Row hammer vulnerability detected. Repeated access to adjacent memory rows is inducing bit-flips.",
        "action": [
            "Replace DIMM with one that supports TRR mitigation.",
            "Apply BIOS update that enables row-hammer mitigations.",
        ],
        "reference": "CVE-2015-0272",
    },
    {
        "id": "MEM-003",
        "pattern": re.compile(r"correctable ECC errors.*threshold", re.IGNORECASE),
        "category": "MEMORY",
        "severity": "HIGH",
        "default_status": "acknowledged",
        "root_cause": "Correctable ECC errors approaching threshold. DIMM is degrading and will produce uncorrectable errors soon.",
        "action": [
            "Schedule DIMM replacement at next maintenance window.",
            "Monitor error rate — if increasing, replace immediately.",
        ],
        "reference": "KB-MEM-ECC-003",
    },
    {
        "id": "CPU-001",
        "pattern": re.compile(r"thermal throttl", re.IGNORECASE),
        "category": "CPU",
        "severity": "HIGH",
        "default_status": "open",
        "root_cause": "CPU thermal throttling triggered. Clock speed was reduced to prevent damage from overheating.",
        "action": [
            "Reseat the CPU heatsink.",
            "Replace thermal paste — dries out after 2-3 years.",
            "Check fan RPM in BIOS — verify fans are at full speed.",
        ],
        "reference": "KB-CPU-THERMAL-001",
    },
    {
        "id": "CPU-002",
        "pattern": re.compile(r"temperature.*9\d.C", re.IGNORECASE),
        "category": "CPU",
        "severity": "MEDIUM",
        "default_status": "open",
        "root_cause": "CPU temperature within 5 degrees of throttle threshold. Operating near thermal limit.",
        "action": [
            "Monitor temperature trend — if rising, act immediately.",
            "Check chassis airflow and blanking panels.",
        ],
        "reference": "KB-CPU-THERMAL-002",
    },
    {
        "id": "STO-001",
        "pattern": re.compile(r"SMART attribute 197|Current Pending Sectors", re.IGNORECASE),
        "category": "STORAGE",
        "severity": "CRITICAL",
        "default_status": "open",
        "root_cause": "SMART attribute 197 (Pending Sectors) is non-zero. Unstable sectors exist — data loss risk is HIGH.",
        "action": [
            "Back up all data from this drive immediately.",
            "Run vendor diagnostic tool for full surface scan.",
            "Replace drive — do not use for production.",
        ],
        "reference": "KB-STO-SMART-001",
    },
    {
        "id": "STO-002",
        "pattern": re.compile(r"SMART attribute 198|Uncorrectable Sector Count", re.IGNORECASE),
        "category": "STORAGE",
        "severity": "CRITICAL",
        "default_status": "open",
        "root_cause": "SMART attribute 198 (Uncorrectable Sectors) is non-zero. Data in these sectors is permanently lost.",
        "action": [
            "Replace drive immediately.",
            "Restore from last known-good backup.",
        ],
        "reference": "KB-STO-SMART-002",
    },
    {
        "id": "STO-003",
        "pattern": re.compile(r"Drive health score.*Below", re.IGNORECASE),
        "category": "STORAGE",
        "severity": "HIGH",
        "default_status": "acknowledged",
        "root_cause": "Drive composite health score is below acceptable threshold.",
        "action": [
            "Schedule replacement within 30 days.",
            "Increase backup frequency for data on this drive.",
        ],
        "reference": "KB-STO-HEALTH-003",
    },
    {
        "id": "NET-001",
        "pattern": re.compile(r"Packet loss.*[1-9]\d?(\.\d+)?%", re.IGNORECASE),
        "category": "NETWORK",
        "severity": "HIGH",
        "default_status": "open",
        "root_cause": "Packet loss above threshold. Suggests a physical layer problem — cable, transceiver, or NIC fault.",
        "action": [
            "Replace the SFP+ transceiver or DAC cable first.",
            "Test with a known-good cable.",
            "If loss persists, replace the NIC.",
        ],
        "reference": "KB-NET-PACKETLOSS-001",
    },
    {
        "id": "NET-002",
        "pattern": re.compile(r"CRC errors", re.IGNORECASE),
        "category": "NETWORK",
        "severity": "HIGH",
        "default_status": "open",
        "root_cause": "CRC errors indicate frames arriving with corrupted data — almost always a physical layer issue.",
        "action": [
            "Replace network cable or SFP+ module.",
            "Inspect cable for sharp bends or damage.",
        ],
        "reference": "KB-NET-CRC-002",
    },
    {
        "id": "NET-003",
        "pattern": re.compile(r"NIC driver version.*known.*bug", re.IGNORECASE),
        "category": "NETWORK",
        "severity": "MEDIUM",
        "default_status": "acknowledged",
        "root_cause": "Installed NIC driver has a documented bug causing packet loss under sustained load.",
        "action": [
            "Update NIC driver to latest stable version.",
            "Reboot after update and re-run network tests.",
        ],
        "reference": "KB-NET-DRIVER-003",
    },
    {
        "id": "OS-001",
        "pattern": re.compile(r"Kernel panic", re.IGNORECASE),
        "category": "OS",
        "severity": "CRITICAL",
        "default_status": "open",
        "root_cause": "Kernel panic — OS hit an unrecoverable error. VFS mount failure often caused by storage failure or driver crash.",
        "action": [
            "Boot from recovery media and run fsck on the filesystem.",
            "Check GRUB config for correct root device UUID.",
            "Correlate with storage SMART errors.",
        ],
        "reference": "KB-OS-KPANIC-001",
    },
    {
        "id": "OS-002",
        "pattern": re.compile(r"OOM Killer", re.IGNORECASE),
        "category": "OS",
        "severity": "HIGH",
        "default_status": "open",
        "root_cause": "Out-Of-Memory Killer invoked — a process was killed to free RAM. Indicates memory pressure or DIMM failure.",
        "action": [
            "Correlate with DIMM errors — available memory may be reduced.",
            "Profile the killed process for memory leaks.",
        ],
        "reference": "KB-OS-OOM-002",
    },
    {
        "id": "OS-003",
        "pattern": re.compile(r"service.*failed to start", re.IGNORECASE),
        "category": "OS",
        "severity": "MEDIUM",
        "default_status": "open",
        "root_cause": "A systemd service failed to start — dependency issue, misconfiguration, or consequence of another failure.",
        "action": [
            "Run: journalctl -u <service-name> --since today",
            "Check service dependencies with systemctl list-dependencies.",
        ],
        "reference": "KB-OS-SERVICE-003",
    },
]
