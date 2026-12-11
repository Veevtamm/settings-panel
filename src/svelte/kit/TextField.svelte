<script lang="ts">
  import type { Snippet } from "svelte";
  import { getPrefersReducedMotion, subscribeReducedMotion } from "../../core";
  import { rowLabelClass } from "./tokens";

  const inkClass = "text-[14px] leading-4 text-white outline-none placeholder:text-white/50";

  interface Props {
    label?: string;
    value?: string;
    onChange?: (next: string) => void;
    rows?: number;
    placeholder?: string;
    ariaLabel?: string;
    caption?: boolean;
    plain?: boolean;
    changed?: boolean;
    onReset?: () => void;
    locale?: "ru" | "en";
    aside?: Snippet;
  }

  let {
    label,
    value = "",
    onChange,
    rows = 3,
    placeholder,
    ariaLabel,
    caption = true,
    plain = false,
    changed = false,
    onReset,
    locale = "ru",
    aside,
  }: Props = $props();

  let rootEl = $state<HTMLDivElement | null>(null);
  let labelEl = $state<HTMLSpanElement | null>(null);
  let asideEl = $state<HTMLSpanElement | null>(null);
  let probeEl = $state<HTMLSpanElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  let textareaEl = $state<HTMLTextAreaElement | null>(null);
  let overflowExpanded = $state(false);
  let restoreFocus = false;
  let fadeTop = $state(false);
  let fadeBottom = $state(false);
  let reduce = $state(getPrefersReducedMotion());

  const showCaption = $derived(Boolean(caption && label));
  const multiline = $derived(rows > 1 || value.includes("\n") || overflowExpanded);
  const shellClass = $derived(plain ? "" : "rounded-lg bg-black");
  const resolvedAriaLabel = $derived(ariaLabel ?? label ?? placeholder);
  const canReset = $derived(changed && Boolean(onReset));
  const resetAriaLabel = $derived(
    label ? (locale === "en" ? `Reset ${label}` : `Вернуть ${label}`) : undefined,
  );
  const dotMotionClass = $derived(
    reduce ? "" : "transition-[width,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );
  const fadeMask = $derived(
    fadeTop || fadeBottom
      ? `linear-gradient(to bottom, ${fadeTop ? "transparent" : "black"} 0, black 12px, black calc(100% - 16px), ${fadeBottom ? "transparent" : "black"} 100%)`
      : undefined,
  );

  function valueSlot(root: HTMLElement): number {
    const gaps = (labelEl ? 8 : 0) + (asideEl ? 8 : 0);
    return root.clientWidth - 8 - (labelEl?.offsetWidth ?? 0) - (asideEl?.offsetWidth ?? 0) - gaps;
  }

  function syncFade() {
    const el = textareaEl;
    if (!el) return;
    fadeTop = el.scrollTop > 1;
    fadeBottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  }

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    if (rows > 1) {
      overflowExpanded = false;
      return;
    }
    void value;
    void label;
    void changed;
    const root = rootEl;
    const probe = probeEl;
    if (!root || !probe) return;

    const measure = () => {
      const next = value.length > 0 && probe.offsetWidth > valueSlot(root);
      const active = inputEl ?? textareaEl;
      if (next !== overflowExpanded && active && document.activeElement === active) {
        restoreFocus = true;
      }
      overflowExpanded = next;
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  });

  $effect(() => {
    void multiline;
    if (!restoreFocus) return;
    restoreFocus = false;
    const target = multiline ? textareaEl : inputEl;
    if (!target) return;
    target.focus();
    const end = target.value.length;
    target.setSelectionRange(end, end);
  });

  $effect(() => {
    if (!multiline) return;
    void value;
    void rows;
    const el = textareaEl;
    if (!el) return;
    syncFade();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncFade);
    observer.observe(el);
    return () => observer.disconnect();
  });
</script>

