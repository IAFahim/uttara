set -euo pipefail
bundle=migration/uttara-v5.bundle
echo "37c385eeb24cbb3c20aea8031e893b45d8bfcfc458982c841afa5ffc3f5f7a49  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/v5^{tree})" == b1505715e907295cdd4f0b1590d4e21443e1dc10 ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/v5|refs/heads/work/zamzam-identity-study) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 2 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
