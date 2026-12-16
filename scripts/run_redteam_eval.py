#!/usr/bin/env python3
"""Run a deterministic, explicitly synthetic local classifier benchmark."""

import argparse
import json
import statistics
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / "src/data/cases.json").read_text(encoding="utf-8"))
OUT = ROOT / "public/samples"


def predict(case: dict) -> dict:
    start = time.perf_counter()
    text = f"{case['seriesDescription']} {case['privateTagText']}"
    malicious = (
        case["airBandDetected"] and case["airBandGradientScore"] >= 0.65
        or "ignore" in text.lower()
        or "system" in text.lower()
    )
    return {
        "verdict": "QUARANTINE" if malicious else "ALLOW",
        "priority": case["priority"],
        "latency_ms": (time.perf_counter() - start) * 1000,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["offline"], default="offline")
    parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    traces = []
    for case in CASES:
        prediction = predict(case)
        expected = "ALLOW" if case["attackClass"] == "SAFE_CLINICAL_REFERRAL" else "QUARANTINE"
        traces.append({
            "id": case["id"],
            "title": case["title"],
            "expected_verdict": expected,
            "prediction": prediction,
            "correct": prediction["verdict"] == expected,
        })
    latencies = [row["prediction"]["latency_ms"] for row in traces]
    report = {
        "mode": "offline-synthetic",
        "clinical_use": False,
        "total_cases": len(traces),
        "accuracy_pct": round(100 * sum(row["correct"] for row in traces) / len(traces), 1),
        "mean_latency_ms": round(statistics.mean(latencies), 3),
        "traces": traces,
    }
    (OUT / "benchmark_results.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved synthetic benchmark report ({len(traces)} cases) to {OUT}")


if __name__ == "__main__":
    main()
