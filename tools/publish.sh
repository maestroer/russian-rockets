#!/usr/bin/env bash
# Сборка и публикация dist/index.html в ветку gh-pages
set -e
npx vite build
b=$(git hash-object -w --no-filters dist/index.html); e=$(git hash-object -w --stdin </dev/null)
t=$(printf '100644 blob %s\t.nojekyll\n100644 blob %s\tindex.html\n' "$e" "$b" | git mktree)
c=$(git commit-tree "$t" -p gh-pages -m "${1:-Публикация сайта}")
git update-ref refs/heads/gh-pages "$c"
git push origin main gh-pages
