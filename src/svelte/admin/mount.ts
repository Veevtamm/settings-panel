import { mount, unmount } from "svelte";
import AdminMountHost from "./AdminMountHost.svelte";
import type { AdminShellProps } from "./types";

export interface MountedAdminShell {
  update(nextProps: Partial<AdminShellProps>): void;
  destroy(): void;
}

export function mountAdminShell(
  target: HTMLElement,
  props: AdminShellProps,
): MountedAdminShell {
  const host = mount(AdminMountHost, {
    target,
    props: { initial: props },
  }) as { update: (patch: Partial<AdminShellProps>) => void };

  let destroyed = false;

  return {
    update(nextProps) {
      if (destroyed) return;
      host.update(nextProps);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      void unmount(host);
    },
  };
}