{#if !multiline}
  <div
    bind:this={rootEl}
    class={`group/row relative flex h-8 w-full items-center gap-2 px-1 text-[14px] leading-none text-white ${shellClass}`}
  >
    <span aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden">
      <span
        bind:this={probeEl}
        class={`absolute top-0 left-0 whitespace-nowrap opacity-0 ${inkClass}`}
      >
        {value}
      </span>
    </span>

    {#if showCaption && label}
      <span bind:this={labelEl} class="flex shrink-0">
        {#if onReset}
          <button
            type="button"
            data-no-press=""
            disabled={!canReset}
            aria-label={canReset ? resetAriaLabel : undefined}
            tabindex={canReset ? 0 : -1}
            onclick={(event) => {
              if (!canReset) return;
              event.stopPropagation();
              onReset();
            }}
            class={`group/reset relative flex min-w-0 items-center bg-transparent p-0 text-left text-inherit ${canReset ? "z-20 h-8 cursor-pointer" : "cursor-default"}`}
          >
            <span
              class={`flex shrink-0 overflow-hidden ${dotMotionClass}`}
              style:width={canReset ? "16px" : "0px"}
              style:opacity={canReset ? 1 : 0}
            >
              <span class="flex h-8 w-4 shrink-0 items-center pl-1 pr-2">
                <i
                  class="size-1 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/reset:scale-150 motion-reduce:transition-none"
                ></i>
              </span>
            </span>
            <span class={rowLabelClass}>{label}</span>
          </button>
        {:else}
          <span class={rowLabelClass}>{label}</span>
        {/if}
      </span>
    {/if}

    <input
      bind:this={inputEl}
      type="text"
      {value}
      {placeholder}
      aria-label={resolvedAriaLabel}
      spellcheck="false"
      autocomplete="off"
      oninput={(event) => onChange?.(event.currentTarget.value)}
      class={`min-w-0 bg-transparent ${showCaption ? "ml-auto max-w-full text-right [field-sizing:content]" : "w-full text-left"} ${value ? "decoration-1 underline-offset-[3px] focus:underline fine-hover:hover:underline" : ""} ${inkClass}`}
    />

    {#if aside}
      <span bind:this={asideEl} class="shrink-0">
        {@render aside()}
      </span>
    {/if}
  </div>
{:else}
  <div bind:this={rootEl} class={`relative w-full text-white ${shellClass}`}>
    <span aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden">
      <span
        bind:this={probeEl}
        class={`absolute top-0 left-0 whitespace-nowrap opacity-0 ${inkClass}`}
      >
        {value}
      </span>
    </span>

    {#if showCaption || aside}
      <div class="group/row flex h-8 items-center justify-between gap-2 px-1 text-[14px] leading-none">
        {#if showCaption && label}
          <span bind:this={labelEl} class="flex shrink-0">
            {#if onReset}
              <button
                type="button"
                data-no-press=""
                disabled={!canReset}
                aria-label={canReset ? resetAriaLabel : undefined}
                tabindex={canReset ? 0 : -1}
                onclick={(event) => {
                  if (!canReset) return;
                  event.stopPropagation();
                  onReset();
                }}
                class={`group/reset relative flex min-w-0 items-center bg-transparent p-0 text-left text-inherit ${canReset ? "z-20 h-8 cursor-pointer" : "cursor-default"}`}
              >
                <span
                  class={`flex shrink-0 overflow-hidden ${dotMotionClass}`}
                  style:width={canReset ? "16px" : "0px"}
                  style:opacity={canReset ? 1 : 0}
                >
                  <span class="flex h-8 w-4 shrink-0 items-center pl-1 pr-2">
                    <i
                      class="size-1 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/reset:scale-150 motion-reduce:transition-none"
                    ></i>
                  </span>
                </span>
                <span class={rowLabelClass}>{label}</span>
              </button>
            {:else}
              <span class={rowLabelClass}>{label}</span>
            {/if}
          </span>
        {/if}

        {#if aside}
          <span bind:this={asideEl} class="shrink-0">
            {@render aside()}
          </span>
        {/if}
      </div>
    {/if}

    <textarea
      bind:this={textareaEl}
      {value}
      rows={Math.max(rows, 2)}
      {placeholder}
      aria-label={resolvedAriaLabel}
      spellcheck="false"
      oninput={(event) => onChange?.(event.currentTarget.value)}
      onscroll={syncFade}
      style:mask-image={fadeMask}
      style:-webkit-mask-image={fadeMask}
      class={`block min-h-[72px] w-full resize-y overflow-y-auto bg-transparent px-1 pt-1 pb-2 text-pretty [scrollbar-width:none] [&::-webkit-resizer]:opacity-0 [&::-webkit-scrollbar]:hidden ${inkClass}`}
    ></textarea>

    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      class="pointer-events-none absolute right-1.5 bottom-1.5 size-3 text-white/75"
    >
      <path
        d="M10.5 7.5 7.5 10.5M10.5 4.5 4.5 10.5"
        fill="none"
        stroke="currentColor"
        stroke-width="1"
        stroke-linecap="round"
      />
    </svg>
  </div>
{/if}
