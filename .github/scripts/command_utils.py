"""Cross-platform command and test-stub helpers for check scripts and tests."""

import os
import shutil
import stat
import sys
from pathlib import Path


def _is_windows() -> bool:
    return os.name == "nt"


def resolve_command(name: str, *, path: str | None = None) -> str:
    """Resolve *name* via shutil.which so Windows .cmd/.bat wrappers work with subprocess.run."""
    return shutil.which(name, path=path) or name


def resolve_bash() -> str:
    """Resolve bash explicitly, preferring Git Bash over Windows WSL stub launchers."""
    if not _is_windows():
        return shutil.which("bash") or "bash"
    candidates: list[Path] = []
    git_bin = shutil.which("git")
    if git_bin:
        git_root = Path(git_bin).resolve().parents[1]
        # Prefer usr/bin/bash.exe over bin/bash.exe: Git's bin/bash.exe wrapper
        # prepends /usr/bin to PATH, which shadows test stubs like `sleep`.
        candidates.extend([git_root / "usr" / "bin" / "bash.exe", git_root / "bin" / "bash.exe"])
    candidates.extend([
        Path(r"C:\Program Files\Git\usr\bin\bash.exe"),
        Path(r"C:\Program Files\Git\bin\bash.exe"),
        Path(r"C:\Program Files (x86)\Git\usr\bin\bash.exe"),
        Path(r"C:\Program Files (x86)\Git\bin\bash.exe"),
    ])
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    for entry in os.environ.get("PATH", "").split(os.pathsep):
        if not entry:
            continue
        found = shutil.which("bash", path=entry)
        if not found:
            continue
        lower = found.lower().replace("/", "\\")
        if any(s in lower for s in ("\\windows\\system32\\", "\\windows\\syswow64\\", "\\windowsapps\\")):
            continue
        return found
    return shutil.which("bash") or "bash"


def command_argv(name: str, *args: str, path: str | None = None) -> list[str]:
    """Build argv for *name* + *args*, bypassing cmd.exe for write_python_stub wrappers.

    Windows cmd.exe splits unquoted '&' in query strings (e.g. URLs passed to
    `gh api ...?a=1&b=2`) when running a .cmd wrapper. If *name* resolves to a
    .cmd file with a sibling .py file created by write_python_stub, invoke
    sys.executable on the .py file directly so arguments pass verbatim.
    """
    resolved = resolve_command(name, path=path)
    if _is_windows() and resolved.lower().endswith(".cmd"):
        sibling_py = Path(resolved).with_suffix(".py")
        if sibling_py.is_file():
            return [sys.executable, str(sibling_py), *args]
    return [resolved, *args]


def script_command(path: str | Path) -> list[str]:
    """Build an argv prefix to execute a script on any platform.

    On POSIX, returns [str(path)] so the OS handles the shebang directly.
    On Windows, inspects the shebang line and prepends sys.executable for
    Python scripts or bash for shell scripts.
    """
    if not _is_windows():
        return [str(path)]
    script = Path(path)
    try:
        first_line = script.read_text(encoding="utf-8", errors="replace").splitlines()[0]
    except (OSError, IndexError):
        first_line = ""
    if first_line.startswith("#!"):
        shebang = first_line.lower()
        if "python" in shebang:
            return [sys.executable, str(script)]
        if "bash" in shebang or shebang.rstrip().endswith("/sh") or " sh" in shebang:
            return [resolve_bash(), str(script)]
    if script.suffix.lower() == ".py":
        return [sys.executable, str(script)]
    if script.suffix.lower() == ".sh":
        return [resolve_bash(), str(script)]
    return [str(script)]


def write_python_stub(directory: Path, name: str, body: str) -> Path:
    """Write an executable Python stub script in *directory*.

    On POSIX, writes *directory / name* with mode 0o755.
    On Windows, writes *directory / f"{name}.py"* plus a *directory / f"{name}.cmd"*
    wrapper so the stub can be invoked both by direct path and via PATH lookup.
    """
    if not _is_windows():
        stub = directory / name
        stub.write_text(body, encoding="utf-8")
        stub.chmod(0o755)
        return stub
    py_path = directory / f"{name}.py"
    py_path.write_text(body, encoding="utf-8")
    cmd_path = directory / f"{name}.cmd"
    cmd_path.write_text(f'@echo off\r\n"{sys.executable}" "%~dp0{name}.py" %*\r\n', encoding="ascii")
    return cmd_path


def rmtree(path: str | Path) -> None:
    """Remove a directory tree, clearing Windows read-only attributes (e.g. .git/objects)."""
    if not _is_windows():
        shutil.rmtree(path)
        return

    def _handle_onexc(func, p, exc):
        if not isinstance(exc, PermissionError):
            raise exc
        os.chmod(p, stat.S_IWRITE | stat.S_IREAD)
        func(p)

    def _handle_onerror(func, p, exc_info):
        exc = exc_info[1]
        if not isinstance(exc, PermissionError):
            raise exc
        os.chmod(p, stat.S_IWRITE | stat.S_IREAD)
        func(p)

    if sys.version_info >= (3, 12):
        shutil.rmtree(path, onexc=_handle_onexc)
    else:
        shutil.rmtree(path, onerror=_handle_onerror)
