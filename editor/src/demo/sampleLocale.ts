import type { PartialMessages } from "@/editor-core/i18n/messages";

/** A short German sample so the locale toggle changes visible editor strings. */
export const sampleLocale: PartialMessages = {
  editor: { label: "Texteditor" },
  placeholder: { paragraph: "„/“ für Befehle…", heading: "Überschrift" },
  toolbar: {
    label: "Formatierung",
    bold: "Fett",
    italic: "Kursiv",
    underline: "Unterstrichen",
    strike: "Durchgestrichen",
  },
};
