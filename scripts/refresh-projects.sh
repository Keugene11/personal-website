#!/usr/bin/env bash
# Portfolio refresh (Wed + Sun 10am): a Sonnet Claude Code run on the subscription (not the API) that updates
# the project cards from what changed in ~/Projects. Prompt: scripts/refresh-projects.md.
# Scheduled by Windows Task Scheduler (task "PortfolioRefresh"). Run by hand: bash scripts/refresh-projects.sh
set -e
cd "$(dirname "$0")/.."
MODE="${MODE:-review}"
mkdir -p scripts/logs
LOG="scripts/logs/$(date +%F).log"
"$HOME/.local/bin/claude.exe" -p "MODE=$MODE. $(cat scripts/refresh-projects.md)" \
  --model sonnet --dangerously-skip-permissions >"$LOG" 2>&1
tail -6 "$LOG"
