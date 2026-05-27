# Google Cloud Setup — Gemini CLI Instructions

## Rules of Engagement

You are executing a specific setup sequence. Read every rule before running anything.

1. **Do not run any command unless explicitly instructed below.** If a step says "STOP," stop.
2. **Do not interpret, improvise, or take initiative.** Execute exactly what is written.
3. **Do not install anything beyond what is listed.** No additional packages, tools, plugins, or APIs.
4. **Do not modify any files in this repo.** You are a setup agent, not a code agent.
5. **If a command fails, paste the exact error and stop.** Do not attempt to fix it. Do not retry with variations.
6. **If a command succeeds but the output looks unexpected, stop and report it.** Do not proceed.
7. **Confirm each step completed successfully before moving to the next.**
8. **When this sequence is complete, stop. Do not suggest next steps or additional improvements.**

---

## Context

You are setting up the Google Cloud environment for a Node.js pipeline called `agentic-gtm-mcp`.
The pipeline uses:
- **Vertex AI** (Gemini models + Google Search grounding) for agent calls
- **Google Cloud Storage** as the shared file handoff layer between agents

The local repo is already built. You are only setting up the cloud infrastructure it needs.

---

## What You Are NOT Doing

- You are not cloning, modifying, or touching any code in this repo
- You are not configuring IAM beyond what is listed
- You are not enabling any APIs beyond what is listed
- You are not creating any VMs, Cloud Run services, or compute resources
- You are not touching billing, budgets, or alerts
- You are not creating any service accounts
- You are not setting up CI/CD

---

## Setup Sequence

### Step 1 — Verify gcloud is authenticated

Run this and report the output exactly:

```
gcloud auth list
```

**STOP.** Report the active account shown. Do not proceed until confirmed.

---

### Step 2 — Confirm active project

Run this and report the output exactly:

```
gcloud config get-value project
```

**STOP.** Report the project ID shown. Do not proceed until confirmed.

---

### Step 3 — Verify Application Default Credentials

Run this and report the output exactly:

```
gcloud auth application-default print-access-token 2>&1 | head -c 40
```

If this returns a token (starts with `ya29.` or similar), ADC is active. Report it as "ADC confirmed."
If this returns an error, report the error exactly and stop. Do not attempt to fix it.

**STOP.** Do not proceed until confirmed.

---

### Step 4 — Enable Vertex AI API

Run this exactly, substituting the confirmed project ID from Step 2:

```
gcloud services enable aiplatform.googleapis.com --project=PROJECT_ID
```

Wait for the command to complete. Report the output exactly.

**STOP.** Do not proceed until confirmed.

---

### Step 5 — Enable Cloud Storage API

Run this exactly, substituting the confirmed project ID:

```
gcloud services enable storage.googleapis.com --project=PROJECT_ID
```

Wait for the command to complete. Report the output exactly.

**STOP.** Do not proceed until confirmed.

---

### Step 6 — Verify both APIs are enabled

Run this exactly:

```
gcloud services list --enabled --project=PROJECT_ID --filter="name:(aiplatform.googleapis.com OR storage.googleapis.com)"
```

Report the full output. Both services should appear in the list.

**STOP.** Do not proceed until confirmed.

---

### Step 7 — Create the GCS bucket

The bucket name must be globally unique. Use the format: `fleet-engine-v2-[project-id]`
Substitute the actual project ID. Region: `us-central1`.

Run this exactly:

```
gsutil mb -p PROJECT_ID -l us-central1 gs://fleet-engine-v2-PROJECT_ID
```

Report the output exactly.

**STOP.** Do not proceed until confirmed.

---

### Step 8 — Verify bucket exists

Run this exactly:

```
gsutil ls -p PROJECT_ID | grep fleet-engine-v2
```

Report the output exactly. The bucket URI should appear.

**STOP.** Do not proceed until confirmed.

---

### Step 9 — Write the .env file values

Do not create or modify any file. Report these two values so the human can fill in `.env` manually:

```
GCP_PROJECT=PROJECT_ID
GCS_BUCKET=fleet-engine-v2-PROJECT_ID
```

Substitute the actual values from Steps 2 and 7.

**STOP. Your work is complete.**

---

## What Success Looks Like

When this sequence is done, the human will have:
- Vertex AI API enabled
- Cloud Storage API enabled
- One GCS bucket in us-central1
- The two values needed for `.env`

The pipeline will be ready to run with `node run.js "campaign message"`.

---

## What To Do If Anything Goes Wrong

Stop at the step that failed. Paste the exact error output. Do not attempt to recover, retry, or work around it. The human will decide how to proceed.
