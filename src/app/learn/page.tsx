import type { Metadata } from "next";
import Link from "next/link";
import { CONCEPTS } from "@/content/concepts";
import { MISSIONS } from "@/content/missions";

export const metadata: Metadata = { title: "Learn · SliceGuard Lab" };

export default function LearnPage() {
  return (
    <main className="shell stack">
      <h1>Learn</h1>
      <p className="tagline">One short card for each idea the missions use.</p>
      {CONCEPTS.map((c) => {
        const used = MISSIONS.filter((m) => m.concepts.includes(c.id));
        return (
          <section key={c.id} id={c.id} className="panel stack">
            <h2>{c.title}</h2>
            <p>{c.body}</p>
            <p className="small muted">
              Used in:{" "}
              {used.map((m, i) => (
                <span key={m.id}>{i > 0 && ", "}<Link href={`/missions/${m.id}`}>{m.id.toUpperCase()} {m.title}</Link></span>
              ))}
            </p>
          </section>
        );
      })}
      <section className="panel stack">
        <h2>Prior work</h2>
        <ul>
          <li>Mirsky, Mahler, Shelef, Elovici. <em>CT-GAN: Malicious Tampering of 3D Medical Imagery using Deep Learning.</em> USENIX Security 2019.</li>
          <li>Clusmann et al. Prompt injection attacks on vision language models in oncology. <em>Nature Communications</em>, 2025.</li>
          <li>Cylera Labs. Research on malware hidden in the DICOM preamble (&quot;PE/DICOM&quot; polyglot files), 2019.</li>
        </ul>
      </section>
    </main>
  );
}
