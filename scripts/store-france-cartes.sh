#!/usr/bin/env bash
# Arbre autonome de neuf sources et leur état. Aucun checkout ni push sur la branche de code.
set -euo pipefail
previous=$1
PYTHONPATH=scripts python -c 'from check_france_cartes import Path, verify_bundle; verify_bundle(Path("france-cache"))'
tree=$(
  for name in dvf insee ircom filosofi decile loyer owners evolution chomage status; do
    blob=$(git hash-object -w "france-cache/$name.json")
    printf '100644 blob %s\t%s.json\n' "$blob" "$name"
  done | git mktree
)
parents=()
if [[ -n "$previous" ]]; then
  [[ "$tree" != "$(git rev-parse "$previous^{tree}")" ]] || exit 0
  parents=(-p "$previous")
fi
commit=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$tree" "${parents[@]}" -m 'Actualiser les agrégats des cartes')
git push origin "$commit:refs/heads/france-cartes-data"
