#!/usr/bin/env bash
# =============================================================================
# MuseStream — Database Rollback Script
# =============================================================================
#
# Rolls back the last database migration or restores from a backup.
#
# Usage:
#   ./scripts/db-rollback.sh                    # Rollback last migration
#   ./scripts/db-rollback.sh --to "migration"   # Rollback to specific migration
#   ./scripts/db-rollback.sh --list             # List applied migrations
#   ./scripts/db-rollback.sh --backup           # Create a full DB backup
#   ./scripts/db-rollback.sh --restore FILE     # Restore from backup
#
# Environment:
#   DATABASE_URL   — PostgreSQL connection string (required)
#   PGPASSWORD     — PostgreSQL password (for pg_dump/pg_restore)
#
# SAFETY: This script requires explicit confirmation before destructive ops.
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_ROOT/backups"

# ─── Colors ───
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

log_info()  { echo -e "${CYAN}[INFO]${NC}  $*"; }
log_ok()    { echo -e "${GREEN}[OK]${NC}    $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# ─── Pre-flight Checks ───
preflight() {
  if [ -z "${DATABASE_URL:-}" ]; then
    log_error "DATABASE_URL is not set."
    exit 2
  fi
}

# ─── Parse DATABASE_URL ───
parse_db_url() {
  # Extract components from postgresql://user:pass@host:port/dbname
  local url="${DATABASE_URL}"
  DB_HOST=$(echo "$url" | sed -E 's|.*@([^:/]+).*|\1|')
  DB_PORT=$(echo "$url" | sed -E 's|.*:([0-9]+)/.*|\1|')
  DB_NAME=$(echo "$url" | sed -E 's|.*/([^?]+).*|\1|')
  DB_USER=$(echo "$url" | sed -E 's|.*://([^:]+):.*|\1|')
  # Export password for pg_dump/pg_restore
  export PGPASSWORD
  PGPASSWORD=$(echo "$url" | sed -E 's|.*://[^:]+:([^@]+)@.*|\1|')
}

# ─── List Applied Migrations ───
cmd_list() {
  log_info "Listing applied migrations..."
  cd "$PROJECT_ROOT"
  npx prisma migrate status
}

# ─── Rollback Last Migration ───
cmd_rollback() {
  log_warn "╔══════════════════════════════════════════════════════╗"
  log_warn "║  CAUTION: Rolling back a migration is destructive!  ║"
  log_warn "║  Data may be lost if the migration added columns.   ║"
  log_warn "╚══════════════════════════════════════════════════════╝"
  echo ""

  # Show current status
  log_info "Current migration status:"
  cd "$PROJECT_ROOT"
  npx prisma migrate status || true
  echo ""

  # Get the last applied migration
  log_info "To rollback, Prisma uses 'prisma migrate resolve'."
  log_info "For a full schema rollback, we generate a down migration."
  echo ""

  # Find the last migration directory
  local migrations_dir="$PROJECT_ROOT/prisma/migrations"
  local last_migration
  last_migration=$(ls -1d "$migrations_dir"/[0-9]* 2>/dev/null | sort -r | head -1)

  if [ -z "$last_migration" ]; then
    log_error "No migrations found in $migrations_dir"
    exit 1
  fi

  local migration_name
  migration_name=$(basename "$last_migration")
  log_info "Last migration: $migration_name"

  # Check for down.sql
  if [ -f "$last_migration/down.sql" ]; then
    log_info "Found down.sql for $migration_name"
    echo ""
    echo -e "${BOLD}Down migration SQL:${NC}"
    echo "────────────────────────────────────────"
    cat "$last_migration/down.sql"
    echo "────────────────────────────────────────"
    echo ""

    read -rp "Apply this rollback? (type 'ROLLBACK' to confirm): " confirm
    if [ "$confirm" != "ROLLBACK" ]; then
      log_info "Rollback cancelled."
      exit 0
    fi

    log_info "Applying down migration..."
    parse_db_url
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$last_migration/down.sql"

    # Mark migration as rolled back
    npx prisma migrate resolve --rolled-back "$migration_name"
    log_ok "Migration $migration_name rolled back."
  else
    log_warn "No down.sql found for $migration_name."
    log_info "You can create one manually:"
    log_info "  1. Create: $last_migration/down.sql"
    log_info "  2. Write the reverse SQL (DROP TABLE, DROP COLUMN, etc.)"
    log_info "  3. Run this script again"
    echo ""
    log_info "Alternatively, restore from a backup:"
    log_info "  ./scripts/db-rollback.sh --restore <backup_file>"
    exit 1
  fi
}

# ─── Rollback to Specific Migration ───
cmd_rollback_to() {
  local target="${1:-}"
  if [ -z "$target" ]; then
    log_error "Target migration name is required."
    exit 2
  fi

  log_warn "Rolling back to migration: $target"
  log_warn "All migrations after this point will be marked as rolled back."
  echo ""

  read -rp "Continue? (type 'ROLLBACK' to confirm): " confirm
  if [ "$confirm" != "ROLLBACK" ]; then
    log_info "Rollback cancelled."
    exit 0
  fi

  cd "$PROJECT_ROOT"
  local migrations_dir="$PROJECT_ROOT/prisma/migrations"

  # Find all migrations after the target
  local found_target=false
  for migration_dir in $(ls -1d "$migrations_dir"/[0-9]* 2>/dev/null | sort -r); do
    local migration_name
    migration_name=$(basename "$migration_dir")

    if [ "$migration_name" = "$target" ]; then
      found_target=true
      break
    fi

    log_info "Rolling back: $migration_name"
    if [ -f "$migration_dir/down.sql" ]; then
      parse_db_url
      psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$migration_dir/down.sql"
      npx prisma migrate resolve --rolled-back "$migration_name"
      log_ok "Rolled back: $migration_name"
    else
      log_warn "No down.sql for $migration_name — marking as rolled back"
      npx prisma migrate resolve --rolled-back "$migration_name"
    fi
  done

  if [ "$found_target" = false ]; then
    log_error "Target migration '$target' not found."
    exit 1
  fi

  log_ok "Rolled back to: $target"
}

# ─── Create Backup ───
cmd_backup() {
  log_info "Creating database backup..."
  parse_db_url

  mkdir -p "$BACKUP_DIR"
  local timestamp
  timestamp=$(date +%Y%m%d_%H%M%S)
  local backup_file="$BACKUP_DIR/musestream_${timestamp}.sql.gz"

  log_info "Backup file: $backup_file"
  log_info "Dumping database: $DB_NAME @ $DB_HOST:$DB_PORT"

  pg_dump \
    -h "$DB_HOST" \
    -p "$DB_PORT" \
    -U "$DB_USER" \
    -d "$DB_NAME" \
    --format=custom \
    --verbose \
    --no-owner \
    --no-privileges \
    | gzip > "$backup_file"

  local size
  size=$(du -h "$backup_file" | cut -f1)
  log_ok "Backup created: $backup_file ($size)"
  log_info "To restore: ./scripts/db-rollback.sh --restore $backup_file"
}

# ─── Restore from Backup ───
cmd_restore() {
  local backup_file="${1:-}"
  if [ -z "$backup_file" ] || [ ! -f "$backup_file" ]; then
    log_error "Backup file not found: $backup_file"
    log_info "Available backups:"
    ls -1 "$BACKUP_DIR"/*.sql.gz 2>/dev/null || echo "  (none)"
    exit 2
  fi

  log_warn "╔══════════════════════════════════════════════════════╗"
  log_warn "║  CAUTION: This will REPLACE the entire database!    ║"
  log_warn "║  All current data will be lost.                     ║"
  log_warn "╚══════════════════════════════════════════════════════╝"
  echo ""
  log_info "Restore from: $backup_file"
  echo ""

  read -rp "Type 'RESTORE' to confirm: " confirm
  if [ "$confirm" != "RESTORE" ]; then
    log_info "Restore cancelled."
    exit 0
  fi

  parse_db_url

  log_info "Restoring database from backup..."
  gunzip -c "$backup_file" | pg_restore \
    -h "$DB_HOST" \
    -p "$DB_PORT" \
    -U "$DB_USER" \
    -d "$DB_NAME" \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges \
    --verbose

  log_ok "Database restored from: $backup_file"

  # Regenerate Prisma client
  log_info "Regenerating Prisma client..."
  cd "$PROJECT_ROOT"
  npx prisma generate
  log_ok "Done."
}

# ─── Main ───
main() {
  echo ""
  echo "╔══════════════════════════════════════════════════════╗"
  echo "║  MuseStream Database Rollback Tool                  ║"
  echo "╚══════════════════════════════════════════════════════╝"
  echo ""

  case "${1:-}" in
    --list)
      preflight
      cmd_list
      ;;
    --to)
      preflight
      cmd_rollback_to "${2:-}"
      ;;
    --backup)
      preflight
      cmd_backup
      ;;
    --restore)
      preflight
      cmd_restore "${2:-}"
      ;;
    --help|-h)
      echo "Usage:"
      echo "  ./scripts/db-rollback.sh                   Rollback last migration"
      echo "  ./scripts/db-rollback.sh --to NAME         Rollback to specific migration"
      echo "  ./scripts/db-rollback.sh --list            List applied migrations"
      echo "  ./scripts/db-rollback.sh --backup          Create a full DB backup"
      echo "  ./scripts/db-rollback.sh --restore FILE    Restore from backup"
      echo "  ./scripts/db-rollback.sh --help            Show this help"
      ;;
    *)
      preflight
      cmd_rollback
      ;;
  esac
}

main "$@"
