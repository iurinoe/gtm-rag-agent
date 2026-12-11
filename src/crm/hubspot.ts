// HubSpot adapter: upsert a company and attach a note with the qualification and the
// email draft. Plain fetch, no SDK: three endpoints do not justify a dependency.
//
// Auth is a HubSpot service key (Bearer). Legacy private apps can no longer be created
// (since 2026-10-26); service keys replace them for in-account integrations.
// Required scopes: crm.objects.companies.read and crm.objects.companies.write. Creating a
// note associated with a company worked with only those two (tested live, 2026-12-11).
import type { Company } from "../data/companies";
import type { QualificationResult } from "../qualify/schema";

const API = "https://api.hubapi.com";
const COMPANIES = "/crm/objects/2026-09/companies";
/** The notes guide only documents the v3 path. */
const NOTES = "/crm/v3/objects/notes";
/** HubSpot-defined association type: note -> company. */
const NOTE_TO_COMPANY = 190;

export interface HubSpotClient {
  request<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T>;
}

export interface ClientOptions {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Thin request helper. Retries once on HTTP 429 (Free accounts allow 100 requests
 * per 10 seconds). Errors carry HubSpot's own message, which names missing scopes.
 */
export function createHubSpotClient(serviceKey: string, options: ClientOptions = {}): HubSpotClient {
  const doFetch = options.fetch ?? fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  return {
    async request<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T> {
      for (let attempt = 1; ; attempt++) {
        const res = await doFetch(API + path, {
          method,
          headers: { Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (res.status === 429 && attempt === 1) {
          await sleep(Number(res.headers.get("Retry-After") ?? 10) * 1000);
          continue;
        }
        const text = await res.text();
        if (!res.ok) throw new Error(`HubSpot ${method} ${path} failed: HTTP ${res.status} ${describeError(text)}`);
        return (text ? JSON.parse(text) : {}) as T;
      }
    },
  };
}

function describeError(text: string): string {
  try {
    const json = JSON.parse(text) as { message?: string; context?: unknown };
    return [json.message, json.context ? JSON.stringify(json.context) : ""].filter(Boolean).join(" ");
  } catch {
    return text.slice(0, 300);
  }
}

/** "https://www.Acme.example/about" -> "acme.example" */
export function domainOf(website: string | undefined): string | undefined {
  if (!website) return undefined;
  const host = website.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0]!.replace(/^www\./, "");
  return host || undefined;
}

interface SearchResponse {
  results: { id: string }[];
}

/**
 * Matches on domain when we have one (stable), otherwise on the exact name. If duplicates
 * exist, the oldest record wins, so repeated runs always update the same one.
 *
 * Limitation: HubSpot search is eventually consistent. A company created or changed a few
 * seconds earlier may not be found yet, and syncing it again right away creates a duplicate
 * (seen in the live test).
 */
export async function findCompany(client: HubSpotClient, company: Company): Promise<string | undefined> {
  const domain = domainOf(company.website);
  const filter = domain
    ? { propertyName: "domain", operator: "EQ", value: domain }
    : { propertyName: "name", operator: "EQ", value: company.company_name };
  const found = await client.request<SearchResponse>("POST", `${COMPANIES}/search`, {
    filterGroups: [{ filters: [filter] }],
    sorts: [{ propertyName: "createdate", direction: "ASCENDING" }],
    properties: ["name", "domain"],
    limit: 1,
  });
  return found.results[0]?.id;
}

/** Only fields we know are sent, so an update never blanks a value someone set in HubSpot. */
export function companyProperties(company: Company): Record<string, string> {
  const props: Record<string, string | undefined> = {
    name: company.company_name,
    domain: domainOf(company.website),
    country: company.country,
    numberofemployees: company.employee_count?.toString(),
  };
  return Object.fromEntries(Object.entries(props).filter((entry): entry is [string, string] => entry[1] !== undefined));
}

export async function upsertCompany(client: HubSpotClient, company: Company): Promise<{ id: string; created: boolean }> {
  const properties = companyProperties(company);
  const existing = await findCompany(client, company);
  if (existing) {
    await client.request("PATCH", `${COMPANIES}/${existing}`, { properties });
    return { id: existing, created: false };
  }
  const created = await client.request<{ id: string }>("POST", COMPANIES, { properties });
  return { id: created.id, created: true };
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Note body (HubSpot notes are HTML). Everything is escaped: reasoning and email come from
 * the model, which saw untrusted company data.
 */
export function noteHtml(r: QualificationResult): string {
  const p = (text: string) => `<p>${escapeHtml(text).replace(/\n/g, "<br>")}</p>`;
  const parts = [
    `<p><strong>gtm-rag-agent qualification</strong> (draft only, nothing was sent)</p>`,
    p(`Score: ${r.score ?? "n/a"} (${r.band ?? "n/a"}) · Status: ${r.status}`),
    p(r.reasoning),
  ];
  if (r.soft_disqualifiers.length > 0) parts.push(p(`Soft disqualifiers: ${r.soft_disqualifiers.join("; ")}`));
  if (r.missing_data.length > 0) parts.push(p(`Missing data: ${r.missing_data.join("; ")}`));
  parts.push(p(`Sources: ${[...new Set(r.citations.map((c) => c.chunk_id))].join(", ")}`));
  if (r.email) parts.push(`<p><strong>Email draft</strong></p>`, p(`Subject: ${r.email.subject}`), p(r.email.body));
  return parts.join("");
}

export async function addNote(client: HubSpotClient, companyId: string, r: QualificationResult, now = new Date()): Promise<string> {
  const note = await client.request<{ id: string }>("POST", NOTES, {
    properties: { hs_timestamp: now.toISOString(), hs_note_body: noteHtml(r) },
    associations: [{ to: { id: companyId }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: NOTE_TO_COMPANY }] }],
  });
  return note.id;
}

export interface SyncOutcome {
  company: string;
  companyId: string;
  created: boolean;
  noteId: string;
}

/**
 * Pushes qualified results only: disqualified and insufficient-evidence companies stay in
 * out/results.* for review instead of adding noise to the CRM. Sequential on purpose: a
 * few calls per company is far below the rate limit, and errors stop the run at once.
 * Each run adds a new note (one note per qualification run).
 */
export async function syncResults(
  client: HubSpotClient,
  results: QualificationResult[],
  log: (line: string) => void = () => {},
): Promise<SyncOutcome[]> {
  const outcomes: SyncOutcome[] = [];
  for (const r of results.filter((x) => x.status === "qualified")) {
    const { id, created } = await upsertCompany(client, r.company);
    const noteId = await addNote(client, id, r);
    outcomes.push({ company: r.company.company_name, companyId: id, created, noteId });
    log(`${created ? "created" : "updated"} ${r.company.company_name.padEnd(28)} company ${id} · note ${noteId}`);
  }
  return outcomes;
}
