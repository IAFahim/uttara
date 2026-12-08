set -euo pipefail
bundle=migration/uttara-v4.bundle
echo "bcd66d6cce2ac427953a801a3125917c9c595343d892abaabbbe51e7d18e4c93  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/v4^{tree})" == 562940c1538d84f6142afc4a043f1b0a4b8d0090 ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/v4|refs/heads/work/street-evidence-v4|refs/heads/work/utility-streets-v4|refs/heads/work/uttara-flyovers-v4|refs/heads/work/uttara-junctions-v4|refs/heads/work/uttara-motion-audit|refs/heads/work/uttara-shopfronts-v4) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 7 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
