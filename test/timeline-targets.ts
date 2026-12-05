import type { TimelineTarget } from "../src/settings-panel/types";
import type { SettingsTimelineTargetsProps } from "../src/settings-panel/timeline";

type Home = { introMs: number };
type Works = { sheetMs: number };

function dock(props: SettingsTimelineTargetsProps) {
  return props.targets.length;
}

export function mixedTimeline(
  home: TimelineTarget<Home>,
  works: TimelineTarget<Works>,
) {
  return dock({ targets: [home, works] });
}
