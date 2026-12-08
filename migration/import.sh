set -euo pipefail
bundle=migration/uttara-v9.bundle
echo "ca60d84178eb5a2d2c6c9ed53ffd9fe133fc19b14062e504c59d132dde91f6bf  $bundle" | sha256sum -c
git bundle verify "$bundle"
diff -u migration/refs.txt <(git bundle list-heads "$bundle" | sort -k2)
git fetch --no-tags "$bundle" '+refs/heads/*:refs/uttara-import/*'
[[ "$(git rev-parse refs/uttara-import/integration/city-frontages^{tree})" == 7e011ab74cd0c0d05372b8e99994acf535b58c81 ]]
upstream=$(git ls-remote --refs origin)
spec=()
while read -r sha ref; do
    case "$ref" in refs/heads/integration/city-frontages|refs/heads/work/uttara-shallow-bd|refs/heads/work/city-facade-alternate) ;; *) exit 1;; esac
    current=$(awk -v r="$ref" '$2==r {print $1}' <<< "$upstream")
    [[ -z "$current" || "$current" == "$sha" ]]
    spec+=("$sha:$ref")
done < migration/refs.txt
[[ "${#spec[@]}" == 3 ]]
git push --atomic origin "${spec[@]}"
git ls-remote --refs origin
