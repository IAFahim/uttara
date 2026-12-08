#!/usr/bin/env bash
set -euo pipefail
bundle=$(mktemp)
trap 'rm -f "$bundle"' EXIT
cat migration/part-[0-9][0-9] > "$bundle"
echo "daabfdf3db35911ca3985264c945e14b86f0de243b7053034ae6f13828291eab  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
seed=$1
upstream=$(git ls-remote --refs origin)
remote_main=$(awk '$2=="refs/heads/main"{print $1}' <<< "$upstream")
[[ "$remote_main" == "$seed" ]]
head=$(git rev-parse refs/uttara-import/main)
[[ "$head" == eaae786a3d202038075018a90b52835df8c1b8cb ]]
tree=$(git rev-parse "$head^{tree}")
[[ "$tree" == 0fd74b8f9a58735f54441e5161484da1cbc0cd2d ]]
spec=()
while read -r sha ref; do
    [[ "$ref" == refs/heads/main ]] && continue
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    if [[ -n "$current" && "$current" != "$sha" ]]; then
        printf 'Branch already exists with a different commit: %s\n' "$ref" >&2
        exit 1
    fi
    spec+=("$sha:$ref")
done < migration/refs.txt
merge=$(printf 'Import the Uttara V2 map and feature history\n\nPrepared with ChatGPT Dot\n' | git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$tree" -p "$seed" -p "$head")
git push --atomic origin "$merge:refs/heads/main" "${spec[@]}"
git ls-remote --refs origin
