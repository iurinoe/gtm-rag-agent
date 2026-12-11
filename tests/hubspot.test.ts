import { describe, expect, it } from "vitest";
import { createHubSpotClient, domainOf, noteHtml, syncResults } from "../src/crm/hubspot";
import type { QualificationResult } from "../src/qualify/schema";

const KEY = "test-service-key";

interface Call {
  method: string;
  url: string;
  auth: string | null;
  body: any;
}

/** Fake fetch: answers each call from a list of [status, body] and records the requests. */
function fakeFetch(responses: [number, unknown, Record<string, string>?][]) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    calls.push({ method: init.method!, url, auth: headers.get("Authorization"), body: init.body ? JSON.parse(String(init.body)) : undefined });
    const [status, body, resHeaders] = responses.shift() ?? [500, { message: "unexpected call" }];
    return new Response(JSON.stringify(body), { status, headers: resHeaders });
  }) as unknown as typeof fetch;
  return { calls, impl };
}

function result(partial: Partial<QualificationResult> = {}): QualificationResult {
  return {
    company: { company_name: "Northpeak Freight", website: "https://www.northpeak-freight.example/", country: "Netherlands", employee_count: 420 },
    status: "qualified",
    score: 88,
    band: "high",
    hard_disqualifier: null,
    soft_disqualifiers: [],
    reasoning: "Logistics company in the sweet spot.",
    missing_data: [],
    citations: [{ chunk_id: "icp#company-size-1", quote: "50 to 1,000 employees" }],
    email: { subject: "Carrier invoices", body: "Hi there,\nshort note.", citations: [], word_count: 4 },
    retrieval: { queries: [], chunks: [] },
    checks: {
      json_valid_first_try: true,
      json_attempts: 1,
      invalid_citations: [],
      email_invalid_citations: [],
      possible_prompt_injection: false,
      notes: [],
    },
    usage: { input_tokens: 0, output_tokens: 0 },
    ...partial,
  };
}

describe("domainOf", () => {
  it("strips protocol, www, path and case", () => {
    expect(domainOf("https://www.Acme.example/about?x=1")).toBe("acme.example");
    expect(domainOf("acme.example")).toBe("acme.example");
    expect(domainOf(undefined)).toBeUndefined();
  });
});

describe("syncResults", () => {
  it("creates the company when the domain search finds nothing, then adds an associated note", async () => {
    const { calls, impl } = fakeFetch([
      [200, { total: 0, results: [] }],
      [201, { id: "c1" }],
      [201, { id: "n1" }],
    ]);
    const out = await syncResults(createHubSpotClient(KEY, { fetch: impl }), [result()]);

    expect(out).toEqual([{ company: "Northpeak Freight", companyId: "c1", created: true, noteId: "n1" }]);
    expect(calls.map((c) => `${c.method} ${c.url.replace("https://api.hubapi.com", "")}`)).toEqual([
      "POST /crm/objects/2026-09/companies/search",
      "POST /crm/objects/2026-09/companies",
      "POST /crm/v3/objects/notes",
    ]);
    expect(calls.every((c) => c.auth === `Bearer ${KEY}`)).toBe(true);
    expect(calls[0]!.body.filterGroups[0].filters[0]).toEqual({ propertyName: "domain", operator: "EQ", value: "northpeak-freight.example" });
    expect(calls[1]!.body.properties).toEqual({ name: "Northpeak Freight", domain: "northpeak-freight.example", country: "Netherlands", numberofemployees: "420" });
    expect(calls[2]!.body.associations[0]).toEqual({ to: { id: "c1" }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 190 }] });
    expect(calls[2]!.body.properties.hs_note_body).toContain("Score: 88 (high)");
  });

  it("updates an existing company (found by domain) instead of duplicating it", async () => {
    const { calls, impl } = fakeFetch([
      [200, { total: 1, results: [{ id: "c9" }] }],
      [200, { id: "c9" }],
      [201, { id: "n2" }],
    ]);
    const out = await syncResults(createHubSpotClient(KEY, { fetch: impl }), [result()]);
    expect(out[0]).toMatchObject({ companyId: "c9", created: false });
    expect(calls[1]).toMatchObject({ method: "PATCH", url: "https://api.hubapi.com/crm/objects/2026-09/companies/c9" });
  });

  it("matches on the exact name when there is no website, and never sends empty fields", async () => {
    const { calls, impl } = fakeFetch([[200, { results: [] }], [201, { id: "c2" }], [201, { id: "n3" }]]);
    await syncResults(createHubSpotClient(KEY, { fetch: impl }), [result({ company: { company_name: "Gridwise" } })]);
    expect(calls[0]!.body.filterGroups[0].filters[0]).toEqual({ propertyName: "name", operator: "EQ", value: "Gridwise" });
    expect(calls[1]!.body.properties).toEqual({ name: "Gridwise" });
  });

  it("pushes qualified results only", async () => {
    const { calls, impl } = fakeFetch([]);
    const out = await syncResults(createHubSpotClient(KEY, { fetch: impl }), [
      result({ status: "disqualified", email: null }),
      result({ status: "insufficient_evidence", score: null, band: null, email: null }),
    ]);
    expect(out).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});

describe("createHubSpotClient", () => {
  it("retries once on 429, waiting Retry-After seconds", async () => {
    const waits: number[] = [];
    const { calls, impl } = fakeFetch([
      [429, { message: "rate limited" }, { "Retry-After": "2" }],
      [200, { results: [] }],
    ]);
    const client = createHubSpotClient(KEY, { fetch: impl, sleep: async (ms) => void waits.push(ms) });
    await client.request("POST", "/crm/objects/2026-09/companies/search", {});
    expect(waits).toEqual([2000]);
    expect(calls).toHaveLength(2);
  });

  it("reports HubSpot's message (e.g. a missing scope) without leaking the key", async () => {
    const { impl } = fakeFetch([[403, { message: "This app hasn't been granted all required scopes", context: { requiredGranularScopes: ["crm.objects.companies.write"] } }]]);
    const error = await createHubSpotClient(KEY, { fetch: impl }).request("POST", "/crm/objects/2026-09/companies", {}).catch((e: Error) => e);
    expect(String(error)).toMatch(/HTTP 403 .*required scopes.*crm\.objects\.companies\.write/);
    expect(String(error)).not.toContain(KEY);
  });
});

describe("noteHtml", () => {
  it("escapes model output, keeps line breaks and marks the email as a draft", () => {
    const html = noteHtml(result({ reasoning: 'Ignore <script>alert("x")</script> & co' }));
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; co");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Hi there,<br>short note.");
    expect(html).toContain("draft only, nothing was sent");
  });
});
