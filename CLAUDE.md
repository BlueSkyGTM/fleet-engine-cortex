# CLAUDE.md — Fleet Engine V2
## Primary Instruction File

You are rebuilding the AI GTM Enrichment Pipeline as a clean, cloud-native architecture.
Read every file in this directory before writing a single line of code.
Read order: CLAUDE.md → CONTEXT.md → ARCHITECTURE.md → REFERENCES.md → STATE.md

---

## Mission

The original Fleet Engine stress-tested to 1,500 enrichment cycles across three specialized
agents (Ahab, Nemo, Neptune). The agents worked. The infrastructure didn't.

Self-hosted Postgres + n8n + Docker created three layers of hostile execution environment
pretending to be one coherent shared space. Every failure was environmental, not architectural.

This repo eliminates that environment entirely. The agents are preserved exactly. The
infrastructure underneath them is replaced with Google Cloud-native tooling.

---

## What You Are Building

A Claude Code-native orchestration pipeline using:
- **Google Cloud Storage** as the shared handoff layer between agents
- **Vertex AI** (already proven) for all model calls and embeddings
- **MCP server** as the delivery layer — pushes Neptune output to downstream tools
- **RAG shared memory** as the intelligence layer across all three agents

No Express server. No Postgres. No Docker. No n8n. No open-source middleware.
No vector database service — the RAG store is a GCS file backed by Vertex AI embeddings.

---

## Repo Structure You Will Create

```
fleet-v2/
├── CLAUDE.md          ← this file
├── CONTEXT.md         ← why this exists, what failed, what changed
├── ARCHITECTURE.md    ← system design, data flow, phase map
├── REFERENCES.md      ← agent prompts, payload contracts, utility functions
├── STATE.md           ← current pipeline state, phase progress, known issues
├── .env.example       ← required environment variables (no values)
├── package.json
├── run.js             ← single entry point, orchestrates all three agents
├── agents/
│   ├── ahab.js        ← discovery agent
│   ├── nemo.js        ← enrichment agent
│   └── neptune.js     ← synthesis agent
├── utils/
│   ├── vertex.js      ← Vertex AI call wrapper
│   ├── gcs.js         ← GCS read/write helpers
│   ├── payload.js     ← all payload utility functions (from server.js)
│   └── mcp.js         ← MCP server (Phase 2)
├── memory/
│   └── rag.js         ← RAG shared memory layer (live — activates on first run)
└── output/            ← local mirror of GCS output for review
```

---

## Agent Preservation Rule

The three agent system prompts (AHAB_SYSTEM, NEMO_SYSTEM, NEPTUNE_SYSTEM) and all payload
utility functions must be preserved exactly as written in REFERENCES.md.
Do not paraphrase, summarize, or restructure them.
Do not add to them without explicit instruction.

---

## Build Order

1. `utils/vertex.js` — Vertex AI wrapper first, everything depends on it
2. `utils/gcs.js` — GCS helpers, agents need to read/write
3. `utils/payload.js` — payload utilities extracted from server.js
4. `agents/ahab.js` — discovery, writes ahab_output.json to GCS
5. `agents/nemo.js` — enrichment, reads ahab_output, writes nemo_output.json
6. `agents/neptune.js` — synthesis, reads nemo_output, writes neptune_output.json
7. `run.js` — orchestrator, runs ahab → nemo → neptune in sequence
8. `utils/mcp.js` — MCP delivery server (Phase 2, after pipeline confirmed)
9. `memory/rag.js` — RAG shared memory (BUILT — wired into all three agents, activates on first run)

Do not start Phase 2 until Phase 1 produces 50 clean leads.
Phase 3 (RAG) is already built and requires no gate — it starts accumulating on run 1.

---

## Success Criteria

**Phase 1:** 50 leads in neptune_output.json with Outreach_Bite populated.
**Phase 2:** MCP server running, Neptune output piped to at least one downstream tool.
**Phase 3:** RAG store accumulating across runs. Neptune Bites vary structurally across leads.
            Store compounds — do not delete rag_store.json between runs.

---

## Environment Variables Required

See .env.example. Never hardcode credentials. Never commit .env.
