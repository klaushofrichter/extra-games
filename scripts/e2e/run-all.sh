#!/usr/bin/env bash
# Every browser check, as CI runs them. Each starts its own Table Host from .games-service (run scripts/games-service.sh
# first). Usage: scripts/e2e/run-all.sh [out-dir]; E2E_GAMES="chess skat" runs only those games' checks (CI on a pull
# request into main: the games it changes, E-067). A check run on its own takes PORT for its Table Host (Skat SKAT_PORT,
# Backgammon's seats check SEATS_PORT and the next), to run beside other checks on the same machine.
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=${1:-e2e-out}
mkdir -p "$OUT"
[ -d .games-service ] || { echo "run scripts/games-service.sh first" >&2; exit 1; }
GAMES=" ${E2E_GAMES:-all} "
status=0
for check in liars_dice chess backgammon backgammon_seats mexican_train last_card skat; do
  game=${check%_seats}
  game=${game//_/-}
  [[ "$GAMES" == " all " || "$GAMES" == *" $game "* ]] || continue
  check=scripts/e2e/$check.py
  echo "== $check"
  python3 "$check" "$OUT" || status=1
done
exit $status
