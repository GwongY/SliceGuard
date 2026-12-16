// Test helper (not a test file): reads repo files from the project root, where `npm test` runs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function readRepoFile(relativePath: string): Uint8Array {
  return new Uint8Array(readFileSync(resolve(process.cwd(), relativePath)));
}

export const fixture = (name: string) => readRepoFile(`test/fixtures/${name}`);
export const mission = (id: string) => readRepoFile(`public/samples/missions/${id}.dcm`);
