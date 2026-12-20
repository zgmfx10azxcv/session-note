"""Check tracked files and both native installation paths."""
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
    "install.ps1", "scripts/windows/mcp.json", "scripts/windows/run.ps1",
    "scripts/windows/runtime-sha256.json", "tests/windows.ps1",
    ".agents/plugins/marketplace.json", "install.sh", "scripts/install.sh", "scripts/install.mjs", "scripts/disable.mjs", "scripts/github.sh", "scripts/check.mjs",
    "scripts/transaction.mjs", "scripts/managed.mjs", "scripts/runtime.mjs", "scripts/runtime-sha256.json",
    "LICENSE", "PRIVACY.md", "SECURITY.md", "README.md", "README.zh-TW.md", "RELEASE.md",
    "docs/images/version.svg", "PUBLISHING.md", "SPEC.md", "CONTRIBUTING.md", "THIRD_PARTY.md", "CHANGELOG.md", "package.json",
}
runtime.update("plugins/thread-notes/" + path for path in (
    "plugin.json", "mcp.json", "run.sh", "server.cjs", "panel.html", "assets/icon.svg",
    "THIRD-PARTY.txt", "skills/thread-notes/SKILL.md"))
require(runtime <= tree.keys(), "Missing runtime or documentation file.")
require(all(n in runtime for n in tree if n.startswith("plugins/")), "Review new plugin files before distribution.")
require({"scripts/verify.py", "src/build.mjs", "tests/plugin.test.mjs", "tests/installer.test.mjs", "tests/panel.py", "tests/requirements.txt", ".github/dependabot.yml"} <= tree.keys(), "Source tree incomplete.")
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

public = '(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")'
script = tree["install.sh"].decode()
require(f"  release=v{v}\n" in script, "Wrong release tag")
pinned = {name: sha for sha, name in re.findall(r"^([0-9a-f]{64})  (.+)$",script,re.M)}
inputs = {"plugins/thread-notes/run.sh","package.json","scripts/install.sh","scripts/runtime-sha256.json"}
inputs.update(n for n in tree if n.startswith("scripts/") and n.endswith(".mjs"))
require(pinned == {name:hashlib.sha256(tree[name]).hexdigest() for name in inputs}, "Run npm run build to refresh the installer hashes")
wrapper = tree["scripts/github.sh"].decode()
ps = tree["install.ps1"].decode("ascii")
require(f"    $release = 'v{v}'\n" in ps, "Wrong Windows tag")
win_command = '& ([scriptblock]::Create((Invoke-RestMethod -UseBasicParsing https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.ps1 -ErrorAction Stop)))'
def digest(name):
    return hashlib.sha256(tree[name]).hexdigest()

manifest = json.loads(tree["scripts/runtime-sha256.json"])
sources = {name: name for name in manifest if name != "plugins/thread-notes/run.sh"}
sources.update({"plugins/thread-notes/"+f: "scripts/windows/"+f for f in ("mcp.json","run.ps1")})
require(json.loads(tree["scripts/windows/runtime-sha256.json"]) ==
        {n:digest(s) for n,s in sources.items()}, "Windows runtime checksum mismatch")
sources.update({n:n for n in inputs if n.endswith(".mjs") or n == "package.json"})
sources["scripts/runtime-sha256.json"] = "scripts/windows/runtime-sha256.json"
matches = re.findall(r"^        '([^']+)' = @\('([^']+)', '([0-9a-f]{64})'\)$", ps, re.M)
require(len(matches) == len(sources) and
        {n:(s,h) for n,s,h in matches} == {n:(s,digest(s)) for n,s in sources.items()},
        "Rebuild the Windows installer and review file mapping")
require([line for line in wrapper.splitlines() if line and not line.startswith("#")] == [public],
        "GitHub Raw command mismatch")
for name in ("scripts/github.sh", "install.sh", "scripts/install.sh"):
    subprocess.run(["bash", "-n", name], cwd=ROOT, check=True)
for shell in ("bash", "zsh"):
    subprocess.run([shell, "-n", "-c", public], check=True)

# Apply the release checks to every checkout, including local builds.
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--public", action="store_true", help="Explicitly request the default release checks")
parser.parse_args()
obsolete = re.compile(
    r"private-install|private (?:testing|repository|release)|repository is private|"
    r"host password|personal[- ]access[- ]token|\btokens?\b|\bPAT\b|hidden prompts?|"
    r"contents:\s*read-only|bash -s private|curl -\S*u github|"
    r"權杖|私人(?:測試|版|期間|儲存庫)|隱藏提示|公開前無法匿名下載|"
    r"\bbeta\b|測試版|测试版|\bdemo\b", re.I)
for name in ("README.md", "README.zh-TW.md", "RELEASE.md", "CHANGELOG.md",
             "docs/images/version.svg", "install.sh", "scripts/install.sh", "scripts/github.sh"):
    require(not obsolete.search(tree[name].decode()), f"Remove obsolete distribution instructions from {name}")
for name, requirements, install in (
    ("README.md", "Requirements", "Install or update"),
    ("README.zh-TW.md", "系統需求", "安裝或更新"),
):
    doc = tree[name].decode()
    for image in ("docs/images/session-note.png","docs/images/windows.png","docs/images/sidebar.png"):
        require(image in doc and tree.get(image,b"").startswith(b"\x89PNG\r\n\x1a\n"), f"Missing screenshot {image} in {name}")
    for code in ("SN-01","SN-02","SN-03","SN-04"):
        require(code in doc, f"Missing recovery step {code} in {name}")
    sections = re.split(r"^## ", doc, flags=re.M)[1:]
    headings = [section.partition("\n")[0] for section in sections]
    require(headings[:2] == [requirements, install], f"Expected requirements then installation in {name}")
    blocks = re.findall(r"```sh\n(.*?)\n```", sections[1], re.S)
    windows = re.findall(r"```powershell\n(.*?)\n```", sections[1], re.S)
    require(windows == [win_command] and doc.count(win_command) == 1, f"Check the Windows command in {name}")
    require(blocks == [public] and doc.count(public) == 1, f"Check the shared install and update command in {name}")
    require(not re.search(r"\.zip\b|SHA256SUMS|gh repo read-file|gh auth status", doc, re.I), f"Obsolete installer in {name}")
print(f"Verified {len(tree)} tracked files and both READMEs for v{v}.")
