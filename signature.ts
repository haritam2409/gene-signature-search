export type SeqType = "DNA" | "RNA" | "Protein";
export interface FastaRecord { id: string; description: string; sequence: string; type: SeqType; valid: boolean; invalidChars: string[] }
export interface Match { recordId: string; start: number; end: number; matched: string; mismatches: number; type: "Exact" | "Approximate"; score: number }
export type Profile = "Contains" | "Partial" | "Lacks";

const PROTEIN = new Set("ACDEFGHIKLMNPQRSTVWYBXZJUO*".split(""));

export function detectType(seq: string): SeqType {
  if (!seq) return "DNA";
  const nuc = seq.replace(/[ACGTUN]/g, "").length;
  if (nuc / seq.length < 0.05) return seq.includes("U") && !seq.includes("T") ? "RNA" : "DNA";
  return "Protein";
}

export function parseFasta(text: string): FastaRecord[] {
  const records: FastaRecord[] = [];
  let cur: { header: string; lines: string[] } | null = null;
  const push = () => {
    if (!cur) return;
    const sequence = cur.lines.join("").replace(/\s+/g, "").toUpperCase();
    const [id = "unnamed", ...rest] = cur.header.trim().split(/\s+/);
    const type = detectType(sequence);
    const allowed = type === "Protein" ? PROTEIN : new Set((type === "RNA" ? "ACGUN" : "ACGTN").split(""));
    const invalidChars = [...new Set(sequence.split("").filter((c) => !allowed.has(c)))];
    records.push({ id, description: rest.join(" "), sequence, type, valid: sequence.length > 0 && invalidChars.length === 0, invalidChars });
  };
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(">")) { push(); cur = { header: line.slice(1), lines: [] }; }
    else if (line.trim()) { if (!cur) cur = { header: `seq${records.length + 1}`, lines: [] }; cur.lines.push(line); }
  }
  push();
  return records;
}

/** Slides the target along each sequence counting mismatches (Hamming distance). */
export function searchRecord(rec: FastaRecord, target: string, maxMismatches: number): Match[] {
  const t = target.replace(/\s+/g, "").toUpperCase();
  const s = rec.sequence;
  const out: Match[] = [];
  if (!t || t.length > s.length) return out;
  for (let i = 0; i <= s.length - t.length; i++) {
    let mm = 0;
    for (let j = 0; j < t.length && mm <= maxMismatches; j++) if (s[i + j] !== t[j]) mm++;
    if (mm <= maxMismatches) {
      out.push({ recordId: rec.id, start: i + 1, end: i + t.length, matched: s.slice(i, i + t.length), mismatches: mm, type: mm === 0 ? "Exact" : "Approximate", score: Math.round(((t.length - mm) / t.length) * 1000) / 10 });
    }
  }
  return out;
}

export function searchAll(records: FastaRecord[], target: string, maxMismatches: number): Match[] {
  return records.filter((r) => r.valid).flatMap((r) => searchRecord(r, target, maxMismatches))
    .sort((a, b) => b.score - a.score || a.recordId.localeCompare(b.recordId) || a.start - b.start);
}

export function profileOf(matches: Match[]): Profile {
  if (matches.some((m) => m.type === "Exact")) return "Contains";
  return matches.length ? "Partial" : "Lacks";
}

export function toCsv(matches: Match[]): string {
  const rows = [["Sequence ID", "Start", "End", "Matched", "Mismatches", "Match type", "Score (%)"],
    ...matches.map((m) => [m.recordId, m.start, m.end, m.matched, m.mismatches, m.type, m.score])];
  return rows.map((r) => r.join(",")).join("\n");
}
