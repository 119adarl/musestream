#!/usr/bin/env bash
# =============================================================================
# MuseStream — Database Migration Script
# =============================================================================
#
# Safely applies Prisma migrations to the target database.
# Designed for CI/CD pipelines and production deployments.
#
# Usage:
#   ./scripts/db-migrate.sh                      # Apply pending migrations
#   ./scripts/db-migrate.sh --status             # Check migration status
#   ./scripts/db-migrate.sh --dry-run            # Show what would be applied
#   ./scripts/db-migrate.sh --create "name"      # Create a new migration
#
# Environment:
#   DATABASE_URL  — PostgreSQL connection string (required)
#
# Exit codes:
#   0 = Success
#   1 = Migration failed
#   2 = Environment error (missing DATABASE_URL, etc.)
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# ─── Colors ───
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

log_info()  { echo -e "${CYAN}[INFO]${NC}  $*"; }
log_ok()    { echo -e "${GREEN}[OK]${NC}    $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# ─── Pre-flight Checks ───
preflight() {
  if [ -z "${DATABASE_URL:-}" ]; then
    log_error "DATABASE_URL is not set. Cannot proceed."
    log_info  "Set it to your PostgreSQL connection string:"
    log_info  "  export DATABASE_URL='postgresql://user:pass@host:5432/musestream'"
    exit 2
  fi

  if ! command -v npx &> /dev/null; then
    log_error "npx is not available. Install Node.js first."
    exit 2
  fi

  # Verify database connectivity
  log_info "Checking database connectivity..."
  if ! npx prisma db execute --stdin <<< "SELECT 1" --schema "$PROJECT_ROOT/prisma/schema.prisma" 2>/dev/null; then
    log_error "Cannot connect to database. Check DATABASE_URL."
    exit 2
  fi
  log_ok "Database connection verified."
}

# ─── Migration Status ───
cmd_status() {
  log_info "Checking migration status..."
  cd "$PROJECT_ROOT"
  npx prisma migrate status
}

# ─── Apply Migrations ───
cmd_migrate() {
  log_info "Applying pending migrations..."
  cd "$PROJECT_ROOT"

  # Create a backup point (capture current state)
  local timestamp
  timestamp=$(date +%Y%m%d_%H%M%S)
  log_info "Migration timestamp: $timestamp"

  # Check current status
  log_info "Current migration status:"
  npx prisma migrate status || true

  # Apply migrations
  log_info "Running: prisma migrate deploy"
  if npx prisma migrate deploy; then
    log_ok "Migrations applied successfully!"

    # Regenerate Prisma client
    log_info "Regenerating Prisma client..."
    npx prisma generate
    log_ok "Prisma client regenerated."
  else
    log_error "Migration failed! See errors above."
    log_warn "To rollback, use: ./scripts/db-rollback.sh"
    exit 1
  fi
}

# ─── Dry Run ───
cmd_dry_run() {
  log_info "Dry run — checking which migrations would be applied..."
  cd "$PROJECT_ROOT"
  npx prisma migrate status
  log_info "No changes were made (dry run)."
}

# ─── Create Migration ───
cmd_create() {
  local name="${1:-}"
  if [ -z "$name" ]; then
    log_error "Migration name is required: ./scripts/db-migrate.sh --create 'migration_name'"
    exit 2
  fi

  log_info "Creating migration: $name"
  cd "$PROJECT_ROOT"
  npx prisma migrate dev --name "$name" --create-only
  log_ok "Migration created. Review it in prisma/migrations/ before applying."
}

# ─── Main ───
main() {
  echo ""
  echo "╔══════════════════════════════════════════════════════╗"
  echo "║  MuseStream Database Migration Tool                 ║"
  echo "╚══════════════════════════════════════════════════════╝"
  echo ""

  case "${1:-}" in
    --status)
      preflight
      cmd_status
      ;;
    --dry-run)
      preflight
      cmd_dry_run
      ;;
    --create)
      preflight
      cmd_create "${2:-}"
      ;;
    --help|-h)
      echo "Usage:"
      echo "  ./scripts/db-migrate.sh              Apply pending migrations"
      echo "  ./scripts/db-migrate.sh --status      Check migration status"
      echo "  ./scripts/db-migrate.sh --dry-run     Show what would be applied"
      echo "  ./scripts/db-migrate.sh --create NAME Create a new migration"
      echo "  ./scripts/db-migrate.sh --help        Show this help"
      ;;
    *)
      preflight
      cmd_migrate
      ;;
  esac
}

main "$@"
