"""Build offline release assets from a clean, committed Session Note tree."""
import hashlib
import json
import re
import subprocess
from pathlib import Path, PurePosixPath
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist"

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)

def require(condition, reason):
    if not condition:
        raise SystemExit(reason)

require((ROOT / ".git").exists(), "Run from a Git checkout.")
require(not git("status", "--porcelain", "--untracked-files=all"), "Commit or set aside changes before packaging.")
tree = {}
for row in git("ls-tree", "-rz", "HEAD").split(b"\0"):
    if not row:
        continue
    meta, path = row.split(b"\t", 1)
    mode, kind, oid = meta.split()
    name = path.decode("utf-8")
    file = PurePosixPath(name)
    require(kind == b"blob" and mode in (b"100644", b"100755"), f"Unsupported file {name}")
    require(not file.is_absolute() and ".." not in file.parts and "\\" not in name, f"Unsafe name {name}")
    require(not any(s in file.parts for s in (".git", "Archive", "__pycache__", ".venv", ".codex", "node_modules", "dist")), f"Private directory in {name}")
    require(not re.search(r"(^|/)(\.env($|\.)|\.npmrc$|\.DS_Store$)|\.(sqlite.*|key|pem|p12|db|log|zip)$", name, re.I), f"Private file {name}")
    tree[name] = (int(mode, 8), git("cat-file", "blob", oid.decode()))

def version(name):
    return json.loads(tree[name][1])["version"]

v = version("plugins/thread-notes/plugin.json")
require(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", v) and v == version("package.json") == version("package-lock.json"), "Version mismatch")
prefix = f"session-note-{v}"
runtime = {
    ".agents/plugins/marketplace.json", "scripts/install.sh", "scripts/check.mjs",
    "LICENSE", "PRIVACY.md", "SECURITY.md", "README.md", "README.zh-TW.md", "RELEASE.md",
    "SPEC.md", "CONTRIBUTING.md", "THIRD_PARTY.md", "CHANGELOG.md", "package.json",
    "docs/images/session-note.png", "docs/images/session-note-zh-TW.png", "docs/images/languages.png",
    "docs/images/install.png", "docs/images/preview.png",
}
runtime.update("plugins/thread-notes/" + path for path in (
    "plugin.json", "mcp.json", "server.cjs", "panel.html", "assets/icon.svg",
    "THIRD-PARTY.txt", "skills/thread-notes/SKILL.md"))
require(runtime <= tree.keys(), "Missing runtime or documentation file.")
require(all(n in runtime for n in tree if n.startswith("plugins/")), "Review new plugin files before distribution.")
require({"src/build.mjs", "tests/plugin.test.mjs", "tests/panel.py", "tests/requirements.txt", ".github/dependabot.yml", ".github/workflows/verify.yml"} <= tree.keys(), "Source tree incomplete.")
for name in ("README.md", "README.zh-TW.md", "RELEASE.md", "SPEC.md", "src/engine.mjs"):
    require(v.encode() in tree[name][1], f"Update {name} for {v}")
OUT.mkdir(exist_ok=True)
digests = []
for flavor, names in (("macos", runtime), ("source", set(tree))):
    folder = f"{prefix}-{flavor}"
    archive = OUT / (folder + ".zip")
    with ZipFile(archive, "w") as z:
        for name in sorted(names):
            mode, data = tree[name]
            info = ZipInfo(f"{folder}/{name}")
            info.create_system = 3
            info.external_attr = mode << 16
            z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(archive) as z:
        require(z.testzip() is None, "ZIP checksum error")
        require(len(z.namelist()) == len(names), "Unexpected archive member count")
        for name in names:
            require(z.read(folder + "/" + name) == tree[name][1], f"Mismatch in {name}")
            if name.endswith(".md"):
                for target in re.findall(r'\]\(([^)]+)\)|src="([^"]+)"', tree[name][1].decode()):
                    url = target[0] or target[1]
                    if not url.startswith(("https://", "#")):
                        require(url in names, f"Missing local link in {name} to {url}")
    digests.append(f"{hashlib.sha256(archive.read_bytes()).hexdigest()}  {archive.name}\n")
    print(archive.name, len(names), "files")
(OUT / "SHA256SUMS").write_text("".join(digests), encoding="ascii")
