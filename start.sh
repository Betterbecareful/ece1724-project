#!/usr/bin/env bash
# One-command local start for LaunchBridge.
#
# Installs dependencies when needed, runs a project-local PostgreSQL cluster in
# .data/postgres, applies migrations, loads the sample data and starts the
# Next.js dev server. Ctrl-C stops the dev server and the database.
#
#   ./start.sh              http://localhost:3000, or the next free port
#   PORT=3100 ./start.sh    a fixed port
#   ./start.sh --reset      delete the local database and seed it again
#   ./start.sh --public     also share it at a temporary https://…trycloudflare.com
#                           link (production build; needs: brew install cloudflared)
#
# The first run writes .env.local. To use your own PostgreSQL instead, write
# .env.local yourself (see .env.example) and the script uses it as is.
set -euo pipefail

cd "$(dirname "$0")"
ROOT=$PWD
DATA_DIR=$ROOT/.data/postgres
PG_LOG=$ROOT/.data/postgres.log
ENV_FILE=$ROOT/.env.local
MANAGED_MARK="# managed-by: start.sh"
export LC_ALL=en_US.UTF-8 # PostgreSQL exits at startup on macOS without it.

say() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }
port_free() { ! lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
next_free_port() { local p=$1; until port_free "$p"; do p=$((p + 1)); done; echo "$p"; }

reset=
public=
for arg in "$@"; do
  case $arg in
    --reset) reset=1 ;;
    --public) public=1 ;;
    -h | --help) sed -n '2,/^set -euo/s/^# \{0,1\}//p' "$0"; exit 0 ;;
    *) die "Unknown option $arg (try --help)." ;;
  esac
done

# --- Tools -------------------------------------------------------------------
command -v node >/dev/null || die "Install Node.js 22.13 or newer."
node -e 'const [a, b] = process.versions.node.split(".").map(Number);
  process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)' ||
  die "Node.js 22.13 or newer is required (found $(node -v))."
if ! command -v pg_ctl >/dev/null && command -v brew >/dev/null; then
  for dir in "$(brew --prefix)"/opt/postgresql@*/bin; do
    [[ -x $dir/pg_ctl ]] && PATH=$dir:$PATH
  done
fi
for tool in pg_ctl initdb createdb psql pg_isready openssl lsof; do
  command -v "$tool" >/dev/null ||
    die "$tool not found. Install PostgreSQL with: brew install postgresql@18"
done
[[ -z $public ]] || command -v cloudflared >/dev/null ||
  die "--public needs cloudflared. Install it with: brew install cloudflared"

if [[ ! -d node_modules || package-lock.json -nt node_modules/.package-lock.json ]]; then
  say "Installing dependencies"
  npm ci
fi

# --- Configuration -----------------------------------------------------------
if [[ ! -f $ENV_FILE ]]; then
  say "Writing .env.local"
  cat >"$ENV_FILE" <<EOF
$MANAGED_MARK (database in .data/postgres; delete both to start over)
DATABASE_URL=postgresql://lb@127.0.0.1:$(next_free_port 54330)/launchbridge
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
DEMO_PASSWORD=demo-$(openssl rand -hex 6)
EOF
fi
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a
[[ -n ${DATABASE_URL:-} ]] || die "Set DATABASE_URL in .env.local."
managed=
head -n 1 "$ENV_FILE" | grep -qF "$MANAGED_MARK" && managed=1

