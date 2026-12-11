import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(".");
const entry = path.join(root, "src/core/index.ts");

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;

function resolveLocalModule(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const base = path.resolve(path.dirname(fromFile), specifier);
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

describe("core purity (framework-agnostic)", () => {
  it("contains zero React or TSX imports anywhere in the core module graph", () => {
    const visited = new Set<string>();
    const queue = [entry];
    const violations: string[] = [];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);

      if (current.endsWith(".tsx")) {
        violations.push(`${path.relative(root, current)}: TSX module in core`);
        continue;
      }

      const source = readFileSync(current, "utf8");
      for (const match of source.matchAll(IMPORT_RE)) {
        const spec = match[1];
        if (
          spec === "react" ||
          spec === "react-dom" ||
          spec.startsWith("react/") ||
          spec.startsWith("react-dom/")
        ) {
          violations.push(
            `${path.relative(root, current)}: imports "${spec}"`,
          );
          continue;
        }
        const resolved = resolveLocalModule(current, spec);
        if (resolved) queue.push(resolved);
      }
    }

    expect(visited.size).toBeGreaterThan(25);
    expect(violations).toEqual([]);
  });
});
