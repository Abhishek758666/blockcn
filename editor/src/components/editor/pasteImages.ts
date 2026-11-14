import type { EditorView } from "@tiptap/pm/view";
import { Fragment, Slice } from "@tiptap/pm/model";

export type PasteImagesAs = "upload" | "dataUrl" | "objectUrl";

const DEFAULT_DATA_URL_MAX = 1_000_000;

export function splitPastedImages(files: readonly File[], mode: PasteImagesAs | undefined) {
  if (!mode || mode === "upload") return { images: [] as File[], rest: [...files] };
  return {
    images: files.filter((file) => file.type.startsWith("image/")),
    rest: files.filter((file) => !file.type.startsWith("image/")),
  };
}

function insertSources(view: EditorView, sources: string[]) {
  const type = view.state.schema.nodes.image;
  if (!type || !sources.length) return;
  const nodes = sources.map((src) => type.create({ src }));
  const tr = view.state.tr.replaceSelection(new Slice(Fragment.from(nodes), 0, 0));
  view.dispatch(tr.scrollIntoView());
}

export function insertObjectUrlImages(view: EditorView, files: readonly File[]) {
  insertSources(view, files.map((file) => URL.createObjectURL(file)));
}

export function insertDataUrlImages(view: EditorView, files: readonly File[], maxBytes = DEFAULT_DATA_URL_MAX): Promise<void> {
  const accepted = files.filter((file) => file.size <= maxBytes);
  return Promise.all(accepted.map(readDataUrl)).then((sources) => {
    if (view.isDestroyed) return;
    insertSources(view, sources.filter((src): src is string => src != null));
  });
}

function readDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      resolve(result?.startsWith("data:image/") ? result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export { DEFAULT_DATA_URL_MAX };
