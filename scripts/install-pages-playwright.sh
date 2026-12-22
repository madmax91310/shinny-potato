#!/usr/bin/env bash
set -euo pipefail
# Keep Playwright's own dependency list for the exact lockfile version.
# A browser download cache alone does not cover system packages.
if npx --no-install playwright install-deps --dry-run "$@"; then
  npx --no-install playwright install "$@"
else
  # An unrelated Microsoft feed returned 403 during apt update (156963652062).
  # Scope the dependency install to Ubuntu's signed archive on hosted runners.
  # Do not change any key, signature policy or the runner's installed sources.
  if [[ ${RUNNER_ENVIRONMENT:-} == github-hosted && -f /etc/apt/sources.list.d/ubuntu.sources ]]; then
    parts=$(sudo mktemp -d /etc/apt/playwright.XXXXXXXX)
    config=/etc/apt/apt.conf.d/99playwright-$$
    cleanup() {
      sudo rm -f -- "$config" "$parts/ubuntu.sources"
      sudo rmdir -- "$parts"
    }
    trap cleanup EXIT
    sudo ln -s /etc/apt/sources.list.d/ubuntu.sources "$parts/ubuntu.sources"
    sudo chmod 755 "$parts"
    printf 'Dir::Etc::sourceparts "%s";\n' "$parts" | sudo tee "$config" >/dev/null
    npx --no-install playwright install-deps "$@"
    cleanup
    trap - EXIT
    npx --no-install playwright install "$@"
  else
    npx --no-install playwright install --with-deps "$@"
  fi
fi
