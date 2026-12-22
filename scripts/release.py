"""Audit the Git index and build a deterministic source archive from its blobs."""

import argparse
import hashlib
import re
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = {
    "examples/events.json": "9604f710b79184b75fdd9155097ab058a2bf6cdd3a90fc3145d26769c2302eb3",
    "examples/history.json": "7777a09efa9abd8ba7ded3e7ec40c564647d4a8cc6da1611c116d12d77443f42",
    "examples/journals.json": "52fb6e32464e4c02e4cd4d77fa37344e618a3ce9fd84c0cde615931fa09a87c4",
    "examples/submissions.json": "b053e8b4f0077ec3ac6803f0c036ac0e35c2ad5a95ab33c9c05148d60f528247",
}
FILES = {
    ".gitattributes",
    ".gitignore",
    ".github/ISSUE_TEMPLATE/date.md",
    ".github/workflows/ci.yml",
    "CHANGELOG.md",
    "CONTRIBUTING.md",
    "LICENSE",
    "README.md",
    "THIRD_PARTY_NOTICES.md",
    "app.py",
    "events.py",
    "submissions.py",
    "package.json",
    "package-lock.json",
    "requirements.txt",
    "scripts/release.py",
    "public/CCFDDL-LICENSE.txt",
    "public/Feather-LICENSE.txt",
    "public/Inter-LICENSE.txt",
    "public/Lucide-LICENSE.txt",
    "public/icons.js",
    "public/index.html",
    "public/inter.woff2",
    "public/main.js",
    "public/mark.svg",
    "public/style.css",
    "tests/browser.cjs",
    "tests/test_app.py",
    "tests/test_release.py",
    *EXAMPLES,
}
VERSION = re.compile(r"v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)", re.ASCII)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def read_index():
    entries = {}
    for raw in git("ls-files", "--stage", "-z").split(b"\0"):
        if not raw:
            continue
        meta, name = raw.decode("utf-8").split("\t", 1)
        mode, oid, stage = meta.split()
        if mode != "100644" or stage != "0" or name in entries:
            raise ValueError("Only regular, unconflicted files can be published")
        entries[name] = oid
    if entries.keys() != FILES:
        raise ValueError(
            "Unexpected or missing tracked files. Review the public file list."
        )
    return {name: git("cat-file", "blob", oid) for name, oid in entries.items()}


def audit(files):
    if files.keys() != FILES:
        raise ValueError("Source tree does not match the public file list")
    for name, data in files.items():
        if name in EXAMPLES and hashlib.sha256(data).hexdigest() != EXAMPLES[name]:
            raise ValueError("Example contents changed. Review the fictional fixtures.")
        if not data or len(data) > 200_000:
            raise ValueError(f"Unexpected file size for {name}")
        if name == "public/inter.woff2":
            if (
                hashlib.sha256(data).hexdigest()
                != "7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90"
            ):
                raise ValueError("Unexpected font binary")
        elif b"\0" in data or "\r" in data.decode("utf-8"):
            raise ValueError(f"Expected UTF-8 text with LF endings in {name}")


def build(files, tag, dest):
    if not VERSION.fullmatch(tag):
        raise ValueError("Use a stable version tag such as v1.0.0")
    audit(files)
    notes = files["CHANGELOG.md"].decode("utf-8").split("\n## ", 2)
    if len(notes) < 2 or not notes[1].startswith(tag + " "):
        raise ValueError("The first changelog entry must match the tag")
    release = notes[1].partition("\n")[2].strip()
    if not release:
        raise ValueError("Add release notes to CHANGELOG.md")
    dest.mkdir(parents=True, exist_ok=True)
    stem = f"venuesift-{tag}"
    path = dest / (stem + ".zip")
    # Fixed timestamps and uncompressed entries make checksums portable.
    with ZipFile(path, "w") as archive:
        for name in sorted(files):
            entry = ZipInfo(f"{stem}/{name}", (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, files[name])
    with ZipFile(path) as archive:
        if archive.testzip() or len(archive.namelist()) != len(FILES):
            raise ValueError("Archive verification failed")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    (dest / "SHA256SUMS.txt").write_bytes(f"{digest}  {path.name}\n".encode())
    (dest / "notes.md").write_bytes((release + "\n").encode())
    print(f"Built {path.name} with {len(files)} files. SHA-256 {digest}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tag", help="Build the release for this version")
    args = parser.parse_args()
    files = read_index()
    if args.tag:
        build(files, args.tag, ROOT / "dist")
    else:
        audit(files)
        print(
            f"Verified {len(files)} tracked files and {len(EXAMPLES)} fictional fixtures."
        )
