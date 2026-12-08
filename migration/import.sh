set -euo pipefail
bundle=migration/uttara-v8.bundle
echo "50523d1ee38df9c293c2e5a10a181785e02b115cc443322e47c9586d8521a99a  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/city-architecture^{tree})" == 40118847666f07aace3bd230dcf68a0b3d35c98b ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/city-architecture|refs/heads/work/city-building-coverage|refs/heads/work/tropical-alauddin-study|refs/heads/work/uttara-residential-bd) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 2 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
