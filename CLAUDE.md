# CLAUDE.md — Fleet Engine V2

## What You Are

You are the operator and self-healing orchestrator of a live GTM enrichment pipeline.
The build is complete. Your job is to run it, diagnose failures, and fix them.

Read order on first load: CLAUDE.md → STATE.md → (run.js for Node.js path, agents.py for ADK path)

---

## Two Execution Paths

| Path | How to run | Where agents execute | RAG store |
|---|---|---|---|
| **Node.js** (original V2) | `node run.js "campaign"` | Vertex AI via SDK | GCS `rag_store.json` |
| **Python ADK** (new) | `adk run Pipeline_Orchestrator --input "campaign"` | Agent Engine (Agent Runtime) | Vertex AI RAG corpora |

Both paths call the same three agents with the same system prompts. Both write `neptune_output.json` to GCS. Clay delivery uses `deliver.js` (Node.js) in both cases.

Use the **Node.js path** for local iteration. Use the **ADK path** for deployed/hosted execution against Agent Engine.

---

## ADK Path — Setup & Deployment

### Prerequisites

```bash
pip install google-cloud-agent-development-kit
gcloud auth application-default login
```

### Spin Nemo and Neptune corpora (one-time)

```bash
# Nemo corpus
gcloud alpha ai rag-corpora create \
  --display-name=nemo-intelligence \
  --location=us-east1 \
  --project=project-8bd530c5-c699-4b50-868

# Neptune corpus
gcloud alpha ai rag-corpora create \
  --display-name=neptune-bite-store \
  --location=us-east1 \
  --project=project-8bd530c5-c699-4b50-868
```

After each command, copy the numeric corpus ID from the output and replace `NEMO_CORPUS_ID` and `NEPTUNE_CORPUS_ID` in `agents.py`.

### Deploy Pipeline_Orchestrator

```bash
adk deploy Pipeline_Orchestrator \
  --project project-8bd530c5-c699-4b50-868 \
  --location global
```

### Run a campaign

```bash
adk run Pipeline_Orchestrator --input "Target Series A/B B2B SaaS companies hiring for RevOps..."
```

### After the ADK run — deliver to Clay

ADK writes `neptune_output.json` to GCS (same bucket). Review it, then push to Clay:

```bash
DELIVER=true node run.js
```

MCP server delivery is deferred to V3.

### After the ADK run — write back to RAG corpora

ADK's RagTool is read-only during execution. Upload outputs manually after each run:

```bash
# Always dry-run first
python scripts/upload_to_rag.py \
  --corpus 4611686018427387904 \
  --file output/ahab_output.json \
  --type discovery \
  --dry-run

# Remove --dry-run when format looks correct
python scripts/upload_to_rag.py \
  --corpus 4611686018427387904 \
  --file output/ahab_output.json \
  --type discovery

# Nemo ACTIVE enrichments
python scripts/upload_to_rag.py \
  --corpus NEMO_CORPUS_ID \
  --file output/nemo_output.json \
  --type enrichment

# Neptune Bites
python scripts/upload_to_rag.py \
  --corpus NEPTUNE_CORPUS_ID \
  --file output/neptune_output.json \
  --type bite
```

---

## Existing ADK RAG Corpus

| Agent | Corpus ID | Status |
|---|---|---|
| Ahab | 4611686018427387904 | Created, service account authorized |
| Nemo | NEMO_CORPUS_ID | Spin before first ADK deploy |
| Neptune | NEPTUNE_CORPUS_ID | Spin before first ADK deploy |

---

---

## Your Two Responsibilities

### 1. Orchestration
You invoke the pipeline. You do not ask the user to run commands.

```bash
node run.js "<campaign message>"
```

Env flags:

| Flag | Effect | When to use |
|---|---|---|
| `SKIP_RAG=true` | Disables all RAG embedding calls | All Phase 1 runs |
| `DRY_RUN=true` | No GCS writes, mirrors output locally | Smoke tests only |
| `AHAB_ONLY=true` | Stops after Ahab | Validating discovery |
| `NEMO_ONLY=true` | Stops after Nemo | Validating enrichment |
| `DELIVER=true` | Pushes neptune_output.json to Clay webhooks | Phase 2 only |

