#!/usr/bin/env bash
# Сборка и публикация dist/index.html, dist/photos и dist/video в ветку gh-pages
set -e
npx vite build
b=$(git hash-object -w --no-filters dist/index.html); e=$(git hash-object -w --stdin </dev/null)
tree() { for f in "$1"/*; do printf '100644 blob %s\t%s\n' "$(git hash-object -w --no-filters "$f")" "${f##*/}"; done | git mktree; }
p=$(tree dist/photos); v=$(tree dist/video)
t=$(printf '100644 blob %s\t.nojekyll\n100644 blob %s\tindex.html\n040000 tree %s\tphotos\n040000 tree %s\tvideo\n' "$e" "$b" "$p" "$v" | git mktree)
c=$(git commit-tree "$t" -p gh-pages -m "${1:-Публикация сайта}")
git update-ref refs/heads/gh-pages "$c"
git push origin main gh-pages
