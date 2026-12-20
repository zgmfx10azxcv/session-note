"""Check tracked files and the curl installation instructions."""
import hashlib
import json
import re
import subprocess
import argparse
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
    data = tree[name] = path.read_bytes()
    # Focused preflight only. Never print the matched value into Actions logs.
    require(not re.search(rb"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{48,}|sk-(?:proj-)?[a-zA-Z0-9_-]{32,}|AKIA[A-Z0-9]{16}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----)", data), f"Review possible credential in {name}")
    require(not re.search(rb"\x2fUsers/(?!runner/|Shared/)[^/\s]{2,48}/",data), f"Review user path in {name}")

def version(name):
    return json.loads(tree[name])["version"]

v = version("plugins/thread-notes/plugin.json")
require(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", v) and v == version("package.json") == version("package-lock.json"), "Version mismatch")
require(json.loads(tree["package-lock.json"])["packages"][""]["version"] == v, "Lockfile root version mismatch")
runtime = {
    ".agents/plugins/marketplace.json", "install.sh", "scripts/install.sh", "scripts/install.mjs", "scripts/github.sh", "scripts/check.mjs",
    "scripts/transaction.mjs", "scripts/managed.mjs", "scripts/runtime.mjs", "scripts/runtime-sha256.json",
    "LICENSE", "PRIVACY.md", "SECURITY.md", "README.md", "README.zh-TW.md", "RELEASE.md",
    "docs/images/version.svg", "PUBLISHING.md", "SPEC.md", "CONTRIBUTING.md", "THIRD_PARTY.md", "CHANGELOG.md", "package.json",
    "docs/images/session-note.png", "docs/images/session-note-zh-TW.png", "docs/images/languages.png",
    "docs/images/preview.png",
}
runtime.update("plugins/thread-notes/" + path for path in (
    "plugin.json", "mcp.json", "run.sh", "server.cjs", "panel.html", "assets/icon.svg",
    "THIRD-PARTY.txt", "skills/thread-notes/SKILL.md"))
require(runtime <= tree.keys(), "Missing runtime or documentation file.")
require(all(n in runtime for n in tree if n.startswith("plugins/")), "Review new plugin files before distribution.")
require({"scripts/verify.py", "src/build.mjs", "tests/plugin.test.mjs", "tests/installer.test.mjs", "tests/panel.py", "tests/requirements.txt", ".github/dependabot.yml", ".github/workflows/verify.yml"} <= tree.keys(), "Source tree incomplete.")
for name in ("README.md", "README.zh-TW.md", "RELEASE.md", "SPEC.md", "docs/images/version.svg", "src/engine.mjs"):
    require(v.encode() in tree[name], f"Update {name} for {v}")

for name, data in tree.items():
    if not name.endswith(".md"):
        continue
    for link, src in re.findall(r'\]\(([^)]+)\)|src="([^"]+)"', data.decode()):
        url = (link or src).split("#", 1)[0]
        if url and not url.startswith("https://"):
            target = PurePosixPath(name).parent / url
            require(str(target) in tree, f"Missing local link in {name} to {url}")

command = '(s=$(curl -qfsSu github https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash -s private <<<"$s")'
public = '(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")'
script = tree["install.sh"].decode()
require(f"  release=v{v}\n" in script, "Wrong release tag")
pinned = {name: sha for sha, name in re.findall(r"^([0-9a-f]{64})  (.+)$",script,re.M)}
inputs = {"plugins/thread-notes/run.sh","package.json","scripts/install.sh","scripts/runtime-sha256.json"}
inputs.update(n for n in tree if n.startswith("scripts/") and n.endswith(".mjs"))
require(pinned == {name:hashlib.sha256(tree[name]).hexdigest() for name in inputs}, "Run npm run build to refresh the installer hashes")
wrapper = tree["scripts/github.sh"].decode()
require([line.strip() for line in wrapper.splitlines() if "curl " in line] == [command, public], "GitHub Raw command mismatch")
subprocess.run(["bash", "-n", "scripts/github.sh"], cwd=ROOT, check=True)
subprocess.run(["bash", "-n", "install.sh"], cwd=ROOT, check=True)
for shell in ("bash", "zsh"):
    for line in (command,public):
        subprocess.run([shell, "-n", "-c", line], check=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--public", action="store_true", help="Require anonymous installation and public-facing documentation")
parser.add_argument("--preview", action="store_true", help="Simulate the documented cutover in memory")
args = parser.parse_args()
require(not args.preview or args.public, "--preview requires --public")

# Keep the private beta instructions confined to a replaceable block. Never
# skip troubleshooting sections or the bilingual release description.
private_advice = re.compile(
    r"private-install|private (?:beta|testing|repository|release)|repository is private|"
    r"host password|personal[- ]access[- ]token|\btokens?\b|\bPAT\b|hidden prompts?|"
    r"contents:\s*read-only|bash -s private|curl -\S*u github|"
    r"權杖|私人(?:測試|版|期間|儲存庫)|隱藏提示|公開前無法匿名下載", re.I)

def public_copy(name, text):
    require(not private_advice.search(text), f"Remove private authentication instructions from {name}")

def install_blocks(doc):
    section = re.split(r"^## ", doc, flags=re.M)[1]
    return re.findall(r"```sh\n(.*?)\n```", section, re.S)

if args.public:
    public_copy("RELEASE.md", tree["RELEASE.md"].decode())
    if args.preview:
        wrapper = wrapper.replace("${1:-private}", "${1:-public}")
    require('case "${1:-public}" in' in wrapper, "Select the public wrapper default")

previous = None
for name in ("README.md", "README.zh-TW.md"):
    doc = tree[name].decode()
    blocks = install_blocks(doc)
    require(blocks in ([command, public], [public, command], [public], [command]), f"Check the one-line install and update command in {name}")
    require(previous is None or blocks == previous, "README installation instructions differ")
    previous = blocks
    if args.public:
        if args.preview and command in blocks:
            start, end = "<!-- private-install -->", "<!-- /private-install -->"
            require(doc.count(start) == doc.count(end) == 1, f"Check private install markers in {name}")
            before, _, rest = doc.partition(start)
            private_section, _, after = rest.partition(end)
            block = "```sh\n" + public + "\n```"
            require(block in private_section and command in private_section and "## " not in private_section,
                    f"Keep both installers inside the private section in {name}")
            doc = before + block + after
        require(install_blocks(doc) == [public], f"Use only the anonymous command in {name}")
        public_copy(name, doc)
    require(not re.search(r"\.zip\b|SHA256SUMS|gh repo read-file|gh auth status", doc, re.I), f"Obsolete installer in {name}")
print(f"Verified {len(tree)} tracked files and both READMEs for v{v}.")
