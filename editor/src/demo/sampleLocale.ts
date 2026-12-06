import type { PartialMessages } from "@/editor-core/i18n/messages";
import type { DemoLang } from "@/demo/params";

/**
 * Short samples so the language menu changes visible editor strings.
 * English uses the built-in catalog.
 */
const samples: Record<Exclude<DemoLang, "en">, PartialMessages> = {
  de: {
    editor: { label: "Texteditor" },
    placeholder: { paragraph: "„/“ für Befehle…", heading: "Überschrift" },
    toolbar: { label: "Formatierung", bold: "Fett", italic: "Kursiv", underline: "Unterstrichen", strike: "Durchgestrichen" },
    suggestions: { editing: "Bearbeiten", suggesting: "Vorschlagen", viewing: "Ansehen" },
  },
  es: {
    editor: { label: "Editor de texto" },
    placeholder: { paragraph: "“/” para comandos…", heading: "Título" },
    toolbar: { label: "Formato", bold: "Negrita", italic: "Cursiva", underline: "Subrayado", strike: "Tachado" },
    suggestions: { editing: "Edición", suggesting: "Sugerencias", viewing: "Lectura" },
  },
  fr: {
    editor: { label: "Éditeur de texte" },
    placeholder: { paragraph: "« / » pour les commandes…", heading: "Titre" },
    toolbar: { label: "Mise en forme", bold: "Gras", italic: "Italique", underline: "Souligné", strike: "Barré" },
    suggestions: { editing: "Édition", suggesting: "Suggestions", viewing: "Lecture" },
  },
  pt: {
    editor: { label: "Editor de texto" },
    placeholder: { paragraph: "“/” para comandos…", heading: "Título" },
    toolbar: { label: "Formatação", bold: "Negrito", italic: "Itálico", underline: "Sublinhado", strike: "Riscado" },
    suggestions: { editing: "Edição", suggesting: "Sugestões", viewing: "Leitura" },
  },
  it: {
    editor: { label: "Editor di testo" },
    placeholder: { paragraph: "“/” per i comandi…", heading: "Titolo" },
    toolbar: { label: "Formato", bold: "Grassetto", italic: "Corsivo", underline: "Sottolineato", strike: "Barrato" },
    suggestions: { editing: "Modifica", suggesting: "Suggerimenti", viewing: "Lettura" },
  },
  nl: {
    editor: { label: "Teksteditor" },
    placeholder: { paragraph: "“/” voor opdrachten…", heading: "Kop" },
    toolbar: { label: "Opmaak", bold: "Vet", italic: "Cursief", underline: "Onderstreept", strike: "Doorgestreept" },
    suggestions: { editing: "Bewerken", suggesting: "Voorstellen", viewing: "Bekijken" },
  },
  hi: {
    editor: { label: "लेख संपादक" },
    placeholder: { paragraph: "कमांड के लिए “/”…", heading: "शीर्षक" },
    toolbar: { label: "स्वरूप", bold: "मोटा", italic: "तिरछा", underline: "रेखांकित", strike: "काटा हुआ" },
    suggestions: { editing: "संपादन", suggesting: "सुझाव", viewing: "देखना" },
  },
  ar: {
    editor: { label: "محرر النص" },
    placeholder: { paragraph: "اكتب / للأوامر…", heading: "عنوان" },
    toolbar: { label: "التنسيق", bold: "عريض", italic: "مائل", underline: "تحته خط", strike: "يتوسطه خط" },
    suggestions: { editing: "تحرير", suggesting: "اقتراح", viewing: "عرض" },
  },
  ja: {
    editor: { label: "テキストエディタ" },
    placeholder: { paragraph: "「/」でコマンド…", heading: "見出し" },
    toolbar: { label: "書式", bold: "太字", italic: "斜体", underline: "下線", strike: "取り消し線" },
    suggestions: { editing: "編集", suggesting: "提案", viewing: "閲覧" },
  },
  zh: {
    editor: { label: "文本编辑器" },
    placeholder: { paragraph: "输入 / 打开命令…", heading: "标题" },
    toolbar: { label: "格式", bold: "粗体", italic: "斜体", underline: "下划线", strike: "删除线" },
    suggestions: { editing: "编辑", suggesting: "建议", viewing: "查看" },
  },
  ko: {
    editor: { label: "텍스트 편집기" },
    placeholder: { paragraph: "명령은 / …", heading: "제목" },
    toolbar: { label: "서식", bold: "굵게", italic: "기울임", underline: "밑줄", strike: "취소선" },
    suggestions: { editing: "편집", suggesting: "제안", viewing: "보기" },
  },
};

/** A short German sample so the locale toggle changes visible editor strings. */
export const sampleLocale = samples.de;

export function localeFor(lang: DemoLang | undefined): PartialMessages | undefined {
  if (!lang || lang === "en") return undefined;
  return samples[lang];
}
