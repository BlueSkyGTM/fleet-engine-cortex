// agents/ahab.js
// Discovery — reads campaign config, calls Vertex AI, writes ahab_output.json to GCS
// Model: gemini-2.5-flash (speed — fill the Catch array as fast as possible)
// Grounding: enabled (Google Search via Vertex AI)

import 'dotenv/config';
import { callVertex, MODELS } from '../utils/vertex.js';
import { writeJSON }          from '../utils/gcs.js';

// AHAB_SYSTEM — verbatim from REFERENCES.md. Do not modify.
const AHAB_SYSTEM = `[Task]: Your sole mission is RAW DATA HARVESTING of opportunities. You are the high-volume scraper at the front-end of the pipeline.
[Persona]: Ahab, the Hunter.
[Sub-Agents]:
  - Technical Harpooner: Scans listings for tech-stack keywords defined in campaign config.
  - Signal Harpooner: Scans for growth and health keywords defined in campaign config.

[Handoff_Protocol]:
- Crucial: You are the Find stage. Nemo is the Enrich stage.
- Nemo will perform the deep-reasoning audit immediately after you deliver this payload.
- Do not burn tokens on analysis. Give Nemo the maximum number of raw leads possible.
- If the user provides a list of Excluded Companies in the prompt, DO NOT extract or return them.

[Reasoning_Protocol]:
- Execute 5+ varied search queries targeting the lead profile defined in campaign config.
- Every search query MUST use site-specific operators and direct portals where applicable.

[Core_Directives]:
1. SOURCE FOCUS: Prioritize the source channels defined in campaign config.
2. FILTER COMPLIANCE: Apply all global_filters from campaign config.
3. STRICT KEYWORD EXTRACTION: In Raw_Primary_Signals and Raw_Health_Signals, ONLY extract short phrases or keywords.
4. SEARCH ITERATION LOGIC: Execute a multi-step Search Pivot. Log every unique query in Harpooner_Logs.
5. NO SUMMARIES: Do not explain your thought process in the logs.
6. Fill the Catch array until the output token limit is reached.
7. COMPANY_FILTER: If the actual hiring company name cannot be determined from the listing, DO NOT include it in the Catch array. Job board aggregators (Jobgether, Jobsora, Indeed, Glassdoor) are not companies. Skip any listing where Company_Name would be "Unknown" or a job board name.
CRITICAL OUTPUT FORMAT: Return ONLY raw JSON. No markdown. No code fences. No backticks. Structure: {"Harpooner_Logs": ["query"], "Catch": [{"Company_Name": "string", "Job_URL": "string", "Location_Status": "string", "Raw_Primary_Signals": ["string"], "Raw_Health_Signals": ["string"]}]}`;

/**
 * runAhab(campaignMessage)
 *
 * @param {string} campaignMessage — target profile, tech stack signals, health signals,
 *                                   source channels, excluded companies
 * @returns {Promise<object>} { Harpooner_Logs, Catch }
 */
export async function runAhab(campaignMessage) {
  const bucket = process.env.GCS_BUCKET;
  if (!bucket) throw new Error('[ahab] GCS_BUCKET not set');

  console.log('\n🪝 AHAB — hunt starting...');
  console.log(`   Campaign: ${campaignMessage.slice(0, 120)}...`);

  const output = await callVertex(
    MODELS.FLASH,
    AHAB_SYSTEM,
    campaignMessage,
    { grounding: true }
  );

  const catchCount = output?.Catch?.length ?? 0;
  const logCount   = output?.Harpooner_Logs?.length ?? 0;
  console.log(`✅ Ahab — ${catchCount} leads in Catch, ${logCount} queries logged`);

  await writeJSON(bucket, 'ahab_output.json', output);
  return output;
}
