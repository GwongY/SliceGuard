import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MissionPlayer from "@/components/MissionPlayer";
import { MISSIONS } from "@/content/missions";

export const dynamicParams = false;

export function generateStaticParams() {
  return MISSIONS.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const mission = MISSIONS.find((m) => m.id === id);
  return { title: mission ? `${mission.title} · SliceGuard Lab` : "SliceGuard Lab" };
}

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mission = MISSIONS.find((m) => m.id === id);
  if (!mission) notFound();
  return <MissionPlayer mission={mission} />;
}
