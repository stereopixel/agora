#!/bin/sh
# Runs at container start (nginx image entrypoint hook): writes /config.js for the client and
# points the /peerjs and /api proxies at their containers.
set -eu

HTML=/usr/share/nginx/html
SIGNALING="${SIGNALING:-self}"            # self | cloud
ICE_SERVERS="${ICE_SERVERS:-}"            # JSON array of RTCIceServer
TURN="${TURN:-api}"                       # api = short-lived relay credentials from /api/turn; none
ENTITLEMENT_KEYS="${ENTITLEMENT_KEYS:-[]}" # JSON [{kid, pk}]: server keys peers trust for badges
STORE="${STORE:-false}"                   # true opens sales: store, accounts, sign-in; demo: the shop
                                          # runs in the browser, no API or payments (for showing it)
SKINS_OPEN="${SKINS_OPEN:-true}"          # true: every skin is free to use for everyone (before launch);
                                          # false: paid skins need their item
RELAY_ONLY="${RELAY_ONLY:-false}"         # true: every player connects through the relay
OPERATOR_NAME="${OPERATOR_NAME:-}"        # who runs the site (imprint and privacy pages)
OPERATOR_EMAIL="${OPERATOR_EMAIL:-}"
OPERATOR_ADDRESS="${OPERATOR_ADDRESS:-}"  # postal address; separate lines with ';'
ART_ORIGIN="${ART_ORIGIN:-/art-sets}"     # where browsers load painted art (docs/deploy.md, "Painted art"):
                                          # /art-sets, this nginx passing on ART_UPSTREAM's bucket; or a
                                          # CDN's https:// URL
ART_UPSTREAM="${ART_UPSTREAM:-rustfs:9000}" # the art bucket's S3 server, for /art-sets
PEER_UPSTREAM="${PEER_UPSTREAM:-peer:9000}"
API_UPSTREAM="${API_UPSTREAM:-server:4300}"

case "$SIGNALING" in
  self|cloud) ;;
  *) echo "agora: SIGNALING must be self or cloud, got '$SIGNALING'" >&2; exit 1 ;;
esac
case "$TURN" in
  api|none) ;;
  *) echo "agora: TURN must be api or none, got '$TURN'" >&2; exit 1 ;;
esac
case "$STORE" in
  true|false) STORE_JS="$STORE" ;;
  demo) STORE_JS="'demo'" ;;
  *) echo "agora: STORE must be true, false or demo, got '$STORE'" >&2; exit 1 ;;
esac
case "$SKINS_OPEN" in
  true|false) ;;
  *) echo "agora: SKINS_OPEN must be true or false, got '$SKINS_OPEN'" >&2; exit 1 ;;
esac
case "$RELAY_ONLY" in
  true|false) ;;
  *) echo "agora: RELAY_ONLY must be true or false, got '$RELAY_ONLY'" >&2; exit 1 ;;
esac
case "$ART_ORIGIN" in
  *[\'\"\<\>\ ?#\\]*|*..*|//*) echo "agora: ART_ORIGIN must be a plain path or http(s) URL, got '$ART_ORIGIN'" >&2; exit 1 ;;
  http://*|https://*|/?*) ART_ORIGIN="${ART_ORIGIN%/}" ;;
  *) echo "agora: ART_ORIGIN must be a path (/art-sets) or an http(s) URL, got '$ART_ORIGIN'" >&2; exit 1 ;;
esac
case "$ART_UPSTREAM" in
  ''|*[!A-Za-z0-9.:-]*) echo "agora: ART_UPSTREAM must be host:port, got '$ART_UPSTREAM'" >&2; exit 1 ;;
esac
if [ -z "$OPERATOR_NAME" ] || [ -z "$OPERATOR_EMAIL" ] || [ -z "$OPERATOR_ADDRESS" ]; then
  echo "agora: WARNING set OPERATOR_NAME, OPERATOR_EMAIL and OPERATOR_ADDRESS: the imprint and privacy pages show placeholders" >&2
fi

# A JSON string literal: backslashes, quotes and control characters escaped.
json_str() {
  if [ -z "$1" ]; then printf '""'; return; fi
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/</\\u003c/g' | tr -d '\000-\037' | sed -e 's/^/"/' -e 's/$/"/'
}

cat > "$HTML/config.js" <<JS
window.__AGORA_CONFIG = { signaling: '$SIGNALING', iceServers: ${ICE_SERVERS:-[]}, turn: '$TURN', entitlementKeys: $ENTITLEMENT_KEYS, store: $STORE_JS, skinsOpen: $SKINS_OPEN, relayOnly: $RELAY_ONLY, artOrigin: '$ART_ORIGIN', operator: { name: $(json_str "$OPERATOR_NAME"), email: $(json_str "$OPERATOR_EMAIL"), address: $(json_str "$OPERATOR_ADDRESS") } };
JS

# The pages' CSP (a <meta> from vite.config.ts, fixed at build time) allows pictures from this
# site only: an art origin on another host (a CDN) goes into every page's img-src. Rewritten
# from the build's own list each start, so a changed ART_ORIGIN replaces the old one.
ART_SRC=""
if [ "${ART_ORIGIN#http}" != "$ART_ORIGIN" ]; then
  ART_REST="${ART_ORIGIN#*://}"
  ART_SRC=" ${ART_ORIGIN%%://*}://${ART_REST%%/*}"
fi
CSP_IMG="img-src 'self' data: blob:"
for page in "$HTML"/*.html; do
  grep -q 'http-equiv="content-security-policy"' "$page" || continue  # nginx's own 50x.html
  grep -q "$CSP_IMG" "$page" || { echo "agora: $page has no \"$CSP_IMG\" in its CSP: update 40-agora-config.sh with vite.config.ts" >&2; exit 1; }
  sed -i "s|$CSP_IMG[^;\"]*|$CSP_IMG$ART_SRC|g" "$page"
done

if [ "$STORE" = true ]; then GATE='# sales are open'; else GATE='return 404;'; fi
sed -i "s|ART_UPSTREAM_PLACEHOLDER|$ART_UPSTREAM|; s|PEER_UPSTREAM_PLACEHOLDER|$PEER_UPSTREAM|; s|API_UPSTREAM_PLACEHOLDER|$API_UPSTREAM|g; s|STORE_GATE_PLACEHOLDER|$GATE|" \
  /etc/nginx/conf.d/default.conf
echo "agora: signaling=$SIGNALING turn=$TURN store=$STORE relay_only=$RELAY_ONLY art=$ART_ORIGIN art_upstream=$ART_UPSTREAM peer=$PEER_UPSTREAM api=$API_UPSTREAM"
