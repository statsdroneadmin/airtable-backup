# Changelog

All notable changes to this plugin are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

---

## [0.2.0] — Airtable-style grid

### Added

- **Linked records show their names**, e.g. "All Affiliate Programs" instead of
  `rec36V7G0ZlkciypK`, in the grid, the record panel and CSV exports.
- **Values formatted like Airtable:** currency (`$1,000.00`), numbers, percent, dates,
  durations, checkboxes, ratings, select tags.
- **Columns follow your Airtable views:** pick a view to see its visible fields in its
  column order, or "All fields". The first column stays visible while scrolling sideways.
- **Airtable's row order** by default; click a column header to sort.
- **Group by any field**, with record counts and sums per group, plus a totals row,
  matching Airtable's footers.

### Notes

- Airtable's API doesn't expose a view's filters, sorting or grouping, so pick the
  grouping here. Your choice is remembered per table in this browser.
- Row order and view columns fill in on the first sync after updating.

### Operator workflow

- **Update** → health-check shows `0.2.0` → **Run sync** → hard-refresh.

---

## [0.1.2] — Fix duplicated bases overwriting each other

### Fixed

- Bases created by duplicating another base share Airtable table IDs. The backup
  mixed them up: one base showed "0 tables", records from both appeared together,
  and every sync logged false "deleted"/"restored" changes. Tables, records,
  attachments and comments are now kept separate per base.

### Note on updating

- **This update clears the backup once and rebuilds it on the next sync.** The
  existing change history was mostly false entries from this bug. Airtable is
  untouched; the next sync pulls everything again.

### Operator workflow

- **Update** → health-check shows `0.1.2` → **Run sync**.

---

## [0.1.1] — Fix sync failing on start

### Fixed

- Every sync failed immediately with
  `TypeError: AirtableBackupSync._start_run() got an unexpected keyword argument 'source'`.
  An internal helper shared a name with a NousViz core method, replacing it.
  It's renamed, and syncs now start normally.

### Operator workflow

- Plugins → Airtable Backup → **Update** → confirm `/api/plugins/airtable-backup/health-check`
  shows `"version": "0.1.1"` → **Run sync**.

---

## [0.1.0] — Airtable account backup

### Added

- Backs up every Airtable base your Personal Access Token can see (or a chosen
  subset) into NousViz: base and table schema (fields, views), every record,
  attachment files, and optionally record comments.
- **Attachments are downloaded and stored**, because Airtable's attachment
  links expire 2 hours after they are issued. Each file is fetched once.
- **Change log.** Each sync compares every record with the stored copy and
  records what was created, updated (with the previous values), deleted or
  restored. Deleted records are kept, with their last values.
- **Schema history.** A table's fields and views are snapshotted whenever they
  change.
- **Overview page:** backup totals, a base → table → record browser with
  search, a record drawer (all fields, attachment downloads, change history,
  comments), and recent changes.
- **Export:** a table as CSV or JSON, or a whole base (schema + records) as JSON.
- Daily automatic sync (03:00 UTC) plus a **Run sync** button. Stays within
  Airtable's rate limit (5 requests/second per base).

### Token scopes

Create the token at airtable.com/create/tokens with:
`data.records:read`, `schema.bases:read`, and (only for comments)
`data.recordComments:read`. Give it access to the bases (or workspaces) you want
backed up. The plugin never writes to Airtable.

### Operator workflow on first install

- Install → click **Trust this plugin** → hard-refresh the page once.
- Settings → paste the token → **Test connection** → **Run sync**.
- The first sync is a baseline and records no changes; later syncs record
  changes.

### Plugin author release checklist (every release)

1. Bump `version:` in `plugin.yaml` to match this CHANGELOG entry's heading.
2. Commit + push code.
3. `git tag -a vX.Y.Z -m "…"` then `git push origin vX.Y.Z`.
4. Only then Update on NousViz.
