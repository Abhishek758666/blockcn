/**
 * Every user-facing string in the editor, in English. Pass a partial object
 * to `<Editor.Root messages={…}>` (deep-merged over these) to translate or
 * reword any of them. `{name}`-style placeholders are filled by `format`.
 *
 * Item lists (slash items, turn-into, AI actions, colors, emoji) are keyed by
 * the item's id, so addons can add their own keys; a missing key falls back
 * to the item's own English text.
 */
export const defaultMessages = {
  editor: {
    /** Accessible name of the editable area (unless `editorProps.attributes` gives one). */
    label: "Editor",
  },

  unknownBlock: {
    /** Shown in place of a block this version of the editor does not understand. */
    label: "Unsupported block",
  },

  placeholder: {
    paragraph: 'Type "/" for commands…',
    heading: "Heading",
  },

  slash: {
    noResults: "No matching blocks",
    /** Accessible name of the list of blocks. */
    listLabel: "Blocks",
    categories: {
      basic: "Basic",
      media: "Media",
      advanced: "Advanced",
      ai: "AI",
      recent: "Recently used",
    } as Record<string, string>,
    /** Translated keywords are searched along with the item's own (English) ones. */
    items: {
      paragraph: { label: "Paragraph", description: "Just start writing with plain text" },
      heading1: { label: "Heading 1", description: "Big section heading" },
      heading2: { label: "Heading 2", description: "Medium section heading" },
      heading3: { label: "Heading 3", description: "Small section heading" },
      heading4: { label: "Heading 4", description: "Smaller section heading" },
      heading5: { label: "Heading 5", description: "Small section heading" },
      heading6: { label: "Heading 6", description: "Smallest section heading" },
      bulletList: { label: "Bullet list", description: "Create a simple bullet list" },
      orderedList: { label: "Numbered list", description: "Create a list with numbering" },
      taskList: { label: "To-do list", description: "Track tasks with checkboxes" },
      blockquote: { label: "Quote", description: "Capture a quote or callout" },
      codeBlock: { label: "Code", description: "Capture a code snippet" },
      callout: { label: "Callout", description: "Highlight a note with an emoji" },
      toggle: { label: "Toggle", description: "A collapsible block" },
      horizontalRule: { label: "Separator", description: "Visually divide blocks" },
      image: { label: "Image", description: "Embed an image from a URL" },
      video: { label: "Video", description: "Embed a video from a URL" },
      audio: { label: "Audio", description: "Embed audio from a URL" },
      file: { label: "File", description: "Embed a file from a URL" },
      link: { label: "Link", description: "Embed a bookmark from a URL" },
      embed: { label: "Embed", description: "Embed a page from an allowed site" },
      gallery: { label: "Gallery", description: "A grid of images", keywords: ["gallery", "album", "photos"] },
      table: { label: "Table", description: "Insert a table" },
      excalidraw: { label: "Excalidraw", description: "Draw diagrams and wireframes" },
      columns: { label: "Columns", description: "Two to five resizable columns" },
      "columns-2": { label: "2 columns", description: "Create two columns of blocks" },
      "columns-3": { label: "3 columns", description: "Create three columns of blocks" },
      "columns-4": { label: "4 columns", description: "Create four columns of blocks" },
      "columns-5": { label: "5 columns", description: "Create five columns of blocks" },
      inlineMath: { label: "Inline math", description: "A KaTeX expression in the line" },
      blockMath: { label: "Math block", description: "A KaTeX block" },
      mention: { label: "Mention", description: "Mention someone with @" },
      emoji: { label: "Emoji", description: "Insert an emoji with :" },
      tocBlock: { label: "Table of contents", description: "A list of headings in this page" },
      footnote: { label: "Footnote", description: "A note at the end of the page" },
      pageLink: { label: "Page", description: "Link to another page" },
      "ask-ai": { label: "Ask AI", description: "Write, brainstorm, or continue with AI" },
    } as Record<string, { label?: string; description?: string; keywords?: string[] }>,
  },

  turnInto: {
    title: "Turn into",
    /** Labels by turn-into item id; core ids reuse `slash.items` when missing here. */
    items: {
      paragraph: "Paragraph",
      heading1: "Heading 1",
      heading2: "Heading 2",
      heading3: "Heading 3",
      bulletList: "Bullet list",
      orderedList: "Numbered list",
      taskList: "To-do list",
      blockquote: "Quote",
      codeBlock: "Code",
      callout: "Callout",
      toggle: "Toggle",
      columns: "Columns",
      blockMath: "Math block",
      mention: "Mention",
      tocBlock: "Table of contents",
    } as Record<string, string>,
  },

  sideMenu: {
    insertBelow: "Insert block below",
    openMenu: "Open block menu / drag to reorder",
    /** Accessible name of the block menu itself. */
    menu: "Block menu",
    duplicate: "Duplicate",
    moveUp: "Move up",
    moveDown: "Move down",
    color: "Color",
    copyLink: "Copy link to block",
    addSection: "Add as section",
    addSubsection: "Add as subsection",
    removeFromOutline: "Remove from outline",
    delete: "Delete",
  },

  toolbar: {
    label: "Formatting",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    strike: "Strikethrough",
    code: "Inline code",
    subscript: "Subscript",
    superscript: "Superscript",
    alignLeft: "Align left",
    alignCenter: "Align center",
    alignRight: "Align right",
    alignStart: "Align start",
    alignEnd: "Align end",
    textColor: "Text color",
    highlight: "Highlight",
    clearColor: "Clear color",
    clearHighlight: "Clear highlight",
    link: "Link",
    linkPlaceholder: "https://example.com",
    applyLink: "Apply",
    removeLink: "Remove link",
    clearFormatting: "Clear formatting",
    askAI: "Ask AI",
    comment: "Add comment",
  },

  colors: {
    default: "Default",
    gray: "Gray",
    brown: "Brown",
    orange: "Orange",
    yellow: "Yellow",
    green: "Green",
    blue: "Blue",
    purple: "Purple",
    pink: "Pink",
    red: "Red",
  } as Record<string, string>,

  media: {
    kinds: {
      image: { add: "Add an image", noun: "image", file: "an image", placeholder: "https://example.com/image.png" },
      video: {
        add: "Add a video",
        noun: "video",
        file: "a video",
        placeholder: "https://youtube.com/watch?v=… or video.mp4",
        hint: "Direct file, YouTube, or Vimeo.",
      },
      audio: { add: "Add audio", noun: "audio", file: "an audio file", placeholder: "https://example.com/audio.mp3" },
      file: { add: "Add a file", noun: "file", file: "a file", placeholder: "https://example.com/document.pdf" },
      link: { add: "Add a link", noun: "link", file: "a link", placeholder: "https://example.com" },
    },
    tabs: { upload: "Upload", embed: "Embed link" },
    embed: "Embed {noun}",
    embedLinkTitle: "Embed link from URL",
    dropZone: "Drop {file} here or click to browse",
    uploading: "Uploading {name}…",
    /** Accessible name of the progress bar. */
    uploadingLabel: "Uploading {name}",
    /** Spoken as progress crosses 0, 25, 50, 75, and 100. */
    uploadingProgress: "Uploading {name}, {progress} percent",
    uploadFailed: "Couldn’t upload {name}",
    retry: "Retry",
    remove: "Remove",
    dismiss: "Dismiss",
    cancelUpload: "Cancel upload",
    foreignUpload: "Upload in progress by another user…",
    unavailable: "Uploads need an upload endpoint in shared documents.",
    uploadError: "Upload failed.",
    refusedOne: "1 file wasn’t uploaded.",
    refusedMany: "{count} files weren’t uploaded.",
    refusedType: "Files of type {type} are not allowed.",
    refusedSize: "File is larger than {size}.",
    andMore: "{names} and {count} more",
    chooseKind: {
      image: "Choose an image file.",
      audio: "Choose an audio file.",
      video: "Choose a video file.",
    } as Record<string, string>,
    url: {
      empty: "Paste a URL to continue.",
      invalid: "Enter a valid URL (https://…).",
      notImage: "This URL doesn’t look like an image.",
      notVideo: "Use a YouTube, Vimeo, or video file URL.",
      notAudio: "This URL doesn’t look like an audio file.",
    },
    loadFailed: {
      image: "Couldn’t load this image. Check the URL.",
      video: "Couldn’t load this video. Check the URL.",
      audio: "Couldn’t load this audio. Check the URL.",
    },
    invalidVideo: "This isn’t a valid video URL. Use YouTube, Vimeo, or a video file.",
    youtubeVideo: "YouTube video",
    vimeoVideo: "Vimeo video",
    caption: "Image caption",
    captionPlaceholder: "Add a caption",
    rotate: "Rotate image",
    galleryAdd: "Add image URL",
    galleryEmpty: "Add images",
    galleryNone: "No images",
    galleryRemove: "Remove image",
    /** `{current}` and `{total}` are image positions in the lightbox. */
    galleryPosition: "{current} of {total}",
    galleryPrevious: "Previous image",
    galleryNext: "Next image",
    galleryClose: "Close",
    galleryMoveStart: "Move image toward the start",
    galleryMoveEnd: "Move image toward the end",
    lightbox: "Gallery image",
    resizeImage: "Resize image",
    resizeVideo: "Resize video",
    openFile: "Open file",
    openLink: "Open link",
    toolbar: {
      background: "Background",
      backgroundColor: "Background color",
      replace: "Replace {noun}",
      /** Heading of the replace-URL popover; the first letter is capitalised. */
      urlTitle: "{noun} URL",
      update: "Update {noun}",
      delete: "Delete {noun}",
      alt: "Alt text",
      altPlaceholder: "Describe the image",
    },
    embedFrame: {
      title: "Embedded page",
      blocked: "This site is not on the embed allowlist.",
      empty: "Add a URL from an allowed site.",
      /** Accessible name of the URL field in an empty embed block. */
      field: "Page to embed",
      placeholder: "https://…",
      submit: "Embed",
      /** Lists the allowlist under the field. */
      allowed: "Allowed sites: {sites}",
      /** No allowlist was configured, so nothing can be embedded. */
      noneAllowed: "No sites are allowed. Pass embedAllowlist to the media add-on.",
    },
    pdfPreview: "PDF preview",
  },

  math: {
    /** Accessible name of the LaTeX field that opens when a formula is clicked. */
    field: "LaTeX formula",
    /** Shown under the field. */
    hint: "Enter to save · Esc to cancel",
    /** Shown under the block math field, where Shift+Enter adds a line. */
    blockHint: "Enter to save · Shift+Enter for a new line · Esc to cancel",
  },

  table: {
    label: "Table",
    addColumn: "Add column",
    deleteColumn: "Delete column",
    addRow: "Add row",
    deleteRow: "Delete row",
    deleteTable: "Delete table",
    mergeCells: "Merge cells",
    splitCell: "Split cell",
    headerRow: "Header row",
    headerColumn: "Header column",
    moveColumnStart: "Move column to the start",
    moveColumnEnd: "Move column to the end",
    moveRowUp: "Move row up",
    moveRowDown: "Move row down",
    sortAscending: "Sort ascending",
    sortDescending: "Sort descending",
    rowOptions: "Row options",
    columnOptions: "Column options",
    /** Tooltip on the row and column grips. */
    gripHint: "Drag to move · Click for options",
    insertAbove: "Insert above",
    insertBelow: "Insert below",
    insertLeft: "Insert left",
    insertRight: "Insert right",
    duplicate: "Duplicate",
    clearContents: "Clear contents",
    color: "Color",
    textColor: "Text color",
    backgroundColor: "Background color",
    addColumnAfter: "Add column after",
    addRowBelow: "Add row below",
    cellBackground: "Cell background",
    clearBackground: "Clear cell background",
  },

  columns: {
    menu: "Columns menu",
    add: "Add column",
    remove: "Remove column",
    resize: "Resize column",
  },

  toc: {
    title: "Contents",
    empty: "Headings you add will show up here.",
  },

  outline: {
    label: "Page outline",
    headings: "Headings",
    title: "Outline",
    levels: "Heading levels in the outline",
    empty: "No sections for the selected levels.",
    untitled: "Untitled",
    /** Text of the heading-level filter buttons. */
    levelShort: "H{level}",
    levelLabel: "Heading {level}",
  },

  toggle: {
    expand: "Expand toggle",
    collapse: "Collapse toggle",
  },

  task: {
    done: "Done",
    notDone: "Not done",
    empty: "Empty to-do",
    /** Accessible name of a to-do checkbox. */
    checkbox: "{state}, {text}",
  },

  blockError: {
    failed: "This block failed to render",
    retry: "Retry",
    copy: "Copy JSON",
  },

  announcements: {
    movedUp: "Block moved up",
    movedDown: "Block moved down",
    deleted: "Block deleted",
    deletedMany: "{count} blocks deleted",
    turnedInto: "Turned into {name}",
  },

  callout: {
    emoji: "Callout emoji",
    emojiList: "Emoji",
    color: "Callout colour",
    type: "Callout type",
    icons: "Callout icon",
    presets: "Presets",
    types: {
      info: "Info",
      warning: "Warning",
      success: "Success",
      danger: "Danger",
      note: "Note",
      custom: "Custom",
    },
    iconLabels: {
      info: "Info icon",
      warning: "Warning icon",
      success: "Success icon",
      danger: "Danger icon",
      note: "Note icon",
    },
  },

  code: {
    language: "Code language",
    plainText: "Plain text",
    copy: "Copy code",
    filename: "Filename",
    lineNumbers: "Line numbers",
    wrap: "Wrap lines",
    highlight: "Highlight lines",
    highlightPlaceholder: "2, 4-6",
  },

  mention: {
    noResults: "No matches",
    /** Accessible name of the mention list. */
    list: "Mentions",
  },

  emoji: {
    noResults: "No matches",
    /** Accessible name of the emoji list. */
    list: "Emoji",
    search: "Search emoji",
    categories: "Emoji categories",
    all: "All",
    recent: "Recent",
    skinTone: "Skin tone",
    skinTones: {
      default: "Default",
      light: "Light",
      mediumLight: "Medium-light",
      medium: "Medium",
      mediumDark: "Medium-dark",
      dark: "Dark",
    } as Record<string, string>,
    groups: {
      recent: "Recent",
      smileys: "Smileys",
      people: "People",
      animals: "Animals",
      food: "Food",
      travel: "Travel",
      activities: "Activities",
      objects: "Objects",
      symbols: "Symbols",
      flags: "Flags",
    } as Record<string, string>,
    /** Display names (and extra search words) by emoji id. */
    names: {
      smile: "smile",
      grin: "grin",
      joy: "joy",
      heart: "heart",
      fire: "fire",
      bulb: "bulb",
      check: "check",
      warn: "warning",
      star: "star",
      rocket: "rocket",
      wave: "wave",
      tada: "tada",
      eyes: "eyes",
      thumbsup: "thumbsup",
      sparkles: "sparkles",
      memo: "memo",
    } as Record<string, string>,
  },

  excalidraw: {
    select: "Select Excalidraw",
  },

  exportMenu: {
    trigger: "File",
    exporting: "Exporting…",
    import: "Import…",
    paste: "Paste",
    importLabel: "Import a Markdown, HTML, or Word file",
    importTitle: "Import",
    importDescription: "{blocks} blocks, {unknown} unknown, {images} images to re-upload.",
    replace: "Replace document",
    insert: "Insert at cursor",
    cancel: "Cancel",
    export: "Export",
    html: "HTML",
    markdown: "Markdown (.md)",
    word: "Word (.docx)",
    pdf: "PDF",
    htmlTitle: "HTML export",
    htmlDescription: "A standalone page of {title}, with its styles and pictures. Copy it or download the file.",
    thisDocument: "this document",
    copy: "Copy",
    copied: "Copied",
    download: "Download .html",
  },

  ai: {
    placeholderSelection: "Ask AI to edit or generate…",
    placeholder: "Ask AI to write anything…",
    send: "Send",
    noResults: "No matching actions",
    listLabel: "AI actions",
    writing: "AI is writing…",
    stop: "Stop",
    accept: "Accept",
    acceptAnyway: "Accept anyway",
    cutOff: "Response was cut off — accept anyway?",
    insertBelow: "Insert below",
    tryAgain: "Try again",
    reject: "Reject",
    failed: "Something went wrong",
    /** Screen-reader hint on ghost-text autocomplete. */
    autocompleteHint: "Suggestion. Tab to accept, Escape to dismiss",
    /** Description of the slash items that run a generate action. */
    generateWithAI: "Generate with AI",
    /** A slash item for an action with a param: "Change tone: Casual". */
    actionWithParam: "{action}: {param}",
    /** Action labels by id. */
    actions: {
      improve: "Improve writing",
      "fix-grammar": "Fix spelling & grammar",
      longer: "Make longer",
      shorter: "Make shorter",
      simplify: "Simplify language",
      tone: "Change tone",
      translate: "Translate",
      explain: "Explain this",
      "action-items": "Find action items",
      summarize: "Summarize",
      continue: "Continue writing",
      "summarize-document": "Summarize document",
      brainstorm: "Brainstorm ideas",
      outline: "Outline",
      "blog-post": "Blog post",
    } as Record<string, string>,
    /** Group headings, keyed by their English text. */
    groups: {
      Edit: "Edit",
      "Change tone": "Change tone",
      Translate: "Translate",
      Review: "Review",
      Generate: "Generate",
    } as Record<string, string>,
    /** Display names for tone/language params; the English param is what's sent to the server. */
    params: {
      Professional: "Professional",
      Casual: "Casual",
      Straightforward: "Straightforward",
      Confident: "Confident",
      Friendly: "Friendly",
      English: "English",
      Spanish: "Spanish",
      French: "French",
      German: "German",
      Hindi: "Hindi",
      Japanese: "Japanese",
      Chinese: "Chinese",
    } as Record<string, string>,
  },

  collaboration: {
    status: {
      connected: "Connected",
      connecting: "Connecting…",
      reconnecting: "Reconnecting…",
      offline: "Offline — changes will sync when reconnected",
      unauthorized: "Not authorized for this room",
    },
    short: {
      connecting: "Connecting…",
      reconnecting: "Reconnecting…",
      offline: "Offline",
      unauthorized: "No access",
    } as Record<string, string>,
    readOnly: "Read-only",
    readOnlyTitle: "You can view this document but not edit it",
    you: "you",
    more: "{count} more",
    follow: "Follow {name}",
    editing: "{name} is editing {block}",
    blocks: {
      paragraph: "a paragraph",
      heading: "a heading",
      codeBlock: "a code block",
      callout: "a callout",
      blockquote: "a quote",
      table: "a table",
    } as Record<string, string>,
    sync: {
      connecting: "Connecting…",
      connected: "Connected",
      offline: "Offline",
      saving: "Saving {count}",
      saved: "Saved",
    },
  },

  comments: {
    /** Accessible name of the sidebar and its heading. */
    title: "Comments",
    add: "Add comment",
    placeholder: "Add a comment…",
    replyPlaceholder: "Reply…",
    submit: "Comment",
    reply: "Reply",
    suggestReply: "Suggest a reply",
    suggesting: "Suggesting a reply…",
    suggestFailed: "Could not suggest a reply",
    cancel: "Cancel",
    save: "Save",
    edit: "Edit",
    delete: "Delete",
    resolve: "Resolve",
    reopen: "Reopen",
    resolved: "Resolved",
    edited: "edited",
    /** `{name}` is the quoted text. */
    threadLabel: "Comment thread on “{quote}”",
    composerLabel: "New comment",
    actions: "Comment actions",
    replies: "{count} replies",
    oneReply: "1 reply",
    empty: "No comments yet. Select text and press Comment.",
    emptyResolved: "No resolved comments.",
    showOpen: "Open",
    showResolved: "Resolved",
    mentionList: "People",
    created: "Comment added",
    deleted: "Comment deleted",
    resolvedNotice: "Thread resolved",
    reopened: "Thread reopened",
    justNow: "just now",
    minutesAgo: "{count} min ago",
    hoursAgo: "{count} h ago",
  },

  versions: {
    /** Opens the history panel. */
    open: "History",
    title: "Version history",
    close: "Close history",
    list: "Versions",
    /** `{name}`, `{time}`, and `{authors}` describe one version. */
    versionLabel: "{name}, {time}, {authors}",
    unnamed: "Untitled version",
    unknownAuthor: "Unknown author",
    empty: "No versions yet.",
    compare: "Compare with",
    current: "Current document",
    previewRegion: "Version preview",
    diff: "Changes",
    noChanges: "No changes",
    inserted: "Inserted",
    removed: "Removed",
    restore: "Restore",
    restored: "Version restored",
    delete: "Delete version",
    deleted: "Version deleted",
    nameLabel: "Version name",
    nameAction: "Name this version",
    named: "Version named",
    readOnly: "You can view versions but not restore them",
    failed: "Couldn't save this version.",
  },

  suggestions: {
    modeLabel: "Editing mode",
    editing: "Editing",
    suggesting: "Suggesting",
    viewing: "Viewing",
    title: "Suggestions",
    accept: "Accept",
    reject: "Reject",
    acceptAll: "Accept all",
    rejectAll: "Reject all",
    empty: "No suggestions.",
    added: "Added",
    deleted: "Deleted",
    replaced: "Replaced",
    /** `{type}` is the previous block type. */
    turned: "Turned into a block from {type}",
    /** `{action}` is added, deleted, or replaced. `{name}` is the author. */
    byAuthor: "{action} by {name}",
  },

  find: {
    title: "Find",
    find: "Find",
    replace: "Replace",
    replaceAll: "Replace all",
    previous: "Previous match",
    next: "Next match",
    close: "Close find",
    matchCase: "Match case",
    wholeWord: "Whole word",
    regex: "Regular expression",
    /** `{current}` and `{count}` are match numbers. */
    count: "{current} of {count}",
    /** Shown when the search stopped at its match cap. */
    countMore: "{current} of {count}+",
    noMatches: "No matches",
    invalid: "Invalid regular expression",
  },

  stats: {
    /** `{count}` is the number of words. */
    words: "{count} words",
    /** `{count}` is the number of characters. */
    characters: "{count} characters",
    /** `{count}` is minutes, rounded up, at 200 words per minute. */
    readingTime: "{count} min read",
    /** `{count}` is characters or words still allowed. */
    remaining: "{count} remaining",
    /** `{count}` is the number of words in the selection. */
    selection: "{count} words selected",
  },

  notices: {
    dismiss: "Dismiss",
  },

  paste: {
    /** Announced when an ambiguous paste is kept as plain text. */
    ambiguous: "Pasted as plain text. Paste as Markdown.",
    asMarkdown: "Paste as Markdown",
  },

  linkPreview: {
    /** Accessible name of the menu shown after a URL is pasted. */
    menu: "Link preview",
    link: "Link",
    mention: "Mention",
    bookmark: "Bookmark",
    embed: "Embed",
  },

  footnotes: {
    /** `{n}` is the note's number. Accessible name of a reference. */
    note: "Footnote {n}",
    /** Returns from the note to its reference. */
    back: "Back to reference",
  },

  pages: {
    /** Accessible name of the `[[` page list. */
    list: "Pages",
    noResults: "No pages",
    /** `{title}` is the name the user typed. */
    create: "Create “{title}”",
    /** `{title}` is the cached page title. Accessible name of a page chip. */
    open: "Open {title}",
    missing: "Missing page",
    /** `{title}` is the last known title. */
    missingNamed: "Missing page, {title}",
    untitled: "Untitled",
  },
};

export type Messages = typeof defaultMessages;

/** Any subset of `Messages`; arrays and strings replace, objects merge. */
export type PartialMessages = { [K in keyof Messages]?: DeepPartial<Messages[K]> };
type DeepPartial<T> = T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge<T>(base: T, override: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(override)) return (override === undefined ? base : override) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    out[key] = key in base ? deepMerge((base as Record<string, unknown>)[key], value) : value;
  }
  return out as T;
}

/** `defaultMessages` with `partial` deep-merged over it. */
export function mergeMessages(partial?: PartialMessages | null, base: Messages = defaultMessages): Messages {
  return partial ? deepMerge(base, partial) : base;
}

/** Fills `{name}` placeholders: `format("Uploading {name}…", { name: "a.png" })`. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
