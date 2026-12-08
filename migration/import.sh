set -euo pipefail
bundle=migration/uttara-v3.bundle
echo "8f3bab832a30c26904e4a7cbd937e1ec21923b4c97ba3ed22193659d66a498c3  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/v3^{tree})" == ae27e9e5fc93546ea11cb86a84e1945c8625f136 ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/v3|refs/heads/work/height-credibility-v3|refs/heads/work/uttara-architecture-v3|refs/heads/work/uttara-visual-qa-v3) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 4 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
