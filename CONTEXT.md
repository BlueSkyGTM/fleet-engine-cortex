# CONTEXT.md — Why This Exists

## The Original Build

The Fleet Engine V1 was a single-file Node.js orchestrator (`server.js`) managing three
specialized AI agents — Ahab (discovery), Nemo (enrichment), and Neptune (synthesis) —
over a self-hosted stack of Postgres, n8n, and Docker on a GCP VM.

The pipeline was stress-tested to 1,500 enrichment cycles. It produced 500+ actionable
leads and resolved 18 documented failure modes across scraping, routing, parsing, and
output QA. The architecture log is the forensic record of that process.

**The agents worked. The infrastructure didn't.**

---

## What Failed and Why

Every failure in V1 was environmental, not architectural. The root cause was using three
layers of open-source middleware — Postgres, n8n, Docker — as a "shared space" when no
genuine shared space existed between them. Each layer had its own interpretation of
requests, its own configuration surface, and its own failure modes.

Documented failure patterns from the V1 changelog:

- Docker environmental variable conflicts between restarts
- n8n workflow interpreter disagreements on payload shape
- Postgres connection pool exhaustion under concurrent agent load
- Single-file orchestration forcing all agent state through one HTTP server
- No clean handoff layer — agents communicated through database reads, not structured handoffs

The pipeline could not repeat its 1,500-cycle benchmark sustainably. Every production
run introduced a new environmental variable, a new Docker conflict, or a new n8n
interpretation error. The execution environment was the failure domain.

---

## The Diagnosis

The V1 architecture invented a shared space through Postgres queries and n8n workflows
instead of using a real one. The agents were designed for sequential handoff but were
forced to communicate through polling, status fields, and middleware interpretation layers.

The solution is not a better Postgres setup or a more stable Docker configuration.
The solution is eliminating the execution environment as a failure domain entirely.

---

## What V2 Does Differently

**Shared space:** Google Cloud Storage bucket. Ahab writes a file. Nemo reads it.
Neptune reads the enriched file. No polling. No status fields. No middleware.

**Orchestration:** Claude Code runs the agents in sequence. No Express server.
No custom HTTP routing. The orchestrator is the entry point.

**Delivery:** MCP server pushes Neptune output to downstream tools directly.
No manual file handling for review or CRM handoff.

**Memory:** AUG shared memory gives Neptune cross-lead pattern context.
No stateless synthesis — Neptune knows what it's seen in the current run.

**Model calls:** Vertex AI Grounding, unchanged from V1. Already proven.
Gemini 2.5 Flash for Ahab (speed), Gemini 2.5 Pro for Nemo and Neptune (depth).

---

## What Is Preserved From V1

- All three agent system prompts, verbatim
- All payload utility functions (extractFrictionType, normalizeNemoPayload,
  sanitizeDirectUrl, stripCitations, extractFundingSignal)
- The Forensic Dictionary (API Stutter, Scale Friction, Manual Data Debt, Displacement Signal)
- The CATALYST_STALE shipwreck logic
- The output contract shape
- The 50-lead proof-of-concept threshold before scaling

---

## What This Repo Is Not

This is not a hardened production system. It is a proof-of-concept rebuild designed to
confirm that the agent logic scales when the execution environment is no longer the
failure domain. 50 clean leads through the full pipeline is the threshold. If it hits
50, it scales.
