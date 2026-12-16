import type { Metadata } from "next";
import MissionList from "@/components/MissionList";

export const metadata: Metadata = { title: "Missions · SliceGuard Lab" };

export default function MissionsPage() {
  return (
    <main className="shell stack">
      <h1>Missions</h1>
      <p className="tagline">Ten short missions. Play them in order, or jump to any of them.</p>
      <MissionList />
    </main>
  );
}
