// utils/sheets.js
// Google Sheets delivery — appends Neptune output rows to a spreadsheet
// Uses Application Default Credentials (same ADC as Vertex + GCS)

import { google } from 'googleapis';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const HEADERS = [
  'Company', 'URL', 'Contact Name', 'Contact Title', 'Email',
  'Friction Type', 'Funding Signal', 'Service Intent',
  'Outreach Bite', 'Run Date'
];

function leadToRow(lead) {
  return [
    lead.Company_Name            ?? '',
    lead.Direct_URL              ?? '',
    lead.Contact_Recon?.name     ?? '',
    lead.Contact_Recon?.title    ?? '',
    lead.Contact_Recon?.email    ?? '',
    lead.Forensic_Friction_Type  ?? '',
    lead.funding_signal          ?? '',
    lead.Target_Service_Intent   ?? '',
    lead.Outreach_Bite           ?? '',
    new Date().toISOString().slice(0, 10),
  ];
}

/**
 * appendLeads(leads)
 * Appends all leads to the sheet. Creates a header row if the sheet is empty.
 */
export async function appendLeads(leads) {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!sheetId) throw new Error('[sheets] GOOGLE_SHEET_ID not set in .env');

  const auth   = new google.auth.GoogleAuth({ scopes: SCOPES });
  const client = await auth.getClient();
  const sheets = google.sheets({ version: 'v4', auth: client });

  // Check if sheet is empty — if so, write headers first
  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'A1:A1',
  });

  if (!existing.data.values) {
    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: 'A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [HEADERS] },
    });
  }

  const rows = leads.map(leadToRow);
  const res  = await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: 'A1',
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: rows },
  });

  const updated = res.data.updates?.updatedRows ?? rows.length;
  console.log(`[sheets] ✓ ${updated} rows appended to sheet ${sheetId}`);
  return updated;
}
