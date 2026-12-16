"""Validate inventory coverage and review evidence without modifying app sources."""
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[2]
docs = root / "docs"


def read_csv(name):
    with (docs / name).open(encoding="utf8", newline="") as handle:
        return list(csv.DictReader(handle))


def require(condition, description):
    if not condition:
        raise ValueError(description)


def check():
    output = subprocess.check_output(
        ["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=root
    )
    paths = {p for p in output.decode().split("\0") if p and (root / p).is_file()}
    inventory = read_csv("FILE-INVENTORY.csv")
    indexed = {row["path"]: row for row in inventory}
    require(len(indexed) == len(inventory), "Duplicate inventory entry")
    require(paths == set(indexed), f"Inventory mismatch {paths ^ set(indexed)}")

    reviews = json.loads((docs / "MANUAL-REVIEWS.json").read_text())
    require(not (set(reviews) - paths), "Review references a missing file")
    for path, review in reviews.items():
        row = indexed[path]
        digest = hashlib.sha256((root / path).read_bytes()).hexdigest()
        require(digest == review["sha256"], f"Review outdated for {path}")
        require(row["review"] == "manual" and row["next"] == review["decision"], path)
        report = docs / review["evidence"]
        require(report.is_file() and row["evidence"] == report.name, path)
        require(Path(path).name in report.read_text(), f"No evidence in {report} for {path}")

    dependencies = read_csv("DEPENDENCIES.csv")
    edges = set()
    for edge in dependencies:
        source = edge["source"]
        require(source in paths, source)
        require(edge["kind"] != "unresolved", f"Unresolved {edge}")
        if edge["kind"] == "local":
            require(set(edge["local_candidates"].split(" | ")) <= paths, str(edge))
        edges.add((source, edge["specifier"]))
    expected = set()
    sources = 0
    for path, row in indexed.items():
        if not re.search(r"\.[cm]?[jt]sx?$", path):
            continue
        sources += 1
        require(int(row["lines"]) == len((root / path).read_text().splitlines()), path)
        require(row["symbols"] or row["dependencies"], f"Empty analysis for {path}")
        if row["dependencies"]:
            expected.update((path, dep) for dep in row["dependencies"].split(" | "))
    require(edges == expected and len(edges) == len(dependencies), "Dependency mismatch")
    screens = {p for p in paths if p.startswith("mobile/app/") and p.endswith(".tsx")}
    mapped = {"mobile/app/" + line["screen"] for line in read_csv("NAVIGATION.csv")}
    require(screens == mapped and screens <= set(reviews), "Route review mismatch")
    print(f"{len(paths)} paths, {sources} TS/JS, {len(edges)} edges, {len(reviews)} reviews")


if __name__ == "__main__":
    check()
