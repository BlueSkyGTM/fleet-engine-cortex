# STATE.md — Pipeline State & Run Log

This file tracks current pipeline state, phase progress, active issues, and run history.
Update after every session. Claude Code reads this at the start of every session.

---

## Current Phase

**Phase 1 — GCS Pipeline**
Status: READY TO RUN — repo scaffolded, environment setup required
Target: 50 clean leads in neptune_output.json

### Next Steps (in order)
1. `npm install` — install @google-cloud/storage, @google-cloud/vertexai, dotenv, uuid
2. `cp .env.example .env` — fill in GCP_PROJECT and GCS_BUCKET
3. `gcloud auth application-default login` — authenticate with Google Cloud (if not already done)
4. `gsutil mb -p $GCP_PROJECT gs://$GCS_BUCKET` — create the GCS handoff bucket
5. `node run.js "campaign message"` — first pipeline run (see Campaign Config Reference below)

---

## Phase Progress

| Phase | Name | Status | Gate |
|---|---|---|---|
| 1 | GCS Pipeline | Not Started | 50 leads in neptune_output.json |
| 2 | MCP Delivery | Blocked on Phase 1 | MCP pushing to 1 downstream tool |
| 3 | RAG Memory | Built — activates on first run | Neptune Bites vary structurally across leads |

---

## Environment Status

| Item | Status | Notes |
|---|---|---|
| GCP Project | Unknown | Confirm project ID in .env |
| GCS Bucket | Not Created | Create before first run |
| Vertex AI API | Enabled (V1 confirmed) | Covers both generateContent and text-embedding-004 |
| ADC Auth | Unknown | Run: gcloud auth application-default login |
| Node dependencies | Not Installed | Run: npm install |
| GitHub Remote | Connected | https://github.com/BlueSkyGTM/fleet-engine-cortex |

---

## GCS Bucket File State

| File | Status | Lead Count | Notes |
|---|---|---|---|
| ahab_output.json | Not Generated | — | — |
| nemo_output.json | Not Generated | — | — |
| shipwrecked.json | Not Generated | — | — |
| neptune_output.json | Not Generated | — | — |
| rag_store.json | Not Generated | 0 entries | Created on first run. Do not delete between runs — this is the compounding corpus. |

---

## Run Log

### Template (copy for each run)
```
Date: YYYY-MM-DD
Campaign: [campaign message used]
Ahab Catch: [N leads]
Nemo Active: [N leads]
Nemo Shipwrecked: [N leads] — reason codes: [list]
Neptune Finished: [N leads]
Issues: [any failures or unexpected behavior]
Notes: [anything worth documenting]
```

---

## Known Issues

None yet. Update this section after first run.

---

## V1 Failure Log Reference

The following failure modes were documented in V1 and are solved by the V2 architecture.
Do not attempt to reproduce these solutions — they are eliminated by design.

| Failure Mode | V1 Root Cause | V2 Solution |
|---|---|---|
| Docker env var conflicts | Self-hosted container runtime | No Docker |
| n8n payload interpretation errors | Open-source middleware | No n8n |
| Postgres connection pool exhaustion | Self-hosted DB under concurrent load | No Postgres |
| Single-file orchestration bottleneck | All state through one HTTP server | Separate agent files |
| No clean handoff layer | DB polling as communication | GCS file handoff |
| Environmental variable drift | Docker + VM config surface | Cloud Secret Manager |

---

## MCP Server State (Phase 2)

Not started. When Phase 1 gate is met, update this section with:
- MCP server port
- Tools exposed
- Downstream tools connected
- Authentication method

---

## RAG Memory State (Phase 3)

Built and wired. Activates automatically on first pipeline run.
Store file: `gs://{GCS_BUCKET}/rag_store.json` (also mirrored to `output/rag_store.json`)

| Stat | Value |
|---|---|
| Store entries | 0 (not yet run) |
| Embedding model | text-embedding-004 (768 dimensions) |
| Entry types | discovery, enrichment, bite |
| Retrieval | cosine similarity, top-K |
| Run isolation | entries excluded from their own run's queries |

Update entry count after each run. The store compounds — do not delete it between runs.

---

## Campaign Config Reference

When running Ahab, the campaign message should include:
- Target company profile (stage, size, sector)
- Tech stack signals to scan for
- Growth/health signals to scan for
- Excluded companies (if any)
- Source channels to prioritize (job boards, LinkedIn, etc.)

Example:
```
Target Series A/B B2B SaaS companies hiring for RevOps, GTM, or Marketing Operations roles.
Tech stack signals: HubSpot, Salesforce, Clay, n8n, Zapier, Apollo, Outreach.
Health signals: recent funding, headcount growth, new GTM leadership.
Source: Greenhouse public JSON, LinkedIn job postings, Lever.
Exclude: [any companies already in pipeline]
```
