import {
  mountBlockcnEditor,
  type MountBlockcnEditorOptions,
  type MountedEditor,
} from "../../editor/src/editor-vanilla/mount";

/**
 * Vue 3 setup for the vanilla editor. Not shipped and not a registry item.
 * Pass Vue's `onMounted` and `onBeforeUnmount` so this file does not depend
 * on the `vue` package:
 *
 * ```ts
 * const host = ref<HTMLElement | null>(null);
 * const editor = useBlockcnEditor({ onMounted, onBeforeUnmount });
 * onMounted(() => editor.attach(host.value));
 * ```
 */
export function useBlockcnEditor(
  vue: {
    onMounted: (hook: () => void) => void;
    onBeforeUnmount: (hook: () => void) => void;
  },
  options?: MountBlockcnEditorOptions,
) {
  let mounted: MountedEditor | null = null;
  let host: HTMLElement | null = null;
  let ready = false;
  vue.onMounted(() => {
    ready = true;
    if (host && !mounted) mounted = mountBlockcnEditor(host, options);
  });
  vue.onBeforeUnmount(() => {
    mounted?.destroy();
    mounted = null;
  });
  return {
    attach(element: HTMLElement | null) {
      host = element;
      if (ready && element && !mounted) mounted = mountBlockcnEditor(element, options);
    },
    get editor() {
      return mounted?.editor ?? null;
    },
  };
}
