# Fleet Engine: Cortex — Cockpit

Everything you need to run this pipeline. Read this file before touching anything else.

---

## What This Does

Three AI agents run in sequence. Each writes a file to Google Cloud Storage. The next agent reads it.

```
node run.js "campaign message"
        │
        ▼
Ahab  — finds companies → writes ahab_output.json → GCS
Nemo  — enriches each company → writes nemo_output.json + shipwrecked.json → GCS
Neptune — writes an outreach message per lead → writes neptune_output.json → GCS
        │
        ▼
DELIVER=true node run.js  ← pushes neptune_output.json to Google Sheets
```

---

## Environment (already configured)

| Thing | Value |
|---|---|
| GCP Project | `project-8bd530c5-c699-4b50-868` |
| GCS Bucket | `fleet-engine-cortex-project-8bd530c5-c699-4b50-868` |
| ADC Account | `raymondf.gtm@gmail.com` |
| Models | `gemini-2.5-flash` (Ahab), `gemini-2.5-pro` (Nemo + Neptune) |
| Node version | 24+ |

`.env` is at the repo root. Do not commit it.

---

## Auth

ADC is set up. If you ever get `Could not load the default credentials`:

```bash
gcloud auth application-default login
```

A browser tab opens. Sign in as `raymondf.gtm@gmail.com`. Done.

If you get `HTTP 403` from Vertex AI, same fix.

---

## Run the Pipeline

### Step 1 — Run the agents

```bash
SKIP_RAG=true node run.js "YOUR CAMPAIGN MESSAGE HERE"
```

**What a good campaign message looks like:**
```
Target Series A/B B2B SaaS companies hiring for RevOps or GTM Operations.
Tech stack: HubSpot, Salesforce, Clay, n8n, Zapier, Apollo.
Health signals: recent funding (last 18 months), headcount growth.
Source: Greenhouse, Lever, Ashby.
```

SKIP_RAG=true on the first few runs — the RAG corpus is empty until you have 5+ runs.
Remove it once you've done several runs and want compounding memory.

### Step 2 — Check output

```bash
cat output/neptune_output.json
```

Each lead has: Company, URL, Contact name/title/email, Friction type, Funding signal, Outreach Bite.

### Step 3 — Deliver to Google Sheets

First time only: set `GOOGLE_SHEET_ID` in `.env`:
1. Create a sheet at sheets.google.com
2. Copy the ID from the URL: `https://docs.google.com/spreadsheets/d/THIS_PART/edit`
3. Share the sheet with `raymondf.gtm@gmail.com` as Editor
4. Add to `.env`: `GOOGLE_SHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms`

Then deliver:

```bash
DELIVER=true node run.js
```

Leads append to the sheet. Headers are written automatically on the first run.

---

## Run Flags

| Flag | Effect | When |
|---|---|---|
| `SKIP_RAG=true` | Skip RAG memory calls | Always use for early runs |
| `DELIVER=true` | Push neptune_output.json to Google Sheets | After confirming output looks good |
| `DRY_RUN=true` | No GCS writes, local only | Testing changes |
| `AHAB_ONLY=true` | Stop after Ahab | Debug discovery |
| `NEMO_ONLY=true` | Stop after Nemo | Debug enrichment |

Flags compose: `DRY_RUN=true SKIP_RAG=true node run.js "campaign"`

---

## Error → Fix

| Error | Fix |
|---|---|
| `Could not load the default credentials` | Run `gcloud auth application-default login` |
| `HTTP 403` from Vertex AI | Run `gcloud auth application-default login` |
| `HTTP 404` from Vertex AI (model not found) | Model name is wrong — check `utils/vertex.js` MODELS object |
| `HTTP 400` — controlled generation not supported with Search | `responseMimeType` was added alongside `grounding:true` — the code already handles this, means you changed vertex.js |
| `GCS_BUCKET not set` | `.env` is missing or not loaded — confirm `.env` exists at repo root |
| `GOOGLE_SHEET_ID not set` | Add `GOOGLE_SHEET_ID=...` to `.env`, share sheet with `raymondf.gtm@gmail.com` |
| `Empty Catch array` | Campaign message is too narrow — broaden the target or add more source channels |
| All leads SHIPWRECKED | Funding signals too old — try targeting companies with more recent funding rounds |
| `Could not parse model response as JSON` | Grounded call returned prose — this is auto-handled, but if it persists check Ahab's AHAB_SYSTEM prompt ends with the JSON format instruction |
| `SyntaxError` on startup | Curly quotes in a string literal — find with `grep -n "'\\|'" run.js` and replace with straight quotes |

---

## File Map

```
run.js              — entry point. All pipeline flags are here.
agents/
  ahab.js           — discovery agent (reads campaign, calls Vertex with grounding)
  nemo.js           — enrichment agent (one Pro call per lead)
  neptune.js        — synthesis agent (writes Outreach Bite, responseSchema enforced)
utils/
  vertex.js         — all Vertex AI calls route through here. MODELS object = model names.
  gcs.js            — GCS read/write helpers
  deliver.js        — Google Sheets delivery (DELIVER=true)
  sheets.js         — Google Sheets API wrapper
  payload.js        — string utilities (citation stripping, etc.)
memory/
  rag.js            — RAG corpus (GCS-backed). Non-fatal. Use SKIP_RAG=true early on.
output/             — local mirror of GCS files (gitignored)
STATE.md            — run log. Update after every run.
```

---

## Update STATE.md After Every Run

Copy this and fill it in:

```
Date: YYYY-MM-DD
Campaign: [what you targeted]
Ahab Catch: [N]
Nemo Active: [N]
Nemo Shipwrecked: [N] — reason: [CATALYST_STALE or other]
Neptune Finished: [N]
Issues: [anything that broke]
Notes: [anything worth remembering]
```

Phase 1 gate: 50 leads in neptune_output.json total. At 4/50.

---

## Do Not Touch

- `agents/ahab.js` lines 20–44 (AHAB_SYSTEM prompt)
- `agents/nemo.js` lines with NEMO_SYSTEM
- `agents/neptune.js` lines with NEPTUNE_SYSTEM

These are the agent prompts. They survived 1,500 cycles of V1 unchanged. Do not modify.

If output quality drops, check the campaign message — not the system prompts.
