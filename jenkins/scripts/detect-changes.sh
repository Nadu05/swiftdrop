#!/usr/bin/env bash
# Decide which services must be built/deployed for this build.
#
# Usage: detect-changes.sh <output-file>
# Env  : FORCE_FULL=true            -> all services
#        BASE_COMMIT=<sha>          -> diff base (Jenkins passes GIT_PREVIOUS_SUCCESSFUL_COMMIT)
# Output file: one service name per line (empty file = nothing to deploy).
#
# Rules (the repo has no shared Maven/npm library, each service is an independent build):
#   * path under a service directory            -> that service
#   * pipeline / deployment definition changed   -> ALL services
#   * docs, issues, local-dev, IDE files, *.md   -> ignored
#   * any other unrecognised path                -> ALL services (fail safe)
#   * base commit missing/unreachable            -> ALL services (fail safe)
. "$(dirname "$0")/lib.sh"
require jq git

OUT="${1:?output file required}"
mkdir -p "$(dirname "$OUT")"

ALL="$(all_services)"
write_all() { echo "$ALL" > "$OUT"; log "Selected: ALL services ($1)"; exit 0; }

[ "${FORCE_FULL:-false}" = "true" ] && write_all "manual full deployment"

BASE="${BASE_COMMIT:-}"
if [ -z "$BASE" ] || ! git cat-file -e "${BASE}^{commit}" 2>/dev/null; then
  BASE="$(git rev-parse HEAD~1 2>/dev/null || true)"
fi
[ -z "$BASE" ] && write_all "no usable base commit"

CHANGED="$(git diff --name-only "$BASE" HEAD)"
log "Diff base: $BASE -> $(git rev-parse --short HEAD)"
echo "$CHANGED" | sed 's/^/  changed: /'

SELECTED=""
for f in $CHANGED; do
  case "$f" in
    Jenkinsfile|jenkins/*|infrastructure/aws/*) write_all "pipeline/deployment definition changed: $f" ;;
    docs/*|.scratch/*|agents/*|infrastructure/dev/*|infrastructure/local/*|local-dev/*|.github/*|.idea/*|.vscode/*|*.md|*.docx|.gitignore|AGENTS.md|scripts/*|data/*) continue ;;
  esac
  matched=0
  while read -r name path; do
    case "$f" in "$path"/*) SELECTED="$SELECTED"$'\n'"$name"; matched=1; break ;; esac
  done < <(jq -r '.services[] | "\(.name) \(.path)"' "$SERVICES_JSON")
  [ "$matched" -eq 0 ] && write_all "unmapped path changed: $f"
done

# keep deployOrder, de-duplicate
echo "$ALL" | grep -Fxf <(echo "$SELECTED" | sed '/^$/d') > "$OUT" || true
log "Selected services: $(tr '\n' ' ' < "$OUT")"
