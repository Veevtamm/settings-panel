<script lang="ts">
  import SettingsPanel from "./SettingsPanel.svelte";
  import type { SvelteSettingsPanelProps } from "./types";

  type AnyProps = SvelteSettingsPanelProps<Record<string, unknown>>;

  interface Props {
    initial: AnyProps;
  }

  let { initial }: Props = $props();
  let overrides = $state<Partial<AnyProps>>({});
  const merged = $derived<AnyProps>({ ...initial, ...overrides });

  export function update(patch: Partial<AnyProps>): void {
    overrides = { ...overrides, ...patch };
  }
</script>

<SettingsPanel {...merged} />
