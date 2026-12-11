import { mount, unmount } from "svelte";
import MountHost from "./panel/MountHost.svelte";
import type { SvelteSettingsPanelProps } from "./panel/types";

export type MountedSettingsPanel<TSettings extends Record<string, unknown>> = {
  update: (patch: Partial<SvelteSettingsPanelProps<TSettings>>) => void;
  destroy: () => void;
};

type AnyProps = SvelteSettingsPanelProps<Record<string, unknown>>;
type MountHostExports = {
  update: (patch: Partial<AnyProps>) => void;
};

export function mountSettingsPanel<TSettings extends Record<string, unknown>>(
  target: HTMLElement,
  props: SvelteSettingsPanelProps<TSettings>,
): MountedSettingsPanel<TSettings> {
  const instance = mount(MountHost, {
    target,
    props: {
      initial: props as unknown as AnyProps,
    },
  }) as unknown as MountHostExports;

  return {
    update(patch) {
      instance.update(patch as unknown as Partial<AnyProps>);
    },
    destroy() {
      void unmount(instance as unknown as Record<string, unknown>);
    },
  };
}