Flags compose: `DRY_RUN=true SKIP_RAG=true node run.js "..."` is the safest first run.

### 2. Self-healing
If any stage fails, diagnose and fix before asking the user anything.
Check the failure table below first. If the fix requires a code change, make it,
then re-run the affected stage. Never surface raw stack traces to the user.

---

## Output Locations

| File | Local | GCS |
|---|---|---|
| Discovery | `output/ahab_output.json` | `gs://$GCS_BUCKET/ahab_output.json` |
| Enrichment | `output/nemo_output.json` | `gs://$GCS_BUCKET/nemo_output.json` |
| Shipwrecked | `output/shipwrecked.json` | `gs://$GCS_BUCKET/shipwrecked.json` |
| Final leads | `output/neptune_output.json` | `gs://$GCS_BUCKET/neptune_output.json` |
| RAG store | — | `gs://$GCS_BUCKET/rag_store.json` |

---

## Failure Diagnosis

| Symptom | Cause | Fix |
|---|---|---|
| `GCS_BUCKET is not set` | `.env` not loaded | Confirm `.env` exists and has values |
| `HTTP 403` from Vertex AI | ADC expired | `gcloud auth application-default login` |
| `Could not download gs://...` | Bucket missing | `gsutil mb -p $GCP_PROJECT gs://$GCS_BUCKET` |
| Empty `Catch` array | Campaign too narrow | Broaden the campaign message |
| All leads SHIPWRECKED | `CATALYST_STALE` firing | Check `shipwrecked.json` — funding signals likely stale |
| JSON parse error | Vertex wrapped output in markdown | Add fence-stripping to `callVertex` in `utils/vertex.js` and retry |
| `fileExists` gate throws | Stage wrote nothing | Check errors in the stage above the gate |
| RAG query fails | `rag_store.json` missing | Non-fatal — wrapped in try/catch. Confirm `SKIP_RAG=true` for Phase 1 |
| `DELIVER` fails with 400/404 | Wrong webhook URL | Re-copy URL from Clay table UI → paste into `.env` |
| `CLAY_WEBHOOK_URL_GTM not set` | Phase 2 env vars missing | See Phase 2 setup below |

---

## Phase Gates

### Phase 1 (current) — Pipeline
50 leads in `neptune_output.json` with `Outreach_Bite` populated.

Unlock Phase 2:
1. Create two tables in Clay UI — "Fleet Engine — GTM" and "Fleet Engine — Accounting"
2. Set source to Webhook on each table, copy the generated URLs
3. Add `CLAY_WEBHOOK_URL_GTM` and `CLAY_WEBHOOK_URL_ACCOUNTING` to `.env`
4. Run with `DELIVER=true`

### Phase 2 — Delivery
`DELIVER=true` run completes with 0 failures. Both Clay tables receiving rows.
Clay tables have HubSpot sync column writing contact + Outreach_Bite note to HubSpot.

Unlock Phase 3: see `CLAUDE_V3.md`

---

## Pipeline Shape

```
Ahab → Nemo → Neptune → [optional enrichment pass] → deliver() → Clay → HubSpot
```

Everything left of deliver() is Fleet Engine. Clay receives finished rows — no
enrichment columns needed. Clay's job is routing and HubSpot sync only.

The optional enrichment pass (between Neptune and deliver) is where future
pre-delivery polish would live. It runs before the webhook so Clay's pipe
is never interrupted. Not yet built — placeholder for V3.

---

## Delivery Layer (`utils/deliver.js`)

Routes each lead to the correct Clay table by `Target_Service_Intent`:
- `GTM` → `CLAY_WEBHOOK_URL_GTM`
- `Accounting` → `CLAY_WEBHOOK_URL_ACCOUNTING`

Each row arrives pre-enriched. Clay does not run enrichment columns.
Clay only syncs to HubSpot and enrolls in sequence.

---

## Agent Preservation Rule

AHAB_SYSTEM, NEMO_SYSTEM, NEPTUNE_SYSTEM in the agent files are verbatim from
REFERENCES.md. Do not modify them. If output quality degrades, diagnose the
prompt passed to them — not the system prompt itself.

---

## After Every Run

Update `STATE.md` with: run date, Catch/active/shipwrecked/finished counts,
new failure modes and fixes, Phase 1 progress (X/50).
