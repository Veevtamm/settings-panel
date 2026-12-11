<script lang="ts">
  import {
    EASE_OUT,
    SECTION_MS,
    SETTING_ANCHORS,
    SETTING_X_ANCHORS,
    getPrefersReducedMotion,
    subscribeReducedMotion,
    type SettingAnchor,
    type SettingXAnchor,
  } from "../../core";

  type Props =
    | {
        mode?: "3x3";
        value: SettingAnchor;
        onChange?: (next: SettingAnchor) => void;
      }
    | {
        mode: "1x3";
        value: SettingXAnchor;
        onChange?: (next: SettingXAnchor) => void;
      };

  let props: Props = $props();

  const ANCHOR_GLYPH: Record<SettingAnchor, [number, number, string]> = {
    "top left": [1, 1, "M1 0h8q1 0 1 1v4q0 1-1 1H7q-1 0-1 1v2q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    top: [1, 1, "M1 0h8q1 0 1 1v4q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    "top right": [1, 1, "M1 0h8q1 0 1 1v8q0 1-1 1H5q-1 0-1-1V7q0-1-1-1H1q-1 0-1-1V1q0-1 1-1Z"],
    left: [1, 1, "M1 0h4q1 0 1 1v8q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    center: [3, 3, "M1 0h4q1 0 1 1v4q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    right: [5, 1, "M1 0h4q1 0 1 1v8q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    "bottom left": [1, 1, "M1 0h4q1 0 1 1v2q0 1 1 1h2q1 0 1 1v4q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    bottom: [1, 5, "M1 0h8q1 0 1 1v4q0 1-1 1H1q-1 0-1-1V1q0-1 1-1Z"],
    "bottom right": [1, 1, "M5 0h4q1 0 1 1v8q0 1-1 1H1q-1 0-1-1V5q0-1 1-1h2q1 0 1-1V1q0-1 1-1Z"],
  };

  let reduce = $state(getPrefersReducedMotion());

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  const isX = $derived(props.mode === "1x3");
  const anchors = $derived<readonly SettingAnchor[]>(
    isX ? SETTING_X_ANCHORS : SETTING_ANCHORS,
  );
  const activeIndex = $derived(Math.max(0, anchors.indexOf(props.value)));
  const thumbStyle = $derived(
    `transform: translate(${(activeIndex % 3) * 100}%, ${Math.floor(activeIndex / 3) * 100}%);${
      reduce ? "" : ` transition: transform ${SECTION_MS}ms ${EASE_OUT};`
    }`,
  );

  function selectAnchor(anchor: SettingAnchor) {
    if (props.mode === "1x3") {
      props.onChange?.(anchor as SettingXAnchor);
    } else {
      props.onChange?.(anchor);
    }
  }
</script>

<span
  class={`relative grid shrink-0 grid-cols-3 overflow-hidden rounded inset-ring inset-ring-white ${isX ? "h-6 w-[72px]" : "h-[72px] w-full"}`}
>
  <span
    aria-hidden="true"
    class={`pointer-events-none absolute top-0 left-0 h-6 w-1/3 bg-white motion-reduce:transition-none ${isX ? "" : "rounded"}`}
    style={thumbStyle}
  ></span>

  {#each anchors as anchor (anchor)}
    {@const selected = anchor === props.value}
    {@const [x, y, d] = ANCHOR_GLYPH[anchor]}
    <button
      type="button"
      aria-label={anchor}
      aria-pressed={selected}
      onclick={() => selectAnchor(anchor)}
      class={`group/pick relative z-10 flex h-6 items-center justify-center ${selected ? "text-black" : "text-white"}`}
    >
      <svg
        viewBox="0 0 12 12"
        aria-hidden="true"
        class={`size-3 ${selected ? "" : "opacity-50 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/pick:opacity-100 motion-reduce:transition-none"}`}
      >
        <path {d} transform={`translate(${x} ${y})`} fill="currentColor" />
      </svg>
    </button>
  {/each}

  {#if !isX}
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-20 rounded border border-white"
    ></span>
  {/if}
</span>
