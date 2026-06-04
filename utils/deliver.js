// utils/deliver.js
// Phase 2 — Neptune → Clay webhook delivery
//
// Reads neptune_output.json from GCS, maps each lead to Clay's expected shape,
// POSTs one row per lead to the correct Clay table webhook URL.
//
// Two tables, pre-created manually in Clay UI (no API for table creation):
//   Fleet Engine — GTM        → receives leads where Target_Service_Intent = "GTM"
//   Fleet Engine — Accounting → receives leads where Target_Service_Intent = "Accounting"
//
// No Clay enrichment columns on either table. Rows arrive pre-enriched from Fleet Engine.
// Clay's only job: HubSpot sync + sequence enrollment.
//
// Required env vars (add to .env):
//   CLAY_WEBHOOK_URL_GTM=https://api.clay.com/v3/sources/webhook/...
//   CLAY_WEBHOOK_URL_ACCOUNTING=https://api.clay.com/v3/sources/webhook/...

import 'dotenv/config';
import { readJSON } from './gcs.js';

/**
 * deliver(bucket)
 *
 * @param {string} bucket — GCS bucket name
 * @returns {Promise<{ ok: number, failed: number, errors: object[] }>}
 */
export async function deliver(bucket) {
  const gtmUrl  = process.env.CLAY_WEBHOOK_URL_GTM;
  const acctUrl = process.env.CLAY_WEBHOOK_URL_ACCOUNTING;

  if (!gtmUrl || !acctUrl) {
    throw new Error(
      '[deliver] CLAY_WEBHOOK_URL_GTM and CLAY_WEBHOOK_URL_ACCOUNTING must be set in .env\n' +
      '          Create both tables in Clay UI, copy their webhook URLs, then re-run.'
    );
  }

  const leads = await readJSON(bucket, 'neptune_output.json');
  if (!leads?.length) throw new Error('[deliver] neptune_output.json is empty — nothing to deliver');

  console.log(`\n📡 DELIVER — pushing ${leads.length} leads to Clay...`);
  const results = { ok: 0, failed: 0, errors: [] };

  for (const lead of leads) {
    const url = lead.Target_Service_Intent === 'GTM' ? gtmUrl : acctUrl;
    const row = _mapToClayRow(lead);

    try {
      const res = await fetch(url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(row),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      results.ok++;
      console.log(`  ✅ ${lead.Company_Name} → ${lead.Target_Service_Intent}`);
    } catch (err) {
      results.failed++;
      results.errors.push({ company: lead.Company_Name, error: err.message });
      console.warn(`  ⚠️  ${lead.Company_Name} failed: ${err.message}`);
    }
  }

  console.log(`\n✅ Deliver — ${results.ok} delivered, ${results.failed} failed`);
  if (results.errors.length) console.warn('   Failed leads:', results.errors);
  return results;
}

/**
 * Map a Neptune lead to Clay's webhook row shape.
 * All enrichment is already done — Clay receives a finished record.
 */
function _mapToClayRow(lead) {
  return {
    // Identity
    company_name:     lead.Company_Name,
    website:          lead.Direct_URL,
    job_title:        lead.Job_Title,

    // Routing signals (visible in Clay table, used to confirm routing)
    service_intent:   lead.Target_Service_Intent,
    friction_type:    lead.Forensic_Friction_Type,
    funding_signal:   lead.funding_signal ?? null,

    // Contact recon — written to HubSpot contact record
    contact_name:     lead.Contact_Recon?.name     ?? null,
    contact_title:    lead.Contact_Recon?.title    ?? null,
    contact_email:    lead.Contact_Recon?.email    ?? null,
    contact_linkedin: lead.Contact_Recon?.linkedin ?? null,

    // Outreach Bite — written to HubSpot as a note on the contact
    outreach_bite:    lead.Outreach_Bite,

    // Diagnostics — visible in Clay table for QA, not pushed to HubSpot
    friction_notes:   lead.Neptune_Log?.friction_strategy ?? null,
  };
}
