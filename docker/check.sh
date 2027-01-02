#!/bin/sh
# Starts the web server with its real settings on the built site in dist/, and looks at what it answers.
# Run `npm run build` first.
set -eu
cd "$(dirname "$0")/.."
name=bookworld-web-check
# Git Bash on Windows would turn the paths inside the container into Windows paths.
docker() { MSYS_NO_PATHCONV=1 command docker "$@"; }
trap 'docker rm -f $name > /dev/null 2>&1 || true' EXIT
docker create --name $name -p 127.0.0.1:4199:80 nginx:stable-alpine > /dev/null
docker cp docker/nginx.conf $name:/etc/nginx/conf.d/default.conf
docker cp docker/security-headers.conf $name:/etc/nginx/security-headers.conf
docker cp dist/. $name:/usr/share/nginx/html
docker start $name > /dev/null

failed=0
# path, status, and the start of Cache-Control
expect() {
  answer=$(curl -s -o /dev/null --retry 10 --retry-all-errors --retry-delay 1 -w '%{http_code} %header{cache-control} %header{x-content-type-options}' "http://127.0.0.1:4199$1")
  case "$answer" in
    "$2 $3"*nosniff) echo "ok   $1" ;;
    *) echo "FAIL $1: $answer, expected $2 $3 with the security headers"; failed=1 ;;
  esac
}
page=no-cache
expect / 200 $page
expect /index.html 200 $page
expect /store/chi-pheo 200 $page
expect /order/BW-00000000 200 $page
expect /covers/chi-pheo-v1.webp 200 $page
expect /branding/bookworld-logo.svg 200 $page
expect /favicon.svg 200 $page
expect /covers/khong-co.webp 404 $page
expect /robots.txt 404 $page
expect /.env 404 $page
for kind in js css; do
  file=$(ls dist/assets/*.$kind | head -n 1)
  expect "/${file#dist/}" 200 'public, max-age=31536000, immutable'
done
expect /assets/khong-co.js 404 ''
# The recordings and covers come from another container, which is not there now. That is said soon, also for a name with
# an ending, and the rest of the site goes on. A picture of more than 5 MB is not even passed on.
for path in /api/audio/x/manifest /api/media/covers/0123456789abcdef.webp; do
  answer=$(curl -s -o /dev/null --max-time 8 -w '%{http_code} %header{x-content-type-options} %{time_total}' "http://127.0.0.1:4199$path" || true)
  case "$answer" in
    '502 nosniff '[0-5].*) echo "ok   $path without its container" ;;
    *) echo "FAIL $path: $answer, expected 502 with the security headers within 6 seconds"; failed=1 ;;
  esac
done
answer=$(head -c 5300000 /dev/zero | curl -s -o /dev/null --max-time 8 -w '%{http_code}' --data-binary @- "http://127.0.0.1:4199/api/media/covers" || true)
if [ "$answer" = 413 ]; then echo "ok   an upload of 5.3 MB is refused"; else echo "FAIL an upload of 5.3 MB: $answer, expected 413"; failed=1; fi
# The script that the first words wait for travels well packed.
script=$(ls dist/assets/index-*.js | head -n 1)
size=$(curl -s -H 'Accept-Encoding: gzip' "http://127.0.0.1:4199/${script#dist/}" | wc -c)
most=$(gzip -5 -c "$script" | wc -c)
if [ "$size" -le "$most" ]; then echo "ok   $size bytes for the first script"; else echo "FAIL the first script takes $size bytes, expected $most at most"; failed=1; fi
exit $failed
