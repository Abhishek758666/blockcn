import type { Editor, JSONContent } from "@tiptap/core";
import { useAutosave } from "@/components/editor/useAutosave";

/**
 * `useAutosave` debounces, flushes on hide/unmount, and retries a failed save.
 * Point `save` at Postgres, Supabase, or S3. This one PUTs the JSON to your API.
 */
export function useDocumentSave(editor: Editor | null, id: string) {
  return useAutosave(editor, async (json: JSONContent) => {
    const response = await fetch(`/api/docs/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(json),
    });
    if (!response.ok) throw new Error(`Save failed (${response.status})`);
  });
}
