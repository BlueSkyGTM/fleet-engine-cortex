// run.js
// Single entry point — runs ahab → nemo → neptune in sequence
// Usage: node run.js "campaign message"

import 'dotenv/config';
import { randomUUID } from 'crypto';
import { runAhab }    from './agents/ahab.js';
import { runNemo }    from './agents/nemo.js';
import { runNeptune } from './agents/neptune.js';
import { fileExists } from './utils/gcs.js';

async function main() {
  const campaign = process.argv[2];

  if (!campaign?.trim()) {
    console.error('\n❌  No campaign message provided.');
    console.error('    Usage: node run.js "your campaign message"\n');
    process.exit(1);
  }

  const bucket  = process.env.GCS_BUCKET;
  const project = process.env.GCP_PROJECT;

  if (!bucket || !project) {
    console.error('\n❌  Missing environment variables.');
    console.error(`    GCP_PROJECT: ${project  ? '✅' : '❌ not set'}`);
    console.error(`    GCS_BUCKET:  ${bucket   ? '✅' : '❌ not set'}`);
    console.error('\n    Copy .env.example → .env and fill in your values.\n');
    process.exit(1);
  }

  // One run ID ties all three agents together in the RAG store.
  // Entries from this run are excluded from their own queries (no self-reference).
  const runId = randomUUID();

  console.log('\n══════════════════════════════════════');
  console.log('  FLEET ENGINE V2 — pipeline starting');
  console.log(`  Project: ${project}`);
  console.log(`  Bucket:  gs://${bucket}`);
  console.log(`  Run ID:  ${runId}`);
  console.log('══════════════════════════════════════');

  // ── Ahab ─────────────────────────────────────────────────────────────────
  const ahabOutput = await runAhab(campaign, runId);
  await gate(bucket, 'ahab_output.json');

  const catchCount = ahabOutput?.Catch?.length ?? 0;
  if (catchCount === 0) {
    console.warn('\n⚠️  Ahab returned an empty Catch. Try a broader campaign message.\n');
    process.exit(0);
  }

  // ── Nemo ──────────────────────────────────────────────────────────────────
  const { active, shipwrecked } = await runNemo(ahabOutput, runId);
  await gate(bucket, 'nemo_output.json');
  await gate(bucket, 'shipwrecked.json');

  if (active.length === 0) {
    console.warn('\n⚠️  All leads shipwrecked. Check output/shipwrecked.json for reason codes.\n');
    process.exit(0);
  }

  // ── Neptune ───────────────────────────────────────────────────────────────
  const finished = await runNeptune(active, runId);
  await gate(bucket, 'neptune_output.json');

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════');
  console.log('  FLEET ENGINE V2 — run complete');
  console.log('══════════════════════════════════════');
  console.log(`  Ahab Catch:       ${catchCount}`);
  console.log(`  Nemo Active:      ${active.length}`);
  console.log(`  Nemo Shipwrecked: ${shipwrecked.length}`);
  console.log(`  Neptune Finished: ${finished.length}`);
  console.log('');
  console.log(`  GCS:   gs://${bucket}/neptune_output.json`);
  console.log(`  Local: output/neptune_output.json`);

  if (finished.length >= 50) {
    console.log('\n  🎯 PHASE 1 GATE MET — 50+ leads with Outreach_Bite');
    console.log('     Ready to build Phase 2: utils/mcp.js');
  } else {
    console.log(`\n  📊 Phase 1 progress: ${finished.length}/50 leads`);
  }

  console.log('\n  Update STATE.md with this run\'s results.\n');
}

// Confirm a file exists in GCS before proceeding to the next stage
async function gate(bucket, filename) {
  const exists = await fileExists(bucket, filename);
  if (!exists) {
    throw new Error(
      `[run] Expected gs://${bucket}/${filename} after stage — file not found. ` +
      `Check for errors above.`
    );
  }
}

main().catch(err => {
  console.error('\n❌  Pipeline error:', err.message);
  process.exit(1);
});
