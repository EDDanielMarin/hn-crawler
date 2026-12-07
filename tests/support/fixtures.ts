import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FIXTURES_DIR = fileURLToPath(new URL("../fixtures/", import.meta.url));

export const REAL_FRONT_PAGE = "hn-frontpage-2026-12-06.html";
export const EDGE_CASES = "hn-edge-cases.html";

export function readFixture(name: string): string {
  return readFileSync(`${FIXTURES_DIR}${name}`, "utf8");
}
