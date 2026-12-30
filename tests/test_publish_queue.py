"""Pushes to main: which runs wait, which are replaced, and what still checks a replaced push."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest
import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github/workflows"
GATES = ["python", "site", "build", "browser", "export"]


def load(name: str) -> dict:
    return yaml.safe_load((WORKFLOWS / name).read_text())


def triggers(workflow: dict) -> dict:
    return workflow[True] if True in workflow else workflow["on"]


def test_site_queue_newer_push_replaces_only_the_waiting_run() -> None:
    concurrency = load("site.yml")["concurrency"]
    assert concurrency["group"] == "site-${{ github.ref }}"
    assert concurrency["queue"] == "single"
    # A started main run is never cancelled; only pull requests cancel theirs.
    assert concurrency["cancel-in-progress"] == "${{ github.event_name == 'pull_request' }}"


def test_site_deploy_keeps_every_gate() -> None:
    deploy = load("site.yml")["jobs"]["deploy"]
    assert deploy["needs"] == GATES
    assert all(f"needs.{job}.result == 'success'" in deploy["if"] for job in GATES)


def test_scan_tests_on_push_run_outside_the_queue() -> None:
    job = load("site.yml")["jobs"]["scan-tests"]
    assert job["uses"] == "./.github/workflows/scan-tests.yml"
    assert job["if"] == "github.event_name != 'push'"


@pytest.mark.parametrize("name", ["scan-tests.yml", "secret-scan.yml"])
def test_every_push_workflow_is_never_queued_or_filtered(name: str) -> None:
    workflow = load(name)
    # Each compares with the push before it, so skipping one would leave a gap.
    assert triggers(workflow)["push"] == {"branches": ["main"]}
    assert "concurrency" not in workflow
    assert all("concurrency" not in job for job in workflow["jobs"].values())
    assert workflow["permissions"] == {"contents": "read"}


def test_scan_tests_workflow_keeps_the_slow_tests() -> None:
    workflow = load("scan-tests.yml")
    assert "workflow_call" in triggers(workflow)
    steps = workflow["jobs"]["scan-tests"]["steps"]
    assert steps[0]["with"]["fetch-depth"] == 0
    assert "uv run pytest -q -m slow" in [step.get("run") for step in steps]


@pytest.mark.skipif(shutil.which("jq") is None, reason="needs jq")
@pytest.mark.parametrize(("event", "scan", "passes"), [
    ("push", "skipped", True),
    ("push", "failure", False),
    ("pull_request", "success", True),
    ("pull_request", "skipped", False),
    ("pull_request", "failure", False),
    ("workflow_dispatch", "success", True),
    ("workflow_dispatch", "skipped", False),
])
def test_check_scan_result_expected_for_each_event(event: str, scan: str, passes: bool) -> None:
    step = load("site.yml")["jobs"]["check"]["steps"][0]
    deploys = event != "pull_request"
    needs = {job: {"result": "success"} for job in [*GATES, "typeset-render", "typeset-upload", "lilypond-tests"]}
    needs |= {"scan-tests": {"result": scan}, "deploy": {"result": "success" if deploys else "skipped"}}
    env = os.environ | {"NEEDS": json.dumps(needs), "EVENT": event, "DEPLOY_EXPECTED": str(deploys).lower()}
    result = subprocess.run(["bash", "-e", "-c", step["run"]], check=False, env=env, capture_output=True,
                            text=True, timeout=30)
    assert (result.returncode == 0) is passes, result.stderr
