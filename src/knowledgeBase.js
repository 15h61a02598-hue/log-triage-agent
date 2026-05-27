/**
 * knowledgeBase.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Central repository of known hardware/test error patterns.
 * Each entry maps a regex pattern to:
 *   - category    : domain area (MEMORY, CPU, STORAGE, NETWORK, OS)
 *   - severity    : CRITICAL | HIGH | MEDIUM | LOW
 *   - rootCause   : human-readable diagnosis
 *   - action      : recommended remediation steps
 *   - reference   : doc / KB article reference
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const knowledgeBase = [
  // ── MEMORY ──────────────────────────────────────────────────────────────────
  {
    id: "MEM-001",
    pattern: /Uncorrectable ECC error/i,
    category: "MEMORY",
    severity: "CRITICAL",
    rootCause:
      "Uncorrectable ECC error indicates a hard memory fault. The DIMM has a bit that cannot be corrected by hardware, meaning data written to this region may be corrupted silently.",
    action: [
      "Immediately replace the faulty DIMM module.",
      "Run memtest86+ for ≥2 full passes on replacement module before re-deploying.",
      "Check motherboard memory QVL (Qualified Vendor List) for compatibility.",
      "Inspect DIMM slot contacts for corrosion or bent pins.",
    ],
    reference: "KB-MEM-ECC-001 | JEDEC Standard 21C",
  },
  {
    id: "MEM-002",
    pattern: /row hammer/i,
    category: "MEMORY",
    severity: "CRITICAL",
    rootCause:
      "Row hammer vulnerability pattern detected. Repeated access to adjacent memory rows is inducing bit-flips, a known hardware security and stability issue in DDR3/DDR4 DRAM.",
    action: [
      "Replace DIMM with one that supports TRR (Target Row Refresh) mitigation.",
      "Enable pTRR or LPDDR4X with built-in RHP if supported by platform.",
      "Apply firmware/BIOS update that enables vendor row-hammer mitigations.",
    ],
    reference: "CVE-2015-0272 | KB-MEM-ROWHAMMER-002",
  },
  {
    id: "MEM-003",
    pattern: /correctable ECC errors.*threshold/i,
    category: "MEMORY",
    severity: "HIGH",
    rootCause:
      "Correctable ECC errors are approaching the warning threshold. While currently recoverable, this trend indicates the DIMM is degrading and will likely produce uncorrectable errors soon.",
    action: [
      "Schedule DIMM replacement during next maintenance window.",
      "Monitor error rate — if rate increases, replace immediately.",
      "Check system logs for temperature anomalies near memory slots.",
    ],
    reference: "KB-MEM-ECC-003",
  },

  // ── CPU ──────────────────────────────────────────────────────────────────────
  {
    id: "CPU-001",
    pattern: /thermal throttl/i,
    category: "CPU",
    severity: "HIGH",
    rootCause:
      "CPU thermal throttling has been triggered. The processor exceeded its thermal design point (TDP) and automatically reduced clock speed to prevent damage. Sustained throttling causes significant performance degradation.",
    action: [
      "Inspect and reseat the CPU heatsink — ensure even contact pressure.",
      "Replace thermal interface material (TIM / thermal paste) — dries out after 2–3 years.",
      "Check fan RPM in BIOS/iDRAC — verify fans are operating at full speed.",
      "Review airflow path in chassis for obstructions.",
      "Consider upgrading to a higher TDP cooler for sustained workloads.",
    ],
    reference: "KB-CPU-THERMAL-001 | Intel Thermal Design Guide Rev 4",
  },
  {
    id: "CPU-002",
    pattern: /temperature.*9[0-9]°C/i,
    category: "CPU",
    severity: "MEDIUM",
    rootCause:
      "CPU core temperature is within 5°C of the thermal throttle threshold. The system is operating near its thermal limit, likely due to inadequate cooling or high ambient temperature.",
    action: [
      "Monitor temperature trend — if rising, act immediately.",
      "Reduce ambient room temperature or improve rack airflow.",
      "Check that chassis blanking panels are fitted to prevent hot-air recirculation.",
    ],
    reference: "KB-CPU-THERMAL-002",
  },

  // ── STORAGE ──────────────────────────────────────────────────────────────────
  {
    id: "STO-001",
    pattern: /SMART attribute 197|Current Pending Sectors/i,
    category: "STORAGE",
    severity: "CRITICAL",
    rootCause:
      "SMART attribute 197 (Current Pending Sectors) is non-zero. These are sectors the drive has marked as unstable — read errors occurred and the data has not yet been relocated. Data loss risk is HIGH.",
    action: [
      "IMMEDIATELY back up all data from this drive.",
      "Run a full surface scan (badblocks -sv or vendor diagnostic tool).",
      "Replace drive — pending sectors that cannot be reallocated indicate imminent failure.",
      "Do not use drive for production until replaced and verified.",
    ],
    reference: "KB-STO-SMART-001 | Backblaze HDD Reliability Study",
  },
  {
    id: "STO-002",
    pattern: /SMART attribute 198|Uncorrectable Sector Count/i,
    category: "STORAGE",
    severity: "CRITICAL",
    rootCause:
      "SMART attribute 198 (Uncorrectable Sector Count) is non-zero. Sectors exist that could not be read successfully and could not be reallocated. Data in these sectors is permanently lost.",
    action: [
      "Replace drive immediately — this metric being non-zero is a hard failure indicator.",
      "Restore from last known-good backup.",
      "File RMA with drive manufacturer if under warranty.",
    ],
    reference: "KB-STO-SMART-002",
  },
  {
    id: "STO-003",
    pattern: /Drive health score.*Below/i,
    category: "STORAGE",
    severity: "HIGH",
    rootCause:
      "Overall drive health score is below the acceptable threshold, aggregating multiple SMART attributes into a composite risk score.",
    action: [
      "Treat as pre-failure — schedule replacement within 30 days.",
      "Increase backup frequency for data on this drive.",
    ],
    reference: "KB-STO-HEALTH-003",
  },

  // ── NETWORK ──────────────────────────────────────────────────────────────────
  {
    id: "NET-001",
    pattern: /Packet loss.*[1-9][0-9]?(\.[0-9]+)?%/i,
    category: "NETWORK",
    severity: "HIGH",
    rootCause:
      "Packet loss above threshold detected during sustained throughput testing. High packet loss at the NIC level (vs switch) suggests a physical layer problem — cable, transceiver, or NIC hardware fault.",
    action: [
      "Replace the SFP+ transceiver or DAC cable first (lowest-cost fix).",
      "Test with a known-good cable of the same spec.",
      "If loss persists, replace the NIC.",
      "Verify switch port error counters — rule out upstream switch issue.",
    ],
    reference: "KB-NET-PACKETLOSS-001",
  },
  {
    id: "NET-002",
    pattern: /CRC errors/i,
    category: "NETWORK",
    severity: "HIGH",
    rootCause:
      "CRC (Cyclic Redundancy Check) errors indicate frames arriving with corrupted data. This is almost always a physical layer issue — electrical interference, a faulty cable, or a failing transceiver.",
    action: [
      "Replace network cable or SFP+ module.",
      "Inspect cable for sharp bends, crimps, or damage.",
      "Check cable length does not exceed spec for the selected standard.",
      "Verify grounding — electrical noise can induce CRC errors.",
    ],
    reference: "KB-NET-CRC-002 | IEEE 802.3",
  },
  {
    id: "NET-003",
    pattern: /NIC driver version.*known.*bug/i,
    category: "NETWORK",
    severity: "MEDIUM",
    rootCause:
      "The installed NIC driver version has a documented bug that causes packet loss under sustained load.",
    action: [
      "Update NIC driver to the latest stable version from vendor website.",
      "Consult driver release notes to confirm the fix is included.",
      "Reboot after driver update and re-run network tests.",
    ],
    reference: "KB-NET-DRIVER-003 | NIC Vendor Advisory #2024-09",
  },

  // ── OS / KERNEL ──────────────────────────────────────────────────────────────
  {
    id: "OS-001",
    pattern: /Kernel panic/i,
    category: "OS",
    severity: "CRITICAL",
    rootCause:
      "Kernel panic detected — the OS encountered an unrecoverable error and halted. 'VFS: Unable to mount root fs' indicates the boot device was not accessible, often caused by storage failure, misconfigured bootloader, or driver crash.",
    action: [
      "Boot from recovery/live media and inspect filesystem (fsck).",
      "Check GRUB/bootloader config for correct root device UUID.",
      "Correlate with storage SMART errors — storage failure is the likely root cause here.",
      "Review dmesg and /var/log/kern.log from last successful boot.",
    ],
    reference: "KB-OS-KPANIC-001 | Linux Kernel Docs",
  },
  {
    id: "OS-002",
    pattern: /OOM Killer/i,
    category: "OS",
    severity: "HIGH",
    rootCause:
      "The Out-Of-Memory (OOM) Killer was invoked, terminating a process to free RAM. This indicates memory pressure — either a memory leak, workload exceeding available RAM, or loss of memory capacity due to DIMM failure.",
    action: [
      "Correlate with DIMM errors above — available memory may have been reduced.",
      "Profile the killed process for memory leaks (Valgrind, heaptrack).",
      "Consider increasing system RAM or adding swap space as short-term mitigation.",
      "Set appropriate cgroup memory limits to prevent OOM-kills in production.",
    ],
    reference: "KB-OS-OOM-002",
  },
  {
    id: "OS-003",
    pattern: /service.*failed to start/i,
    category: "OS",
    severity: "MEDIUM",
    rootCause:
      "A systemd service failed to start. This may be a dependency issue, misconfiguration, or consequence of another hardware/OS failure in this session.",
    action: [
      "Run: journalctl -u <service-name> --since today",
      "Check service dependencies (systemctl list-dependencies).",
      "Verify the binary/script path is correct and executable.",
    ],
    reference: "KB-OS-SERVICE-003",
  },
];
