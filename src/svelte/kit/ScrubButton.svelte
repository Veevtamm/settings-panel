<script lang="ts">
  import PanelIcon from "./PanelIcon.svelte";

  interface Props {
    open: boolean;
    range?: boolean;
    label: string;
    onclick: () => void;
  }

  let { open, range = false, label, onclick }: Props = $props();
</script>

<button
  type="button"
  aria-label={label}
  aria-expanded={open}
  {onclick}
  class={`flex size-6 items-center justify-center rounded motion-reduce:transition-none transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
    open
      ? "bg-white text-black"
      : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
  }`}
>
  <PanelIcon name={range ? "scrub-range" : "scrub"} class="size-4" />
</button>
