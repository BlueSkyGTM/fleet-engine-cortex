# ARCHITECTURE.md — System Design

## Data Flow

```
Campaign Message (CLI input)
        │
        ▼
   ┌─────────┐
   │  AHAB   │  gemini-2.5-flash + Vertex AI Grounding
   │ Hunter  │  Executes 5+ search queries, filters aggregators,
   └─────────┘  extracts raw company signals
        │
        │  ahab_output.json → GCS bucket
        ▼
   ┌─────────┐
   │  NEMO   │  gemini-2.5-pro + Vertex AI Grounding
   │ Analyst │  Single-lead diagnostic enrichment, friction typing,
   └─────────┘  contact recon, CATALYST_STALE shipwreck logic
        │
        │  nemo_output.json → GCS bucket
        │  shipwrecked.json → GCS bucket
        ▼
   ┌──────────────────────────┐
   │  AUG MEMORY LAYER        │  Phase 3
   │  Cross-lead patterns     │  Neptune reads pattern context
   │  Friction signal summary │  before synthesizing each Bite
   └──────────────────────────┘
        │
        ▼
   ┌─────────┐
   │ NEPTUNE │  gemini-2.5-pro, responseSchema enforced
   │ Engine  │  Schwartz-style Outreach Bite synthesis,
   └─────────┘  contact frame routing, funding signal handling
        │
        │  neptune_output.json → GCS bucket
        ▼
   ┌─────────┐
   │   MCP   │  Phase 2
   │ Server  │  Delivers Neptune output to Clay, HubSpot,
   └─────────┘  Google Sheets, or any downstream tool
```

---

## Phase Map

### Phase 1 — GCS Pipeline (current)
Replace hostile infrastructure with Cloud Storage handoff.
Agents run sequentially via Claude Code. Output is human-readable JSON.

Files produced:
- `ahab_output.json` — raw Catch array from Ahab
- `nemo_output.json` — enriched active leads
- `shipwrecked.json` — leads that failed CATALYST_STALE or enrichment
- `neptune_output.json` — final leads with Outreach_Bite

Success gate: 50 leads in neptune_output.json with Outreach_Bite populated.

### Phase 2 — MCP Delivery Layer
MCP server reads neptune_output.json and exposes tools for downstream consumption.

Tools to expose:
- `get_leads` — returns all finished leads
- `get_lead_by_company` — returns single lead by company name
- `push_to_sheet` — writes Neptune output to a Google Sheet
- `push_to_clay` — formats and pushes to Clay table

Success gate: At least one downstream tool receiving Neptune output without manual file handling.

### Phase 3 — AUG Shared Memory
AUG memory layer gives Neptune cross-lead pattern context within a run.

Memory schema:
```json
{
  "run_id": "string",
  "friction_summary": {
    "API Stutter": 0,
    "Scale Friction": 0,
    "Manual Data Debt": 0,
    "Displacement Signal": 0
  },
  "funding_signals_seen": ["string"],
  "contact_titles_seen": ["string"],
  "pattern_notes": "string"
}
```

Neptune reads pattern_notes before synthesizing each Bite. AUG updates after each
Neptune call. Cross-lead observations become available to subsequent Bites in the same run.

Success gate: Neptune Bites reference patterns across leads in the same run without
being explicitly prompted to do so.

---

## Google Cloud Services Used

| Service | Purpose | Phase |
|---|---|---|
| Vertex AI (Grounding) | Ahab search, Nemo enrichment | 1 |
| Vertex AI (Pro) | Nemo enrichment, Neptune synthesis | 1 |
| Cloud Storage | Agent handoff layer | 1 |
| Secret Manager | Environment variables | 1 |
| Cloud Run (optional) | MCP server hosting | 2 |
| Firestore (optional) | AUG persistent memory across runs | 3 |

---

## Environment Variables

```
GCP_PROJECT=        # Google Cloud project ID
GCS_BUCKET=         # Cloud Storage bucket name
GOOGLE_APPLICATION_CREDENTIALS=  # Path to service account key (if not using ADC)
PORT=               # MCP server port (Phase 2, default 3001)
```

Authentication: Application Default Credentials via `gcloud auth application-default login`.
No API keys. No hardcoded credentials.

---

## Agent Model Selection Rationale

**Ahab → gemini-2.5-flash**
Speed over depth. Ahab's job is volume — fill the Catch array as fast as possible.
Flash handles the search iteration and filtering at lower cost and latency.

**Nemo → gemini-2.5-pro**
Depth over speed. Single-lead enrichment requires reasoning across multiple signals,
contact verification, and friction classification. Pro handles the diagnostic load.

**Neptune → gemini-2.5-pro with responseSchema**
Structured output enforcement. Neptune must return a valid Outreach_Bite string
and a Neptune_Log object. The responseSchema constraint ensures parseable output
without a secondary cleanup pass.
