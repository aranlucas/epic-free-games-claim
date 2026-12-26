import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const guide = readFileSync(new URL("../../.agents/skills/verify/SKILL.md", import.meta.url), "utf8");
const [launch, , cleanup] = [...guide.matchAll(/^```sh\n([\s\S]*?)^```/gm)].map(match => match[1]);

for (const shell of ["/bin/bash", "/bin/zsh"]) {
  for (const fault of ["hidden-cwd", "hidden-command", "changed-directory", "cwd-only", "idle"]) {
    test(`${shell} cleanup with ${fault}`, { skip: !existsSync(shell) }, () => {
      const dir = mkdtempSync(join(tmpdir(), "claimer-test-"));
      try {
        // Exercise the pasted blocks. Never let the guide signal or remove anything.
        const script = `
mktemp() { command mktemp -d "$HOME/run.XXXXXXXX"; }
${launch}
[ -f "$RUN/.claimer-run" ] || exit 2
rm() { echo "remove $*"; }
kill() { echo "signal $*"; return 1; }
case "$FAULT" in
  hidden-cwd)
    (cd "$RUN/home" && exec sleep 30) &
    child=$!
    lsof() { command lsof "$@" | awk -v p="p$child" '/^p[0-9]+$/ { omit=($0==p) } !omit'; } ;;
  hidden-command)
    mkdir "$RUN/cli" || exit 2
    echo 'setTimeout(() => {}, 30000)' > "$RUN/cli/hold.js"
    node "$RUN/cli/hold.js" &
    child=$!
    ps() { command ps "$@" | awk -v p="$child" '$1!=p'; } ;;
  cwd-only)
    lsof() { command lsof -a -u "$(id -u)" -d cwd -Fpfn; } ;;
  changed-directory)
    mkdir "$APP" || exit 2
    npm() { exec sh -c 'cd / && echo $$ > "$HOME/pid" && exec sleep 30'; }
    build &
    wrapper=$!
    for i in {1..100}; do [ -s "$RUN/home/pid" ] && break; sleep 0.02; done
    child=$(cat "$RUN/home/pid") || exit 2 ;;
esac
if [ -n "\${child:-}" ]; then
  trap 'builtin kill "$child" 2>/dev/null; wait "\${wrapper:-$child}" 2>/dev/null' EXIT
  builtin kill -0 "$child" || exit 2
fi
${cleanup}
`;
        const result = spawnSync(shell, ["-f", "-c", script], {
          cwd: dir, encoding: "utf8", timeout: 15000,
          env: { PATH: process.env.PATH, HOME: dir, VERIFY_EVIDENCE: dir, FAULT: fault },
        });
        assert.ifError(result.error);
        if (fault === "idle") {
          assert.equal(result.status, 0, result.stderr + result.stdout);
          assert.match(result.stdout, /remove -rf .*run\./);
        } else {
          assert.equal(result.status, 1, result.stderr + result.stdout);
          assert.doesNotMatch(result.stdout, /remove |signal |stopped/);
        }
      } finally {
        rmSync(dir, { recursive: true });
      }
    });
  }
}
