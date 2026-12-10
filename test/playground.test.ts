import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SECTION_ROW_BAGS, type SectionRowBag } from "../src/settings-panel/model";
import { lintSettingsSchema } from "../src/settings-panel/schema-lint";
import type { PlayerController } from "../src/settings-panel/types";
import { KIT_ROW_CARDS } from "../playground/kit-catalog";
import { DEFAULTS, P } from "../playground/params";
import { EASING_TARGETS, SPRING_TARGETS, groups } from "../playground/schema";

const root = decodeURIComponent(new URL("..", import.meta.url).pathname);

describe("playground schema & kit coverage", () => {
  it("passes the full schema lint", () => {
    expect(
      lintSettingsSchema({
        groups,
        players: [{ ...P.reel, controller: {} as PlayerController }],
        defaultSettings: DEFAULTS,
        defaultOpenSections: ["stage", "card", "title", "bars"],
        easingTargets: EASING_TARGETS,
        springTargets: SPRING_TARGETS,
        params: P,
      }),
    ).toEqual([]);
  });

  it("covers every row bag defined in SECTION_ROW_BAGS on /", () => {
    const present = new Set<SectionRowBag>();
    for (const group of groups) {
      for (const section of group.sections) {
        for (const bag of SECTION_ROW_BAGS) {
          const rows = section[bag];
          if (Array.isArray(rows) && rows.length > 0) present.add(bag);
        }
      }
    }
    const missing = SECTION_ROW_BAGS.filter((bag) => !present.has(bag));
    expect(missing).toEqual([]);
  });

  it("maps and renders every row bag on /kit", () => {
    const kitSource = readFileSync(join(root, "playground/kit.tsx"), "utf8");
    const missingCards: string[] = [];
    for (const bag of SECTION_ROW_BAGS) {
      const cardName = KIT_ROW_CARDS[bag];
      if (!cardName || !kitSource.includes(`<Card name="${cardName}">`)) {
        missingCards.push(`${bag} -> ${cardName ?? "(unmapped)"}`);
      }
    }
    expect(missingCards).toEqual([]);
  });
});