# --- Database ----------------------------------------------------------------
started_pg=
next_pid=
tunnel_pid=
cleanup() {
  if [[ -n $next_pid ]]; then
    kill -TERM "$next_pid" 2>/dev/null || true
    wait "$next_pid" 2>/dev/null || true
  fi
  if [[ -n $tunnel_pid ]]; then
    kill -TERM "$tunnel_pid" 2>/dev/null || true
    wait "$tunnel_pid" 2>/dev/null || true
  fi
  if [[ -n $started_pg ]]; then
    say "Stopping PostgreSQL"
    pg_ctl -D "$DATA_DIR" -m fast -w stop >/dev/null || true
  fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

if [[ -n $managed ]]; then
  read -r pg_port pg_user pg_db < <(node -e 'const u = new URL(process.env.DATABASE_URL);
    console.log(u.port || 5432, decodeURIComponent(u.username), u.pathname.slice(1))')
  if [[ -n $reset ]]; then
    pg_ctl -D "$DATA_DIR" status >/dev/null 2>&1 && pg_ctl -D "$DATA_DIR" -m fast -w stop >/dev/null
    say "Deleting the local database"
    rm -rf "$DATA_DIR"
  fi
  if [[ ! -f $DATA_DIR/PG_VERSION ]]; then
    say "Creating a PostgreSQL cluster in .data/postgres"
    mkdir -p "$(dirname "$DATA_DIR")"
    initdb -D "$DATA_DIR" -U "$pg_user" --auth=trust -E UTF8 >/dev/null
  fi
  if pg_ctl -D "$DATA_DIR" status >/dev/null 2>&1; then
    say "PostgreSQL is already running on port $pg_port"
  else
    port_free "$pg_port" ||
      die "Port $pg_port is in use by another program. Change the port in DATABASE_URL in .env.local."
    say "Starting PostgreSQL on port $pg_port"
    # Unix sockets are off because a long checkout path exceeds the socket path limit.
    pg_ctl -D "$DATA_DIR" -l "$PG_LOG" -w start \
      -o "-p $pg_port -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" >/dev/null ||
      die "PostgreSQL did not start. See .data/postgres.log."
    started_pg=1
  fi
  pg=(-h 127.0.0.1 -p "$pg_port" -U "$pg_user")
  [[ $(psql "${pg[@]}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$pg_db'") == 1 ]] ||
    createdb "${pg[@]}" "$pg_db"
else
  [[ -z $reset ]] || die "--reset only works with the database this script manages."
  pg_isready -d "$DATABASE_URL" >/dev/null ||
    die "Cannot reach the database in .env.local ($DATABASE_URL)."
fi

say "Applying migrations"
npm run --silent db:migrate
say "Loading sample data"
npm run --silent db:seed

# --- App -----------------------------------------------------------------------
if [[ -n ${PORT:-} ]]; then
  port_free "$PORT" || die "Port $PORT is in use."
  port=$PORT
else
  port=$(next_free_port 3000)
fi
site=http://localhost:$port
mode=dev
if [[ -n $public ]]; then
  # A quick tunnel needs no Cloudflare account; its address changes on every run.
  mkdir -p "$ROOT/.data"
  tunnel_log=$ROOT/.data/tunnel.log
  local_site=$site
  site=
  open_tunnel() {
    cloudflared tunnel --no-autoupdate --url "$local_site" >"$tunnel_log" 2>&1 &
    tunnel_pid=$!
    for _ in $(seq 60); do
      site=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$tunnel_log" | grep -v '//api\.' | head -n 1 || true)
      [[ -n $site ]] && return 0
      kill -0 "$tunnel_pid" 2>/dev/null || break
      sleep 0.5
    done
    kill -TERM "$tunnel_pid" 2>/dev/null || true
    wait "$tunnel_pid" 2>/dev/null || true
    tunnel_pid=
    return 1
  }
  for attempt in 1 2 3 4 5; do
    say "Opening a Cloudflare quick tunnel"
    open_tunnel && break
    # Cloudflare limits how often one address may open quick tunnels.
    grep -q 'status 429' "$tunnel_log" || break
    [[ $attempt == 5 ]] && break
    say "Cloudflare is rate-limiting new tunnels; retrying in $((attempt * 15))s"
    sleep $((attempt * 15))
  done
  [[ -n $site ]] ||
    die "The tunnel did not open: $(grep -v '^$' "$tunnel_log" | tail -n 1). Try again in a few minutes."
  # Strangers can reach this, so serve a production build rather than the dev server.
  say "Building for production"
  node_modules/.bin/next build >"$ROOT/.data/build.log" 2>&1 ||
    die "The production build failed. See .data/build.log."
  mode=start
fi
# Sign-in only accepts requests from this address.
export BETTER_AUTH_URL=$site

cat <<EOF

  LaunchBridge   $site
  Builder        builder-1@example.test
  Contributor    creator-1@example.test
  Password       ${DEMO_PASSWORD:-(DEMO_PASSWORD in .env.local)}

  Press Ctrl-C to stop.

EOF
node_modules/.bin/next "$mode" --port "$port" &
next_pid=$!
wait "$next_pid"
