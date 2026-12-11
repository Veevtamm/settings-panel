<script lang="ts">
  import { getPrefersReducedMotion, subscribeReducedMotion } from "../../core";
  import { switchTrackClass } from "./tokens";

  interface Props {
    checked: boolean;
    onChange?: (next: boolean) => void;
    ariaLabel?: string;
    disabled?: boolean;
  }

  let { checked, onChange, ariaLabel, disabled = false }: Props = $props();

  let reduce = $state(getPrefersReducedMotion());

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  const thumbMotion = $derived(
    reduce ? "" : "transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );
</script>

<button
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={ariaLabel}
  {disabled}
  onclick={() => onChange?.(!checked)}
  class={`${switchTrackClass(checked)} shrink-0`}
>
  <span
    aria-hidden="true"
    class={`absolute top-0 left-0 size-6 rounded bg-black inset-ring inset-ring-white motion-reduce:transition-none ${checked ? "translate-x-6" : "translate-x-0"} ${thumbMotion}`}
  ></span>
</button>
