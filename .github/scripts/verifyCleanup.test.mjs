import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const guide = readFileSync(new URL("../../.agents/skills/verify/SKILL.md", import.meta.url), "utf8");
const [launch, , cleanup] = [...guide.matchAll(/^```sh\n([\s\S]*?)^```/gm)].map(match => match[1]);

for (const shell of ["/bin/bash", "/bin/zsh"]) {
  for (const fault of ["hidden-cwd", "hidden-command", "changed-directory", "cwd-only", "observer", "daemon", "symlink", "replacement", "real-npm-ci", "idle"]) {
    test(`${shell} cleanup with ${fault}`, { skip: !existsSync(shell) }, () => {
      const dir = mkdtempSync(join(tmpdir(), "claimer-test-"));
      try {
        // Exercise the pasted blocks. Never let the guide signal or remove anything.
        const script = `
mkdir "$VERIFY_EVIDENCE" || exit 2
mktemp() { command mktemp -d "$HOME/run.XXXXXXXX"; }
${launch}
[ -f "$RUN/.claimer-run" ] || exit 2
rm() { echo "remove $*"; }
kill() { echo "signal $*"; [ "$3" = "$child" ] || exit 74; exit 73; }

case "$FAULT" in
  symlink|replacement)
    mv "$EVIDENCE" "$HOME/original" && mkdir "$HOME/decoy" || exit 2
    if [ "$FAULT" = symlink ]; then ln -s "$HOME/decoy" "$EVIDENCE"; else mkdir "$EVIDENCE"; fi ;;
  daemon)
    entry="$RUN/cli/node_modules/playwright-core/lib/entry"
    mkdir -p "$entry" || exit 2
    echo 'require("fs").writeFileSync("ready", "yes"); setTimeout(() => {}, 30000)' > "$entry/cliDaemon.js"
    (cd "$RUN" && exec "$(command -v node)" "$entry/cliDaemon.js" claimer) &
    child=$! ;;
  observer)
    touch "$RUN/log"
    (cd "$RUN/home" && exec tail -f "$RUN/log") &
    child=$! ;;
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
  real-npm-ci)
    # A real npm ci stalled on a local server that never answers, then cleanup while it is alive.
    command -v npm > /dev/null || exit 77
    mkdir "$APP" || exit 2
    node -e 'require("net").createServer(() => {}).listen(0, "127.0.0.1", function () { console.log(this.address().port); })' > "$HOME/stall-port" &
    stall=$!
    for i in {1..100}; do [ -s "$HOME/stall-port" ] && break; sleep 0.02; done
    port=$(cat "$HOME/stall-port") || exit 2
    echo '{"name":"x","version":"1.0.0","dependencies":{"slow":"1.0.0"}}' > "$APP/package.json"
    echo '{"name":"x","version":"1.0.0","lockfileVersion":3,"requires":true,"packages":{"":{"name":"x","version":"1.0.0","dependencies":{"slow":"1.0.0"}},"node_modules/slow":{"version":"1.0.0","resolved":"http://127.0.0.1:'$port'/slow/-/slow-1.0.0.tgz"}}}' > "$APP/package-lock.json"
    build > /dev/null 2>&1 &
    wrapper=$!
    for i in {1..200}; do child=$(pgrep -nf "^npm ci") && break; sleep 0.05; done
    [ -n "\${child:-}" ] || exit 2 ;;
  changed-directory)
    mkdir "$APP" || exit 2
    npm() { exec sh -c 'cd / && echo $$ > "$HOME/pid" && exec sleep 30'; }
    build &
    wrapper=$!
    for i in {1..100}; do [ -s "$RUN/home/pid" ] && break; sleep 0.02; done
    child=$(cat "$RUN/home/pid") || exit 2 ;;
esac
if [ -n "\${child:-}" ]; then
  trap 'builtin kill -KILL "$child" "\${stall:-}" 2>/dev/null; wait "\${wrapper:-$child}" 2>/dev/null' EXIT
  builtin kill -0 "$child" || exit 2
  if [ "$FAULT" = daemon ]; then
    for i in {1..100}; do [ -f "$RUN/ready" ] && break; sleep 0.02; done
    [ -f "$RUN/ready" ] || exit 2
  fi
fi
${cleanup}
`;
        const result = spawnSync(shell, ["-f", "-c", script], {
          cwd: dir, encoding: "utf8", timeout: 15000,
          env: { PATH: process.env.PATH, HOME: dir, VERIFY_EVIDENCE: join(dir, "proof"), FAULT: fault },
        });
        assert.ifError(result.error);
        if (result.status === 77) return;
        if (fault === "daemon") {
          assert.equal(result.status, 73, result.stderr + result.stdout);
          assert.match(result.stdout, /signal -s TERM [0-9]+/);
        } else if (fault === "idle") {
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
