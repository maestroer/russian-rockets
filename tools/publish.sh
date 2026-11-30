#!/usr/bin/env bash
# Сборка и публикация всего dist (файлы из корня, photos, video) в ветку gh-pages
set -e
npx vite build
e=$(git hash-object -w --stdin </dev/null)
files() { for f in "$1"/*; do if [ -f "$f" ]; then printf '100644 blob %s\t%s\n' "$(git hash-object -w --no-filters "$f")" "${f##*/}"; fi; done; }
r=$(files dist); p=$(files dist/photos | git mktree); v=$(files dist/video | git mktree)
t=$(printf '%s\n100644 blob %s\t.nojekyll\n040000 tree %s\tphotos\n040000 tree %s\tvideo\n' "$r" "$e" "$p" "$v" | git mktree)
c=$(git commit-tree "$t" -p gh-pages -m "${1:-Публикация сайта}")
git update-ref refs/heads/gh-pages "$c"
git push origin main gh-pages
