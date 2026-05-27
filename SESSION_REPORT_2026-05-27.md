# Session Report — 2026-05-27
## Fleet Engine V2 — RAG Architecture

---

## What We Did Today

Replaced the AUG stub (`memory/aug.js`) with a fully wired RAG shared memory
layer. All three agents — Ahab, Nemo, Neptune — are now RAG agents. The system
was also stress-tested conceptually and an honest gap was identified and documented.

---

## Changes Committed

**Commit:** `72b76b7` — `feat: replace AUG stub with RAG shared memory layer`

### New file: `memory/rag.js`
The core RAG layer. Key functions:

| Function | Purpose |
|---|---|
| `embed(text, taskType)` | Single embedding via Vertex AI `text-embedding-004` |
| `embedBatch(texts, taskType)` | Batch embed in one API call — used by Ahab's bulk upsert |
| `upsert(bucket, entry)` | Add one entry to the store (Nemo, Neptune) |
| `bulkUpsert(bucket, entries)` | Add many entries in one GCS read/write (Ahab) |
| `query(bucket, queryText, opts)` | Cosine similarity retrieval, top-K, run-isolated |
| `loadStore / saveStore` | GCS read/write for `rag_store.json` |
| `discoveryText / enrichmentText / biteText` | Consistent text format per entry type |
| `formatDiscoveryContext / formatEnrichmentContext / formatBiteContext` | Context strings injected into agent prompts |

**Entry types in the store:**
- `discovery` — written by Ahab after each run
- `enrichment` — written by Nemo after each ACTIVE lead
- `bite` — written by Neptune after each finished Bite

**Store location:** `gs://{GCS_BUCKET}/rag_store.json` (also mirrored to `output/rag_store.json`)

---

### Updated agents

**`agents/ahab.js`**
- Queries RAG before running → retrieves top-10 prior discoveries → injects as Excluded Companies supplement in the campaign message
- Bulk-upserts full Catch array after the run (one GCS read/write, not N)

**`agents/nemo.js`**
- Queries RAG before each lead → retrieves top-3 similar enrichment profiles → injects as calibration context
- Upserts each ACTIVE enrichment after processing

**`agents/neptune.js`**
- Queries RAG before each Bite → retrieves top-3 similar prior Bites → tells Neptune to vary from them
- Upserts each finished Bite after synthesis

**`run.js`**
- Now generates a UUID `runId` per pipeline run
- Passes `runId` to all three agents
- Entries from the current run are excluded from their own queries (no self-reference)

---

### Docs updated
- `CLAUDE.md` — AUG replaced with RAG throughout. Build order updated.
- `ARCHITECTURE.md` — Data flow diagram redrawn with RAG layer. Phase 3 section rewritten.
- `STATE.md` — Phase table updated. RAG Memory State section added. `rag_store.json` added to GCS file state table.

---

## Critical Issue Identified (Not Yet Fixed)

**The RAG improves variety — it does not yet improve quality.**

The current implementation:
- Ahab: deduplication across runs ✅ useful
- Nemo: friction type consistency across runs ✅ useful
- Neptune: Bite variation (no repeated openings/villains) ✅ useful

**What's missing:** a feedback signal. The store accumulates outputs but has no
way to distinguish a Bite that got a reply from one that was ignored. Without
outcome data, Neptune can't prefer what worked.

**The fix** is a `feedback.js` CLI script:
```
node feedback.js "Company Name" replied
node feedback.js "Company Name" bounced
node feedback.js "Company Name" ignored
```

This would:
1. Find matching `bite` entries in `rag_store.json` by company name
2. Set `metadata.outcome: "replied" | "bounced" | "ignored"` on the match
3. Update `query()` in `rag.js` to weight `replied` entries to the top of Neptune's retrieval

When Phase 2 (MCP) is live, this becomes a `record_outcome` MCP tool — callable
directly from Claude Code without touching the terminal.

**This is not urgent.** The pipeline has no reply data yet. Build `feedback.js`
after the first 50 leads are through and you have real outcomes to mark.

---

## Current State

| Layer | Status |
|---|---|
| `utils/vertex.js` | ✅ Built |
| `utils/gcs.js` | ✅ Built |
| `utils/payload.js` | ✅ Built |
| `agents/ahab.js` | ✅ Built + RAG wired |
| `agents/nemo.js` | ✅ Built + RAG wired |
| `agents/neptune.js` | ✅ Built + RAG wired |
| `run.js` | ✅ Built — runId generated and passed |
| `memory/rag.js` | ✅ Built — activates on first run |
| `utils/mcp.js` | ⏳ Phase 2 — blocked on 50 leads |
| `feedback.js` | ⏳ After first reply data exists |

**Phase 1 gate:** 50 leads in `neptune_output.json` with `Outreach_Bite` populated.
The pipeline is ready to run. Environment setup is all that remains.

---

## Before You Run the Pipeline Tomorrow

**Environment checklist:**
```bash
npm install
cp .env.example .env          # fill in GCP_PROJECT and GCS_BUCKET
gcloud auth application-default login
gsutil mb -p $GCP_PROJECT gs://$GCS_BUCKET
node run.js "your campaign message"
```

The `text-embedding-004` API is covered by the same Vertex AI enablement already
confirmed. No new APIs to enable.

**Important:** Do not delete `rag_store.json` between runs. The store compounds.
Deleting it resets all cross-run memory.

---

## Next Session Priorities

1. **Run the pipeline** — first 50 leads through Ahab → Nemo → Neptune
2. **Review `output/neptune_output.json`** — check Bite quality, friction type accuracy
3. **Build `feedback.js`** — only after you have real replies to mark
4. **Phase 2: `utils/mcp.js`** — only after Phase 1 gate is met

---

*Report generated end of session 2026-05-27*
