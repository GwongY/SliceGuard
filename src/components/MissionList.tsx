"use client";

import Link from "next/link";
import { MISSIONS } from "@/content/missions";
import { useProgress } from "@/lib/useProgress";

export default function MissionList() {
  const done = useProgress().completed;
  return (
    <>
      <p className="muted" data-testid="progress">{done.length} of {MISSIONS.length} missions complete (saved in this browser only).</p>
      <ol className="stack" style={{ listStyle: "none", padding: 0 }}>
        {MISSIONS.map((m, i) => (
          <li key={m.id} className="panel row" style={{ justifyContent: "space-between" }}>
            <div>
              <h2><Link href={`/missions/${m.id}`}>{i + 1}. {m.title}</Link></h2>
              <p className="small muted" style={{ margin: 0 }}>{m.concepts.join(" · ")}</p>
            </div>
            {done.includes(m.id) ? <span className="badge">done</span> : <Link className="button" href={`/missions/${m.id}`}>Start</Link>}
          </li>
        ))}
      </ol>
    </>
  );
}
