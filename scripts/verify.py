"""Check tracked files and the tagged installation instructions."""
import json
import re
import subprocess
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent.parent

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)

def require(condition, reason):
    if not condition:
        raise SystemExit(reason)

require((ROOT / ".git").exists(), "Run from a Git checkout.")
tree = {}
for row in git("ls-files", "--stage", "-z").split(b"\0"):
    if not row:
        continue
    meta, path = row.split(b"\t", 1)
    mode, _, stage = meta.split()
    name = path.decode("utf-8")
    file = PurePosixPath(name)
    require(stage == b"0" and mode in (b"100644", b"100755"), f"Unsupported file {name}")
    require(not file.is_absolute() and ".." not in file.parts and "\\" not in name, f"Unsafe name {name}")
    require(not any(s in file.parts for s in (".git", "Archive", "__pycache__", ".venv", ".codex", "node_modules", "dist")), f"Private directory in {name}")
    require(not re.search(r"(^|/)(\.env($|\.)|\.npmrc$|\.DS_Store$)|\.(sqlite.*|key|pem|p12|db(?:-.*)?|log|zip|tgz)$", name, re.I), f"Private file {name}")
    path = ROOT / name
    require(path.is_file() and not path.is_symlink(), f"Missing or invalid file {name}")
    tree[name] = path.read_bytes()

def version(name):
    return json.loads(tree[name])["version"]

v = version("plugins/thread-notes/plugin.json")
require(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", v) and v == version("package.json") == version("package-lock.json"), "Version mismatch")
require(json.loads(tree["package-lock.json"])["packages"][""]["version"] == v, "Lockfile root version mismatch")
runtime = {
    ".agents/plugins/marketplace.json", "scripts/install.sh", "scripts/install.mjs", "scripts/github.sh", "scripts/check.mjs",
    "LICENSE", "PRIVACY.md", "SECURITY.md", "README.md", "README.zh-TW.md", "RELEASE.md",
    "SPEC.md", "CONTRIBUTING.md", "THIRD_PARTY.md", "CHANGELOG.md", "package.json",
    "docs/images/session-note.png", "docs/images/session-note-zh-TW.png", "docs/images/languages.png",
    "docs/images/preview.png",
}
runtime.update("plugins/thread-notes/" + path for path in (
    "plugin.json", "mcp.json", "run.sh", "server.cjs", "panel.html", "assets/icon.svg",
    "THIRD-PARTY.txt", "skills/thread-notes/SKILL.md"))
require(runtime <= tree.keys(), "Missing runtime or documentation file.")
require(all(n in runtime for n in tree if n.startswith("plugins/")), "Review new plugin files before distribution.")
require({"scripts/verify.py", "src/build.mjs", "tests/plugin.test.mjs", "tests/panel.py", "tests/requirements.txt", ".github/dependabot.yml", ".github/workflows/verify.yml"} <= tree.keys(), "Source tree incomplete.")
for name in ("README.md", "README.zh-TW.md", "RELEASE.md", "SPEC.md", "src/engine.mjs"):
    require(v.encode() in tree[name], f"Update {name} for {v}")

for name, data in tree.items():
    if not name.endswith(".md"):
        continue
    for link, src in re.findall(r'\]\(([^)]+)\)|src="([^"]+)"', data.decode()):
        url = (link or src).split("#", 1)[0]
        if url and not url.startswith("https://"):
            target = PurePosixPath(name).parent / url
            require(str(target) in tree, f"Missing local link in {name} to {url}")

command = r'''(d=$(mktemp -d) || exit 1; trap 'rm -rf -- "$d"' EXIT; git -c advice.detachedHead=false clone -q --depth 1 -b vVERSION https://github.com/zgmfx10azxcv/session-note.git "$d" && bash "$d/scripts/install.sh" --github)'''.replace("VERSION", v)
github_cli = r'''(s=$(gh api 'repos/zgmfx10azxcv/session-note/contents/scripts/github.sh?ref=vVERSION' -H 'Accept: application/vnd.github.raw+json') && bash -c "$s")'''.replace("VERSION", v)
require(f"tag=v{v}\n" in tree["scripts/github.sh"].decode(), "GitHub CLI bootstrap tag mismatch")
for name in ("README.md", "README.zh-TW.md"):
    doc = tree[name].decode()
    section = re.split(r"^## ", doc, flags=re.M)[1]
    blocks = re.findall(r"```sh\n(.*?)\n```", section, re.S)
    require(blocks == [command, github_cli], f"Check the one-line install and update command in {name}")
    require(not re.search(r"\.zip\b|SHA256SUMS", doc, re.I), f"Obsolete installer in {name}")
print(f"Verified {len(tree)} tracked files and both READMEs for v{v}.")
