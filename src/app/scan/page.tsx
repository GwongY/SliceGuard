import type { Metadata } from "next";
import ScanTool from "@/components/ScanTool";

export const metadata: Metadata = { title: "Scan a file · SliceGuard Lab" };

export default function ScanPage() {
  return (
    <main className="shell stack">
      <h1>Scan your own file</h1>
      <p className="tagline">Check a DICOM file&apos;s pixels, header and preamble for hidden content.</p>
      <ScanTool />
      <p className="small muted">
        No sample handy? Download <a href="/samples/missions/m03.dcm" download>m03.dcm</a> (hidden text in the air) or{" "}
        <a href="/samples/missions/m06.dcm" download>m06.dcm</a> (hidden header instruction) and drop it above.
      </p>
    </main>
  );
}
