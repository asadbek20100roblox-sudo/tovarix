# Shared by backup and restore. Only the final digest leaves the pipeline.
tvx_checks() {
  cat "$repo/scripts/tvx-integrity.sql" "$repo/tests/restore-finance.sql" "$repo/tests/restore-security.sql"
  printf "\nselect 'tvx_integrity_complete';\n"
}
tvx_digest() {
  # Reject incomplete or empty results, including a disconnected psql session.
  awk '$0=="tvx_integrity_complete"{ok=1;exit} {print} END{if(!ok||NR<4)exit 1}' |
    sha256sum | cut -d' ' -f1
}
