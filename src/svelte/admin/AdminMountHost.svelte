<script lang="ts">
  import AdminShell from "./AdminShell.svelte";
  import type { AdminShellProps } from "./types";

  interface Props {
    initial: AdminShellProps;
  }

  let { initial }: Props = $props();
  let overrides = $state<Partial<AdminShellProps>>({});
  const merged = $derived<AdminShellProps>({ ...initial, ...overrides });

  export function update(patch: Partial<AdminShellProps>): void {
    overrides = { ...overrides, ...patch };
  }
</script>

<AdminShell {...merged} />
