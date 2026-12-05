import { describe, expect, it } from "vitest";
import { parseFasta, searchAll, profileOf } from "@/lib/signature";

const fa = ">seq1\nATGCGTACG\n>seq2\nATGCGTACC\n>seq3\nTTTTTTTTT\n>bad\nATGC12";
describe("signature search", () => {
  it("parses and validates FASTA", () => {
    const r = parseFasta(fa);
    expect(r).toHaveLength(4);
    expect(r[3]!.valid).toBe(false);
  });
  it("exact match has 0 mismatches and 1-based coordinates", () => {
    const m = searchAll(parseFasta(fa), "ATGCGTACG", 0);
    expect(m).toEqual([expect.objectContaining({ recordId: "seq1", start: 1, end: 9, type: "Exact" })]);
  });
  it("approximate matching allows mismatches and profiles records", () => {
    const recs = parseFasta(fa);
    const m = searchAll(recs, "ATGCGTACG", 1);
    expect(profileOf(m.filter((x) => x.recordId === "seq1"))).toBe("Contains");
    expect(profileOf(m.filter((x) => x.recordId === "seq2"))).toBe("Partial");
    expect(profileOf(m.filter((x) => x.recordId === "seq3"))).toBe("Lacks");
  });
});
