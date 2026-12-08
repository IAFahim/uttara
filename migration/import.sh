set -euo pipefail
bundle=migration/uttara-v7.bundle
echo "2c66357616432431ca994deb8a4a085f231aa4bfa74f9c288dcae00c885d7eb8  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/v7^{tree})" == f5ce78e54550c468fbdf81217e3fa72f1f100643 ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/v7|refs/heads/work/landmark-glb-export|refs/heads/work/smuct-identity-v5|refs/heads/work/uttara-university-identity) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 4 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
