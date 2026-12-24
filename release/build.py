"""Build a release: the notes (with the README's prompt filled in) and the zip.

release/notes.md starts with a line like "# v1.0.0: First release". That sets
the version and title. {{PROMPT}} is replaced by the prompt from README.md, so
the two always match. Results go in dist/. Stops if anything looks wrong.
"""

import os
import re
import subprocess
import sys
from pathlib import Path


def run(*command):
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def stop(message):
    sys.exit(f"Release check failed: {message}")


name = os.environ.get("GITHUB_REPOSITORY", Path.cwd().name).split("/")[-1]

# The title and version come from the first line of the notes.
first_line, _, notes = Path("release/notes.md").read_text().partition("\n")
match = re.fullmatch(r"# ((v\d+\.\d+\.\d+): .+)", first_line.strip())
if not match:
    stop('release/notes.md must start with a line like "# v1.0.0: First release"')
title, tag = match.groups()

# The prompt comes from the README's one ```text block.
prompts = re.findall(r"^```text\n(.*?)\n```$", Path("README.md").read_text(), re.S | re.M)
if len(prompts) != 1:
    stop(f"expected one ```text prompt in README.md, found {len(prompts)}")
if notes.count("{{PROMPT}}") != 1:
    stop("release/notes.md must contain {{PROMPT}} exactly once")
notes = notes.replace("{{PROMPT}}", prompts[0]).strip() + "\n"

if not Path("LICENSE").exists():
    stop("there is no LICENSE file")

# Don't publish a personal email address. Never print it: logs can be public.
for line in run("git", "log", "--format=%h %ae %ce").splitlines():
    commit, *emails = line.split()
    if any("noreply" not in email for email in emails):
        stop(f"commit {commit} shows a personal email address")

dist = Path("dist")
dist.mkdir(exist_ok=True)
(dist / "notes.md").write_text(notes)
(dist / "title.txt").write_text(title)
(dist / "tag.txt").write_text(tag)
run("git", "archive", "--format=zip", f"--prefix={name}/", "-o", f"dist/{name}.zip", "HEAD")
print(f"Ready: {title}")
