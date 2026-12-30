# Isolate optional coins from history storage

The `CoinsStorage` backend uses native IndexedDB. The app loads it **only for backup reads**; coin initialization and persistence still use the existing localStorage adapter. Loading/exporting does not call `migrate()` or `write()`, move balances or delete legacy data. The migration unit in `odd/tasks/03a-indexeddb-coins.md` remains incomplete because its independent correction-check evidence is unavailable; this backup-only unit does not close or retry it.

## Storage contract

`src/coins-storage.js` exposes `CoinsStorage.create({indexedDB, locks})` in the browser and the same CommonJS API. The factory uses native browser objects by default; explicit objects support isolated tests.

- `read()` asynchronously returns the exact singleton record, or `undefined` when absent. It does not validate or credit an economy; recovery callers can preserve unvalidated stored data.
- `write({v:1,raw,legacyRaw})` requires a strict-durability transaction, commits the entire record and rereads it in a fresh transaction before resolving. A browser that does not honor strict durability fails closed. `raw` is the complete serialized economy envelope; `legacyRaw` is exact migration-source text or `null`. The owning economy adapter must validate the envelope and hold the existing mutation lock around ordinary read/modify/write operations.
- `migrate({storage,validate})` uses `storage` only to read and remove the legacy `f15-coins-v1` key. `validate` is the owning adapter's synchronous full-envelope predicate, never a balance-only check; only literal `true` is accepted. Promises and other truthy results are rejected. Migration itself acquires the existing mutation lock and exclusive client-presence lock. Call it **before** acquiring the calling client's shared lifetime presence lease; nested mutation-lock acquisition is not supported.

The database is `mi-dojo-coins`, object store `economy`, singleton key `current`, schema version 1. No dependency, backend or localStorage write fallback is added. Metadata retains the exact legacy source even after cleanup.

## Migration and failure behavior

1. Read and validate the complete legacy envelope and any existing IndexedDB record. With neither present, do nothing: activation remains the economy adapter's responsibility.
2. Exclude other participating clients before copying or cleanup. Preserve divergent or invalid stores without merging. An exact previously migrated source cannot replay over an advanced current ledger. Different non-null recorded provenance is always a conflict, even when parsed envelopes agree; it must never be replaced.
3. Write with strict durability on every cleanup path, including a resumed migration whose record already matches; await commit, independently reread and compare the record, then recheck the unchanged legacy source before removing that one key. A failed commit, verification, conflict or cleanup is an error, not successful migration; retain the available copies and offer explicit recovery in the later integration.

`OPEN_FAILED`/`OPEN_BLOCKED`, `READ_FAILED`, `WRITE_FAILED` and `VERIFY_FAILED` identify IndexedDB access/commit/verification failures. Migration also reports `LOCKS_UNAVAILABLE`, `LEGACY_READ_FAILED`, `INVALID_STATE`, `MIGRATION_CONFLICT`, `MIGRATION_BUSY` or `CLEANUP_FAILED`. It never retries, evicts another key or reconstructs rewards from history.

All participating clients must use the existing presence protocol. Older cached clients that do not participate must be closed/reloaded before migration. No cross-store atomic transaction exists; exact-source checks protect cooperative clients, not an old writer that ignores the locks. IndexedDB still has origin/disk limits and can be evicted; backups remain necessary.

## Async backups and offline export

`exportData()` returns a Promise of JSON text. It captures the current history list before awaiting IndexedDB, so a later session completion cannot mix its new record with the earlier legacy economy snapshot. Download, clipboard (including its manual fallback) and memory recovery wait for that text. Original-history recovery remains a separate, byte-preserving synchronous copy.

The existing `{app:'fuerza15',v:1,recs}` history format and structured `coins` import semantics remain unchanged. Recovery-only fields are never automatically imported, merged or credited:

- `coinsRecoveryRaw`: exact readable legacy text when structured economy export is unavailable, including absent optional economy/persistence modules.
- `coinsRecoveryIDB`: the entire raw, unvalidated IndexedDB singleton, including exact `raw` and `legacyRaw` strings. It remains separate from legacy coins even on conflict.
- `coinsUnjournaled`: exact volatile intentions, including record identity and measured seconds; manual recovery only.
- `coinsBackupIncomplete:true`: at least one required coin source could not be read, including a missing raw-reader module. Readable history and other sources are retained, but the UI warns not to replace a complete backup with this copy.

The raw reader is independent of optional model/adapter validation. Its data transaction is readonly; opening an absent database can create the empty schema, but not an economy record. A readable raw snapshot is not a validated balance or an automatic-restoration guarantee. These reads do not create a cross-store atomic snapshot or prove old-client migration compatibility.

The scope-qualified shell cache v5 includes `src/coins-storage.js` along with the existing economy/persistence modules. Cached startup and export work offline without activating migration. This does not isolate the current legacy economy from history quota.

## Checks

Use the already documented project commands:

```bash
node --test tests/*.test.cjs
python tests/coins_browser.py
# Backup-only work: exclude all migration/write cases.
python tests/coins_browser.py --backup-only
```

The browser suite requires the existing Playwright/Chrome environment. Its native-storage cases use isolated browser contexts and fictional balances/history, covering exact-envelope migration, pending seconds, idempotency, divergent/invalid data, request-success-then-abort, post-commit reread failure/mismatch, changed source, denied cleanup, participating-client exclusion, mutation-lock serialization, blocked/denied opening and quota failure. Existing UI/offline/restore checks remain in the same runner.

The backup-only route checks actual download, denied-clipboard/manual fallback, memory/original recovery, missing optional modules, missing/denied raw reading, unchanged legacy sources and zero IndexedDB writes after fictional fixture setup. It also checks the cached raw-reader dependency and an offline download. Node regressions cover incomplete reads, exact intentions and unchanged history import without crediting raw/manual fields.

History quota isolation, migration activation and IndexedDB restore in the actual app remain **unverified/not implemented**. Do not advertise this backup-only unit as completed coin persistence.
