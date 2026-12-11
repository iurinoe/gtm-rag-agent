import { describe, expect, it } from "vitest";
import { csvToRecords, parseCsv, toCsv } from "../src/data/csv";
import { loadCompanies, missingKeyFields, parseCompanies } from "../src/data/companies";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, commas and newlines inside quotes", () => {
    const text = 'a,b\n"x, y","say ""hi""\nthere"\r\n1,\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"\nthere'],
      ["1", ""],
    ]);
  });

  it("strips a UTF-8 BOM and skips blank lines", () => {
    expect(csvToRecords("﻿name\n\nAcme\n")).toEqual([{ name: "Acme" }]);
  });

  it("rejects an unterminated quote", () => {
    expect(() => parseCsv('a\n"oops')).toThrow(/unterminated/);
  });
});

describe("toCsv", () => {
  it("quotes when needed and neutralizes spreadsheet formulas", () => {
    const csv = toCsv(["a", "b"], [{ a: "x,y", b: "=HYPERLINK(1)" }, { a: 'q"q', b: null }]);
    expect(csv).toBe('a,b\n"x,y",\'=HYPERLINK(1)\n"q""q",\n');
  });

  it("round-trips through parseCsv", () => {
    const rows = [{ a: "line1\nline2", b: "plain" }];
    expect(csvToRecords(toCsv(["a", "b"], rows))).toEqual(rows);
  });
});

describe("companies", () => {
  it("loads all 20 fictional companies, with empty cells as undefined", async () => {
    const { companies, errors } = await loadCompanies("data/companies.csv");
    expect(errors).toEqual([]);
    expect(companies).toHaveLength(20);

    const gridwise = companies.find((c) => c.company_name === "Gridwise")!;
    expect(gridwise.industry).toBeUndefined();
    expect(gridwise.employee_count).toBeUndefined();
    expect(missingKeyFields(gridwise)).toEqual(["industry", "employee_count"]);

    const polaris = companies.find((c) => c.company_name === "Polaris Pet Supplies")!;
    expect(polaris.signals).toBeUndefined();
    expect(missingKeyFields(polaris)).toEqual([]);
  });

  it("reports invalid rows with their line number and keeps the valid ones", () => {
    const { companies, errors } = parseCompanies('company_name,employee_count\nOk Co,"1,200"\nBad Co,lots\n,10\n');
    expect(companies.map((c) => c.company_name)).toEqual(["Ok Co"]);
    expect(companies[0]!.employee_count).toBe(1200);
    expect(errors.map((e) => e.row)).toEqual([3, 4]);
  });
});

describe("Clay export", () => {
  it("loads the real Clay export (all fields quoted, no trailing newline) exactly like our CSV", async () => {
    const clay = await loadCompanies("data/clay-export.csv");
    const ours = await loadCompanies("data/companies.csv");
    expect(clay.errors).toEqual([]);
    expect(clay.companies).toHaveLength(20);
    expect(clay.companies).toEqual(ours.companies);
  });

  it("maps display-style headers onto the company columns", () => {
    const { companies } = parseCompanies('"Company Name","Employee Count","Country"\n"Acme","1,200","Spain"');
    expect(companies[0]).toMatchObject({ company_name: "Acme", employee_count: 1200, country: "Spain" });
  });
});
