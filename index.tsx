import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ChangeEvent } from "react";
import { parseFasta, searchAll, profileOf, toCsv, type Match, type Profile } from "@/lib/signature";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Gene Signature Search Engine" }, { name: "description", content: "Detect, map and compare gene signatures in FASTA sequence datasets." }] }),
  component: Index,
});

const SAMPLE = `>seq1 Homo sapiens test gene
ATGCGTACGTTAGCATGCGTACGGCTAGCTAGGATCC
>seq2 Mus musculus homolog
GCTAGCTGATGCGTACCTTAGGCATCGATCGATGCA
>seq3 Control region
TTGACCTGGATCCAAGCTTGCGGCCGCTTAATTAAG
>seq4 Variant sample
CCATGCATACGAAATGCGTACGATGCGTTCGAGGCT`;

const profileStyle: Record<Profile, string> = {
  Contains: "bg-primary/15 text-primary border-primary/40",
  Partial: "bg-accent/15 text-accent border-accent/40",
  Lacks: "bg-destructive/15 text-destructive border-destructive/40",
};

function Index() {
  const [fasta, setFasta] = useState(SAMPLE);
  const [target, setTarget] = useState("ATGCGTACG");
  const [maxMm, setMaxMm] = useState(1);
  const [run, setRun] = useState({ fasta: SAMPLE, target: "ATGCGTACG", maxMm: 1 });
  const [step, setStep] = useState(0);
  const [typeFilter, setTypeFilter] = useState<"All" | "Exact" | "Approximate">("All");

  const records = useMemo(() => parseFasta(run.fasta), [run.fasta]);
  const matches = useMemo(() => searchAll(records, run.target, run.maxMm), [records, run.target, run.maxMm]);
  const shown = matches.filter((m) => typeFilter === "All" || m.type === typeFilter);
  const byRecord = (id: string) => matches.filter((m) => m.recordId === id);
  const exact = matches.filter((m) => m.type === "Exact").length;

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFasta(await f.text());
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(shown)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "signature_matches.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-helix">
      {step === 0 && (
        <section className="mx-auto flex min-h-[85vh] max-w-4xl flex-col items-center justify-center px-6 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Sequence mining · Motif detection</p>
          <h1 className="mt-4 text-5xl font-bold tracking-tight md:text-6xl">Gene Signature Search Engine</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">Detect, map and compare target genes and molecular signatures across DNA, RNA and protein sequence datasets.</p>
          <button onClick={() => setStep(1)} className="mt-10 rounded-lg bg-primary px-8 py-3 font-semibold text-primary-foreground transition hover:opacity-90">Get started →</button>
        </section>
      )}
      {step > 0 && <Steps step={step} onGo={setStep} />}
      <main className="mx-auto grid max-w-6xl gap-6 px-6 pb-16">
        {step === 1 && (<>
        <section className="rounded-2xl border bg-card p-6">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label htmlFor="fasta" className="text-sm font-medium">FASTA sequences (DNA, RNA or protein)</label>
              <label className="cursor-pointer rounded-md border px-3 py-1 text-xs hover:bg-secondary">
                Upload file<input type="file" accept=".fa,.fasta,.fna,.faa,.txt" className="hidden" onChange={onFile} />
              </label>
            </div>
            <textarea id="fasta" value={fasta} onChange={(e) => setFasta(e.target.value)} rows={10}
              className="w-full rounded-lg border bg-background p-3 font-mono text-xs outline-hidden focus:ring-2 focus:ring-ring" />
          </div>
          <div className="mt-4 flex justify-end"><button onClick={() => setStep(2)} disabled={!fasta.trim()} className="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">Next: Search →</button></div>
        </section>
        </>)}
        {step === 2 && (
        <section className="mx-auto w-full max-w-xl rounded-2xl border bg-card p-6">
          <div className="flex flex-col gap-5">
            <div>
              <label htmlFor="target" className="text-sm font-medium">Target signature</label>
              <input id="target" value={target} onChange={(e) => setTarget(e.target.value)}
                className="mt-2 w-full rounded-lg border bg-background p-3 font-mono uppercase outline-hidden focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label htmlFor="mm" className="text-sm font-medium">Allowed mismatches: <span className="font-mono text-primary">{maxMm}</span></label>
              <input id="mm" type="range" min={0} max={5} value={maxMm} onChange={(e) => setMaxMm(Number(e.target.value))} className="mt-3 w-full accent-primary" />
              <p className="text-xs text-muted-foreground">0 = exact matching only</p>
            </div>
            <div className="flex gap-3">
            <button onClick={() => setStep(1)} className="rounded-lg border px-4 py-3 hover:bg-secondary">← Back</button>
            <button onClick={() => { setRun({ fasta, target, maxMm }); setStep(3); }} disabled={!target.trim()}
              className="flex-1 rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50">
              Search sequences
            </button>
            </div>
          </div>
        </section>
        )}
        {step === 3 && (<>
        <div className="flex gap-3"><button onClick={() => setStep(2)} className="rounded-lg border px-4 py-2 text-sm hover:bg-secondary">← Change search</button><button onClick={() => setStep(1)} className="rounded-lg border px-4 py-2 text-sm hover:bg-secondary">Edit sequences</button></div>

        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[["Records", records.length], ["Valid", records.filter((r) => r.valid).length], ["Exact matches", exact], ["Approximate", matches.length - exact]].map(([k, v]) => (
            <div key={k} className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">{k}</p>
              <p className="mt-1 font-mono text-3xl font-semibold">{v}</p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border bg-card p-6">
          <h2 className="text-lg font-semibold">Signature comparison profile</h2>
          <p className="text-sm text-muted-foreground">Each record classified as containing, partially matching, or lacking <span className="font-mono text-primary">{run.target.toUpperCase()}</span>. Highlighted bases show detected regions.</p>
          <div className="mt-4 grid gap-3">
            {records.map((r) => {
              const m = byRecord(r.id);
              return (
                <div key={r.id} className="rounded-lg border bg-background p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{r.id}</span>
                    <span className="text-xs text-muted-foreground">{r.type} · {r.sequence.length} bp</span>
                    {r.valid
                      ? <span className={`ml-auto rounded-full border px-2 py-0.5 text-xs ${profileStyle[profileOf(m)]}`}>{profileOf(m)}</span>
                      : <span className="ml-auto rounded-full border border-destructive/40 px-2 py-0.5 text-xs text-destructive">Invalid: {r.invalidChars.join(" ") || "empty"}</span>}
                  </div>
                  <SequenceView seq={r.sequence} matches={m} />
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">Ranked results</h2>
            <div className="ml-auto flex gap-1 rounded-lg border p-1">
              {(["All", "Exact", "Approximate"] as const).map((t) => (
                <button key={t} onClick={() => setTypeFilter(t)} className={`rounded-md px-3 py-1 text-xs ${typeFilter === t ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>{t}</button>
              ))}
            </div>
            <button onClick={download} disabled={!shown.length} className="rounded-lg border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50">Download CSV</button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>{["Sequence ID", "Start", "End", "Matched region", "Mismatches", "Type", "Score"].map((h) => <th key={h} className="border-b px-3 py-2 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {shown.map((m, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-3 py-2 font-mono">{m.recordId}</td>
                    <td className="px-3 py-2 font-mono">{m.start}</td>
                    <td className="px-3 py-2 font-mono">{m.end}</td>
                    <td className="px-3 py-2 font-mono"><Diff matched={m.matched} target={run.target.toUpperCase()} /></td>
                    <td className="px-3 py-2 font-mono">{m.mismatches}</td>
                    <td className="px-3 py-2"><span className={m.type === "Exact" ? "text-primary" : "text-accent"}>{m.type}</span></td>
                    <td className="px-3 py-2 font-mono">{m.score}%</td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">No matches found. Try allowing more mismatches.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        </>)}
      </main>
    </div>
  );
}

const STEPS = ["Sequences", "Search", "Results"];
function Steps({ step, onGo }: { step: number; onGo: (n: number) => void }) {
  return (
    <nav className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-8">
      <button onClick={() => onGo(0)} className="mr-4 font-bold">Gene Signature Search</button>
      {STEPS.map((l, i) => (
        <span key={l} className={`rounded-full border px-3 py-1 text-xs ${step === i + 1 ? "border-primary bg-primary text-primary-foreground" : step > i + 1 ? "border-primary/50 text-primary" : "text-muted-foreground"}`}>{i + 1}. {l}</span>
      ))}
    </nav>
  );
}

function SequenceView({ seq, matches }: { seq: string; matches: Match[] }) {
  const mark = new Array<"" | "Exact" | "Approximate">(seq.length).fill("");
  for (const m of matches) for (let i = m.start - 1; i < m.end; i++) if (mark[i] !== "Exact") mark[i] = m.type;
  return (
    <p className="break-all font-mono text-xs leading-6">
      {seq.split("").map((c, i) => (
        <span key={i} className={mark[i] === "Exact" ? "bg-primary text-primary-foreground" : mark[i] === "Approximate" ? "bg-accent/70 text-accent-foreground" : "text-muted-foreground"}>{c}</span>
      ))}
    </p>
  );
}

function Diff({ matched, target }: { matched: string; target: string }) {
  return <>{matched.split("").map((c, i) => <span key={i} className={c === target[i] ? "" : "text-destructive font-bold underline"}>{c}</span>)}</>;
}
