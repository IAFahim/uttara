set -euo pipefail
bundle=migration/uttara-v6.bundle
echo "823184177c5b292eff5b0294049eeb32483bda6541e25cdd39858894f2276435  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/v6^{tree})" == 56db9b3365e70ee050eaa1f5a35a99310a3b512d ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/v6|refs/heads/work/iubat-named-study) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 2 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
