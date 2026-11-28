import { Node, type Extensions, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { importHTML, importMarkdown } from "@/lib/export/import";
import { buildHtmlPreview } from "@/lib/export";
import {
  serializeHtmlBody,
  serializeHtmlDocument,
  serializeMarkdown,
} from "@/lib/export/serialize";
import { createEditor, doc, fullSchemaExtensions, h, p, text } from "@/test/editor";
import { createTocExtensions, tocExtensions } from "@/components/editor/addons/toc";
import { mediaSerializers } from "@/components/editor/mediaSerialize";
import { exportRegistryOf } from "@/lib/export/registry";

/** Round-trips content through a headless editor so the JSON carries real schema defaults. */
function editorJson(content: JSONContent): JSONContent {
  const editor = createEditor(content);
  const json = editor.getJSON();
  editor.destroy();
  return json;
}

const html = (content: JSONContent, drawings?: string[], extensions?: Extensions) => {
  const editor = createEditor(content, extensions);
  try {
    return serializeHtmlBody(editor.getJSON(), drawings, editor.schema, exportRegistryOf(editor)?.serializers);
  } finally {
    editor.destroy();
  }
};
const md = (content: JSONContent, drawings?: string[], extensions?: Extensions) => {
  const editor = createEditor(content, extensions);
  try {
    return serializeMarkdown(editor.getJSON(), drawings, editor);
  } finally {
    editor.destroy();
  }
};

const li = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content });
const task = (checked: boolean, ...content: JSONContent[]): JSONContent => ({
  type: "taskItem",
  attrs: { checked },
  content,
});
const bulletList = (...items: JSONContent[]): JSONContent => ({ type: "bulletList", content: items });
const orderedList = (start: number, ...items: JSONContent[]): JSONContent => ({
  type: "orderedList",
  attrs: { start },
  content: items,
});
const taskList = (...items: JSONContent[]): JSONContent => ({ type: "taskList", content: items });
const cell = (type: "tableCell" | "tableHeader", ...content: JSONContent[]): JSONContent => ({
  type,
  content,
});
const row = (...cells: JSONContent[]): JSONContent => ({ type: "tableRow", content: cells });

const everyNode = doc(
  h(1, "Title"),
  h(2, "Second"),
  h(3, "Third"),
  h(4, "Fourth"),
  p(text("Plain paragraph")),
  { type: "paragraph", attrs: { textAlign: "center" }, content: [text("Centered")] },
  p(),
  bulletList(li(p(text("one")), bulletList(li(p(text("nested"))))), li(p(text("two")))),
  orderedList(3, li(p(text("three"))), li(p(text("four")))),
  taskList(task(true, p(text("done"))), task(false, p(text("todo")), taskList(task(false, p(text("sub")))))),
  { type: "blockquote", content: [p(text("quoted")), p(text("second line"))] },
  { type: "codeBlock", attrs: { language: "ts" }, content: [text("const a = 1 < 2;\nlet b = a;")] },
  { type: "horizontalRule" },
  {
    type: "table",
    content: [
      row(cell("tableHeader", p(text("Name"))), cell("tableHeader", p(text("Role")))),
      row(cell("tableCell", p(text("Ada"))), cell("tableCell", p(text("a|b")))),
    ],
  },
  { type: "image", attrs: { src: "https://example.com/cat.png", alt: "A cat" } },
  { type: "videoBlock", attrs: { src: "https://example.com/clip.mp4" } },
  { type: "videoBlock", attrs: { src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } },
  { type: "audioBlock", attrs: { src: "https://example.com/song.mp3" } },
  { type: "fileBlock", attrs: { src: "https://example.com/report.pdf", name: "Report.pdf" } },
  { type: "linkBlock", attrs: { src: "https://example.com/?a=1&b=2" } },
  { type: "excalidrawBlock" },
  { type: "excalidrawBlock" },
);

const everyMark = doc(
  p(
    text("bold", [{ type: "bold" }]),
    text(" "),
    text("italic", [{ type: "italic" }]),
    text(" "),
    text("strike", [{ type: "strike" }]),
    text(" "),
    text("a*b", [{ type: "code" }]),
    text(" "),
    text("link", [{ type: "link", attrs: { href: "https://example.com" } }]),
    text(" "),
    text("hl", [{ type: "highlight" }]),
    text(" "),
    text("hl-color", [{ type: "highlight", attrs: { color: "#fecaca" } }]),
    text(" "),
    text("red", [{ type: "textStyle", attrs: { color: "#ff0000" } }]),
    text(" "),
    text("both", [{ type: "bold" }, { type: "italic" }]),
  ),
);

describe("serialize: snapshots", () => {
  it("renders every node type to HTML", () => {
    expect(html(everyNode, ["data:image/png;base64,AAA"])).toMatchSnapshot();
  });

  it("renders every node type to Markdown", () => {
    expect(md(everyNode, ["data:image/png;base64,AAA"])).toMatchSnapshot();
  });

  it("renders every mark to HTML", () => {
    expect(html(everyMark)).toMatchSnapshot();
  });

  it("renders every mark to Markdown", () => {
    expect(md(everyMark)).toMatchSnapshot();
  });

  it("wraps the body in a standalone HTML document", () => {
    expect(serializeHtmlDocument(editorJson(doc(p(text("hi")))), "A <b> title")).toMatchSnapshot();
  });
});

describe("serialize: blocks", () => {
  it("paragraphs: empty ones keep a <br>, and a blank line in Markdown", () => {
    expect(html(doc(p()))).toBe('<p style="margin:0 0 16px;text-align:start"><br></p>');
    expect(md(doc(p(text("a")), p(), p(text("b"))))).toBe("a\n\n\n\nb\n");
  });

  it("paragraphs carry their alignment as inline style, start when unaligned (R15)", () => {
    const centered = { type: "paragraph", attrs: { textAlign: "center" }, content: [text("x")] };
    expect(html(doc(centered))).toContain("text-align:center");
    expect(html(doc(p(text("x"))))).toContain("text-align:start");
    expect(md(doc(centered))).toContain('style="text-align:center"');
    expect(md(doc({ type: "blockquote", attrs: { textAlign: "end" }, content: [p(text("q"))] }))).toContain(
      'style="text-align:end"',
    );
    expect(md(doc({ type: "blockquote", content: [p(text("q"))] }))).toBe("> q\n");
    const callout = { type: "callout", attrs: { emoji: "💡" }, content: [p(text("note"))] };
    expect(html(doc(callout))).toMatch(/<aside [^>]*style="[^"]*text-align:start/);
  });

  it.each([1, 2, 3, 4])("heading %i", (level) => {
    expect(html(doc(h(level, "Hi")))).toMatch(new RegExp(`^<h${level} style="[^"]+">Hi</h${level}>$`));
    expect(md(doc(h(level, "Hi")))).toBe(`${"#".repeat(level)} Hi\n`);
  });

  it("bullet lists, including nested ones", () => {
    const list = bulletList(li(p(text("a")), bulletList(li(p(text("b"))))), li(p(text("c"))));
    expect(md(doc(list))).toBe("- a\n  - b\n- c\n");
    const out = html(doc(list));
    expect(out.match(/<ul /g)).toHaveLength(2);
    expect(out).toMatch(/<li [^>]+>a<ul [^>]+><li [^>]+>b<\/li><\/ul><\/li>/);
  });

  it("ordered lists keep a non-default start", () => {
    expect(md(doc(orderedList(3, li(p(text("a"))), li(p(text("b"))))))).toBe("3. a\n4. b\n");
    expect(html(doc(orderedList(3, li(p(text("a"))))))).toContain(' start="3"');
    expect(html(doc(orderedList(1, li(p(text("a"))))))).not.toContain("start=");
  });

  // Bug: nested lists are always indented by two spaces. CommonMark needs the
  // child indented to the parent's content column ("1. " is three wide), so a
  // list under a numbered item renders as a separate top-level list.
  it("nests a list under an ordered item at the marker's content column", () => {
    const list = orderedList(1, li(p(text("a")), bulletList(li(p(text("b"))))));
    expect(md(doc(list))).toBe("1. a\n   - b\n");
  });

  it("indents under a two-digit ordered marker by four", () => {
    const list = orderedList(10, li(p(text("a")), p(text("more"))));
    expect(md(doc(list))).toBe("10. a\n\n    more\n");
  });

  it("task lists, including nested ones", () => {
    const list = taskList(task(true, p(text("done"))), task(false, p(text("todo")), taskList(task(true, p(text("sub"))))));
    expect(md(doc(list))).toBe("- [x] done\n- [ ] todo\n  - [x] sub\n");
    const out = html(doc(list));
    expect(out).toContain('<input type="checkbox" disabled checked> done');
    expect(out).toContain('<input type="checkbox" disabled> todo');
    expect(out).toContain("list-style:none");
  });

  it("blockquote", () => {
    const quote = { type: "blockquote", content: [p(text("a")), p(text("b"))] };
    expect(md(doc(quote))).toBe("> a\n>\n> b\n");
    expect(html(doc(quote))).toMatch(/^<blockquote [^>]+><p [^>]+>a<\/p>\n<p [^>]+>b<\/p><\/blockquote>$/);
  });

  it("code block keeps the language in Markdown and escapes HTML", () => {
    const code = { type: "codeBlock", attrs: { language: "js" }, content: [text("a < b && c")] };
    expect(md(doc(code))).toBe("```js\na < b && c\n```\n");
    expect(html(doc(code))).toMatch(/^<pre [^>]+>a &lt; b &amp;&amp; c<\/pre>$/);
    expect(html(doc(code))).toContain(' data-language="js"');
  });

  // Bug: the fence is always three backticks, so code that itself contains
  // ``` closes the block early and the rest becomes ordinary Markdown. The
  // fence must be longer than any backtick run inside the code.
  it("code block containing a ``` fence stays one block", () => {
    const code = { type: "codeBlock", content: [text("```\ninner\n```")] };
    expect(md(doc(code))).toBe("````\n```\ninner\n```\n````\n");
  });

  it("clamps heading levels outside 1-6 in HTML", () => {
    const raw = (level: number) => doc({ type: "heading", attrs: { level }, content: [text("x")] });
    expect(serializeHtmlBody(raw(6))).toMatch(/^<h6 /);
    expect(serializeHtmlBody(raw(7))).toMatch(/^<h6 /);
    expect(serializeHtmlBody(raw(0))).toMatch(/^<h1 /);
  });

  it("horizontal rule", () => {
    expect(md(doc(p(text("a")), { type: "horizontalRule" }, p(text("b"))))).toBe("a\n\n---\n\nb\n");
    expect(html(doc({ type: "horizontalRule" }, p()))).toMatch(/^<hr style="[^"]+">/);
  });

  it("table: header row, column padding, and marks inside cells", () => {
    const table = {
      type: "table",
      content: [
        row(cell("tableHeader", p(text("H1"))), cell("tableHeader", p(text("H2")))),
        row(cell("tableCell", p(text("a|b"))), cell("tableCell", p(text("c", [{ type: "bold" }])))),
      ],
    };
    expect(md(doc(table))).toBe("| H1  | H2    |\n| --- | ----- |\n| a|b | **c** |\n");
    const out = html(doc(table));
    expect(out.match(/<th /g)).toHaveLength(2);
    expect(out.match(/<td /g)).toHaveLength(2);
    expect(out).toContain("<strong");
  });

  it("table with a single row still gets a divider", () => {
    const table = { type: "table", content: [row(cell("tableCell", p(text("only"))))] };
    expect(md(doc(table))).toBe("|      |\n| ---- |\n| only |\n");
  });

  it("joins multiple paragraphs inside a table cell with <br>", () => {
    const table = { type: "table", content: [row(cell("tableCell", p(text("a")), p(text("b"))))] };
    expect(md(doc(table))).toBe("|        |\n| ------ |\n| a<br>b |\n");
    expect(html(doc(table))).toMatch(/<td [^>]+><p [^>]+>a<\/p>\n<p [^>]+>b<\/p><\/td>/);
  });

  // Bug: serializeListItemHtml joins a list item's paragraphs with "", so an
  // item with paragraphs "a" and "b" exports as <li>ab</li>. Markdown keeps
  // them apart; HTML should too.
  it("keeps multiple paragraphs in a list item apart in HTML", () => {
    const list = bulletList(li(p(text("a")), p(text("b"))));
    expect(md(doc(list))).toBe("- a\n\n  b\n");
    expect(html(doc(list))).not.toMatch(/>ab<\/li>/);
  });

  it("image", () => {
    const image = { type: "image", attrs: { src: "https://x.test/a.png", alt: "Alt" } };
    expect(md(doc(image))).toBe("![Alt](https://x.test/a.png)\n");
    expect(html(doc(image))).toBe(
      '<figure style="margin:0 0 16px"><img src="https://x.test/a.png" alt="Alt" style="max-width:100%;height:auto;display:block;margin:0 auto"></figure>',
    );
  });

  it("image width, alignment and caption", () => {
    const image = {
      type: "image",
      attrs: { src: "https://x.test/a.png", alt: "Alt", width: 320.4, align: "right", caption: 'A "quoted" <cap>' },
    };
    const out = html(doc(image));
    expect(out).toContain("margin:0 0 0 auto;width:320px");
    expect(out).toContain(">A &quot;quoted&quot; &lt;cap&gt;</figcaption></figure>");
    expect(md(doc(image))).toBe('![Alt](https://x.test/a.png "A \\"quoted\\" <cap>")\n');
    expect(html(doc({ type: "image", attrs: { src: "https://x.test/a.png", align: "left" } }))).toContain(
      "margin:0 auto 0 0",
    );
  });

  it("image caption and width survive an HTML round trip", () => {
    const editor = createEditor(
      '<img src="https://x.test/a.png" width="240" data-align="left" data-caption="Hello">',
    );
    const image = editor.getJSON().content?.[0];
    editor.destroy();
    expect(image?.attrs).toMatchObject({ width: 240, align: "left", caption: "Hello" });
  });

  it("video: files use <video>, YouTube uses an embed iframe", () => {
    const file = { type: "videoBlock", attrs: { src: "https://x.test/a.mp4" } };
    const youtube = { type: "videoBlock", attrs: { src: "https://youtu.be/dQw4w9WgXcQ" } };
    expect(html(doc(file))).toMatch(/^<figure [^>]+><video src="https:\/\/x.test\/a.mp4" controls /);
    expect(html(doc(youtube))).toMatch(/^<iframe src="https:\/\/www.youtube(-nocookie)?.com\/embed\/dQw4w9WgXcQ[^"]*"/);
    expect(md(doc(file))).toBe("[https://x.test/a.mp4](https://x.test/a.mp4)\n");
  });

  it("video width", () => {
    const file = { type: "videoBlock", attrs: { src: "https://x.test/a.mp4", width: 400 } };
    const youtube = { type: "videoBlock", attrs: { src: "https://youtu.be/dQw4w9WgXcQ", width: 400 } };
    expect(html(doc(file))).toContain("margin:0 auto;width:400px");
    expect(html(doc(youtube))).toContain("max-width:100%;margin:0 auto;width:400px");
  });

  it("audio", () => {
    const audio = { type: "audioBlock", attrs: { src: "https://x.test/a.mp3" } };
    expect(html(doc(audio))).toMatch(/^<audio src="https:\/\/x.test\/a.mp3" controls /);
    expect(md(doc(audio))).toBe("[https://x.test/a.mp3](https://x.test/a.mp3)\n");
  });

  it("file block uses its name, falling back to the URL", () => {
    const named = { type: "fileBlock", attrs: { src: "https://x.test/r.pdf", name: "Report" } };
    const unnamed = { type: "fileBlock", attrs: { src: "https://x.test/r.pdf" } };
    expect(md(doc(named))).toBe("[Report](https://x.test/r.pdf)\n");
    expect(md(doc(unnamed))).toBe("[https://x.test/r.pdf](https://x.test/r.pdf)\n");
    expect(html(doc(named))).toMatch(/<a [^>]+ href="https:\/\/x.test\/r.pdf">Report<\/a>/);
  });

  it("file block shows an uploaded file's size", () => {
    const file = {
      type: "fileBlock",
      attrs: { src: "https://x.test/r.pdf", name: "Report.pdf", size: 1536, mimeType: "application/pdf" },
    };
    expect(md(doc(file))).toBe("[Report.pdf](https://x.test/r.pdf) (1.5 KB)\n");
    expect(html(doc(file))).toContain(">Report.pdf</a> (1.5 KB)</p>");
  });

  it("upload placeholders are not exported", () => {
    const placeholder = { type: "image", attrs: { src: null, uploadId: "upload-1" } };
    expect(html(doc(placeholder, p(text("after"))))).toBe('<p style="margin:0 0 16px;text-align:start">after</p>');
    const editor = createEditor(doc({ type: "fileBlock", attrs: { src: null, uploadId: "upload-1" } }));
    expect(editor.getHTML()).not.toContain("upload-1");
    editor.destroy();
  });

  // The export checks every href/src scheme (safeUrl): javascript:, vbscript:
  // and non-image data: URLs never become live links in the downloaded file.
  it("does not export javascript: hrefs", () => {
    const linked = doc(p(text("x", [{ type: "link", attrs: { href: "javascript:alert(1)" } }])));
    const block = doc({ type: "linkBlock", attrs: { src: "javascript:alert(1)" } });
    expect(html(linked)).not.toContain('href="javascript:');
    expect(html(block)).not.toContain('href="javascript:');
  });

  const evil = [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "  \tjavascript:alert(1)",
    "java\nscript:alert(1)",
    "&#106;avascript:alert(1)",
    "&#x6A;avascript&colon;alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html,<script>alert(1)</script>",
  ];

  // Raw JSON, not round-tripped through an editor, so the serializer is the only guard.
  it.each(evil)("drops unsafe link mark href %j (HTML and Markdown)", (href) => {
    const linked = doc(p(text("click", [{ type: "link", attrs: { href } }])));
    const out = serializeHtmlBody(linked);
    expect(out).not.toMatch(/<a\b/);
    expect(out).toContain("click");
    const editor = createEditor(doc(p(text("click"))));
    try {
      expect(serializeMarkdown(linked, [], editor)).toBe("click\n");
    } finally {
      editor.destroy();
    }
  });

  it.each(evil)("renders an unsafe link/file block %j as plain text", (src) => {
    expect(serializeHtmlBody(doc({ type: "linkBlock", attrs: { src } }), [], undefined, mediaSerializers)).not.toMatch(/<a\b/);
    const file = serializeHtmlBody(doc({ type: "fileBlock", attrs: { src, name: "Report.pdf" } }), [], undefined, mediaSerializers);
    expect(file).not.toMatch(/<a\b/);
    expect(file).toContain("Report.pdf");
  });

  it.each(["image", "videoBlock", "audioBlock"])("skips %s with an unsafe src", (type) => {
    for (const src of evil) {
      expect(serializeHtmlBody(doc({ type, attrs: { src } }), [], undefined, mediaSerializers)).toBe("");
    }
  });

  it("drops unsafe srcs from Markdown export", () => {
    const content = doc(
      { type: "image", attrs: { src: "javascript:alert(1)" } },
      { type: "linkBlock", attrs: { src: "JAVASCRIPT:alert(1)" } },
      { type: "fileBlock", attrs: { src: "vbscript:x", name: "Report.pdf" } },
    );
    const editor = createEditor(doc(p(text("x"))));
    try {
      const out = serializeMarkdown(content, [], editor);
      expect(out).not.toContain("](");
      expect(out).toBe("JAVASCRIPT:alert(1)\n\nReport.pdf\n");
    } finally {
      editor.destroy();
    }
  });

  it("keeps safe URLs: http(s), mailto, tel, relative, anchors, data:image", () => {
    for (const href of ["https://x.test/a", "mailto:a@x.test", "tel:+123", "/docs/a", "../a", "#intro", "?q=1"]) {
      expect(serializeHtmlBody(doc(p(text("x", [{ type: "link", attrs: { href } }]))))).toContain(`href="${href}"`);
    }
    const png = "data:image/png;base64,AAAA";
    expect(serializeHtmlBody(doc({ type: "image", attrs: { src: png } }), [], undefined, mediaSerializers)).toContain(`src="${png}"`);
    expect(serializeHtmlBody(doc({ type: "image", attrs: { src: "data:image/svg+xml,<svg/>" } }), [], undefined, mediaSerializers)).toBe("");
  });

  it("link block escapes the URL in HTML", () => {
    const link = { type: "linkBlock", attrs: { src: "https://x.test/?a=1&b=2" } };
    expect(html(doc(link))).toContain('href="https://x.test/?a=1&amp;b=2">https://x.test/?a=1&amp;b=2</a>');
    expect(md(doc(link))).toBe("[https://x.test/?a=1&b=2](https://x.test/?a=1&b=2)\n");
  });

  it.each(["image", "videoBlock", "audioBlock", "fileBlock", "linkBlock"])(
    "%s without a src is skipped",
    (type) => {
      expect(html(doc({ type }, p(text("after"))))).toBe('<p style="margin:0 0 16px;text-align:start">after</p>');
      expect(md(doc({ type }, p(text("after"))))).toBe("after\n");
    },
  );

  it("excalidraw blocks consume drawings in document order, with a placeholder fallback", () => {
    const drawings = doc({ type: "excalidrawBlock" }, { type: "excalidrawBlock" }, { type: "excalidrawBlock" });
    const one = "data:image/png;base64,one";
    const three = "data:image/png;base64,three";
    expect(md(drawings, [one, "", three])).toBe(
      `![Drawing](${one})\n\n*[Drawing]*\n\n![Drawing](${three})\n`,
    );
    const out = html(drawings, [one]);
    expect(out).toMatch(/^<img src="data:image\/png;base64,one" alt="Drawing" /);
    expect(out.match(/<p [^>]+>Drawing<\/p>/g)).toHaveLength(2);
  });
});

describe("serialize: marks", () => {
  const mark = (value: string, marks: JSONContent["marks"]) => doc(p(text(value, marks)));

  it("bold", () => {
    expect(html(mark("x", [{ type: "bold" }]))).toContain('<strong style="font-weight:700">x</strong>');
    expect(md(mark("x", [{ type: "bold" }]))).toBe("**x**\n");
  });

  it("italic", () => {
    expect(html(mark("x", [{ type: "italic" }]))).toContain('<em style="font-style:italic">x</em>');
    expect(md(mark("x", [{ type: "italic" }]))).toBe("*x*\n");
  });

  it("strike", () => {
    expect(html(mark("x", [{ type: "strike" }]))).toContain('<s style="text-decoration:line-through">x</s>');
    expect(md(mark("x", [{ type: "strike" }]))).toBe("~~x~~\n");
  });

  it("code skips Markdown escaping and escapes HTML", () => {
    expect(md(mark("a*b_c", [{ type: "code" }]))).toBe("`a*b_c`\n");
    expect(html(mark("<b>", [{ type: "code" }]))).toMatch(/<code [^>]+>&lt;b&gt;<\/code>/);
  });

  // Bug: a backtick inside inline code is written as-is inside a single-backtick
  // span ("`a`b`"), so the span ends at the inner backtick and parses as
  // <code>a</code>b`. It needs a longer fence: ``a`b``.
  it("inline code containing a backtick stays a single code span", () => {
    expect(md(mark("a`b", [{ type: "code" }]))).toBe("``a`b``\n");
  });

  it("inline code starting with a backtick is padded inside a longer fence", () => {
    expect(md(mark("`a", [{ type: "code" }]))).toBe("`` `a ``\n");
  });

  it("link", () => {
    const linked = mark("site", [{ type: "link", attrs: { href: "https://x.test/?a&b" } }]);
    expect(html(linked)).toMatch(/<a style="[^"]+" href="https:\/\/x.test\/\?a&amp;b">site<\/a>/);
    expect(md(linked)).toBe("[site](https://x.test/?a&b)\n");
  });

  it("highlight, with and without a color", () => {
    expect(html(mark("x", [{ type: "highlight" }]))).toContain('<mark style="background:#fef08a">x</mark>');
    expect(html(mark("x", [{ type: "highlight", attrs: { color: "#fecaca" } }]))).toContain(
      '<mark style="background:#fef08a;background:#fecaca">x</mark>',
    );
    expect(md(mark("x", [{ type: "highlight", attrs: { color: "#fecaca" } }]))).toBe("==x==\n");
  });

  it("resolves theme color tokens to light colours in HTML", () => {
    const colored = mark("x", [{ type: "textStyle", attrs: { color: "var(--blockcn-text-red)" } }]);
    const highlighted = mark("y", [{ type: "highlight", attrs: { color: "var(--blockcn-highlight-yellow)" } }]);
    expect(html(colored)).toContain('<span style="color:#d44c47">x</span>');
    expect(html(highlighted)).toContain("background:#fbf3db");
    expect(html(colored)).not.toContain("var(--blockcn");
    expect(md(colored)).toBe("x\n");
  });

  it("textStyle color is HTML-only", () => {
    const colored = mark("x", [{ type: "textStyle", attrs: { color: "#ff0000" } }]);
    expect(html(colored)).toContain('<span style="color:#ff0000">x</span>');
    expect(md(colored)).toBe("x\n");
  });

  it("textStyle without a color adds no wrapper", () => {
    expect(html(mark("x", [{ type: "textStyle", attrs: { color: null } }]))).toBe('<p style="margin:0 0 16px;text-align:start">x</p>');
  });

  it("stacked marks nest in schema order", () => {
    expect(md(mark("x", [{ type: "bold" }, { type: "italic" }]))).toBe("***x***\n");
    expect(html(mark("x", [{ type: "bold" }, { type: "italic" }]))).toMatch(/^<p [^>]+><em [^>]+><strong [^>]+>x<\/strong><\/em><\/p>$/);
  });

  it("underline survives HTML export", () => {
    expect(html(mark("x", [{ type: "underline" }]))).toContain("<u");
  });

  it("escapes Markdown control characters in plain text", () => {
    expect(md(doc(p(text("a*b_c[d]#e`f\\g"))))).toBe("a\\*b\\_c\\[d\\]#e\\`f\\\\g\n");
  });

  it("keeps a custom node that declares renderMarkdown, and an unknown node as HTML", () => {
    const Note = Node.create({
      name: "note",
      group: "block",
      content: "inline*",
      renderHTML: () => ["section", { "data-type": "note" }, 0],
      renderMarkdown: (node, helpers) => `:::note\n${helpers.renderChildren(node.content ?? [])}\n:::`,
    });
    const Banner = Node.create({
      name: "banner",
      group: "block",
      content: "inline*",
      parseHTML: () => [{ tag: 'aside[data-type="banner"]' }],
      renderHTML: () => ["aside", { "data-type": "banner" }, 0],
    });
    const extensions = [...fullSchemaExtensions, Note, Banner];
    const content = doc(
      { type: "note", content: [text("kept")] },
      { type: "banner", content: [text("also")] },
    );
    const htmlOut = html(content, undefined, extensions);
    const mdOut = md(content, undefined, extensions);
    expect(htmlOut).toContain('data-type="note"');
    expect(htmlOut).toContain("kept");
    expect(htmlOut).toContain('data-type="banner"');
    expect(htmlOut).toContain("also");
    expect(mdOut).toContain(":::note");
    expect(mdOut).toContain("kept");
    expect(mdOut).toContain('data-type="banner"');
    expect(mdOut).toContain("also");
    expect(mdOut).not.toBe("\n");
  });

  it("escapes HTML in plain text", () => {
    expect(html(doc(p(text('<a href="x">&</a>'))))).toContain("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  });

  it("hard breaks", () => {
    const broken = doc(p(text("a"), { type: "hardBreak" }, text("b")));
    expect(html(broken)).toContain("a<br>b");
    expect(md(broken)).toBe("a  \nb\n");
  });
});

describe("import", () => {
  it("replaces the document from Markdown and HTML", () => {
    const editor = createEditor(doc(p(text("old"))));
    importMarkdown(editor, "# Imported\n\nHello");
    expect(editor.getJSON().content?.[0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
    expect(editor.getText()).toContain("Hello");
    importHTML(editor, "<h2>From HTML</h2><p>Body</p>");
    expect(editor.getJSON().content?.[0]).toMatchObject({ type: "heading", attrs: { level: 2 } });
    expect(editor.getText()).toContain("Body");
    editor.destroy();
  });
});

describe("serialize: table of contents", () => {
  it("B1: top-level entries aren't outdented; nested ones indent one step per level", () => {
    localStorage.clear();
    const content = doc({ type: "tocBlock" }, h(1, "Intro"), h(2, "Detail"), h(1, "End"));
    const out = html(content, [], [...fullSchemaExtensions, ...tocExtensions]);
    expect(out).toContain('<li style="margin-left:0px">Intro</li><li style="margin-left:16px">Detail</li><li style="margin-left:0px">End</li>');
    expect(md(content, [], [...fullSchemaExtensions, ...tocExtensions])).toMatch(/^- Intro\n {2}- Detail\n- End\n/);
  });
});

describe("R15: HTML export keeps direction and alignment", () => {
  it("the document carries dir, and every text block an explicit text-align", () => {
    const content = doc(
      p(text("plain")),
      { type: "paragraph", attrs: { textAlign: "center" }, content: [text("centred")] },
      h(2, "heading"),
      { type: "heading", attrs: { level: 2, textAlign: "end" }, content: [text("end")] },
    );
    const rtl = serializeHtmlDocument(content, "T", [], undefined, "rtl");
    expect(rtl).toContain('<html lang="en" dir="rtl">');
    expect(rtl).toMatch(/<p style="[^"]*text-align:start[^"]*">plain<\/p>/);
    expect(rtl).toMatch(/<p style="[^"]*text-align:center[^"]*">centred<\/p>/);
    expect(rtl).toMatch(/<h2 style="[^"]*text-align:start[^"]*">heading<\/h2>/);
    expect(rtl).toMatch(/<h2 style="[^"]*text-align:end[^"]*">end<\/h2>/);
    expect(serializeHtmlDocument(content, "T")).toContain('<html lang="en" dir="ltr">');
  });

  it("table headers follow the direction instead of a fixed left", () => {
    const table = {
      type: "table",
      content: [{ type: "tableRow", content: [{ type: "tableHeader", content: [p(text("H"))] }] }],
    };
    const html = serializeHtmlDocument(doc(table), "T", [], undefined, "rtl");
    expect(html).not.toContain("text-align:left");
    expect(html).toMatch(/<th style="[^"]*text-align:start/);
  });

  it("S2: lang comes from the export option, otherwise the document locale", () => {
    expect(serializeHtmlDocument(doc(p(text("x"))), "T", [], undefined, "ltr", "fr")).toContain('<html lang="fr"');
    document.documentElement.lang = "ar";
    try {
      expect(serializeHtmlDocument(doc(p(text("x"))), "T")).toContain('<html lang="ar"');
    } finally {
      document.documentElement.lang = "";
    }
    expect(serializeHtmlDocument(doc(p(text("x"))), "T")).toContain('<html lang="en"');
  });

  it("buildHtmlPreview passes the direction through", async () => {
    const preview = await buildHtmlPreview(doc(p(text("x"))), {}, undefined, "rtl");
    expect(preview.content).toContain('dir="rtl"');
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", E1–E3).
describe("audit 2026-11-15: Markdown export escaping", () => {
  it("E1 escapes textAlign in the Markdown alignment wrapper", () => {
    const out = md(
      doc({ type: "paragraph", attrs: { textAlign: 'center"><img src=x onerror=alert(1)><div x="' }, content: [text("hi")] }),
    );
    expect(out).not.toContain("<img");
  });

  it("E2 keeps a link destination containing `)` inside one link", () => {
    const out = md(doc(p(text("t", [{ type: "link", attrs: { href: "https://x.com) [y](javascript:alert(1)" } }]))));
    expect(out).not.toContain("](javascript:");
  });

  it("E2 keeps a link destination containing a space as a link", () => {
    const out = md(doc(p(text("t", [{ type: "link", attrs: { href: "https://a.com/a b" } }]))));
    expect(out).not.toContain("(https://a.com/a b)");
  });

  it("E3 keeps a backtick in the code filename from breaking the fence", () => {
    const out = md(
      doc({ type: "codeBlock", attrs: { language: "js", filename: "a`b.js" }, content: [text("<img src=x onerror=alert(1)>")] }),
    );
    const opener = out.split("\n").find((line) => line.startsWith("```")) ?? "";
    expect(opener.slice(3)).not.toContain("`");
  });

  it("E3 keeps a newline in the code language out of the code body", () => {
    const out = md(doc({ type: "codeBlock", attrs: { language: "js\n<b>injected</b>" }, content: [text("x")] }));
    expect(out.split("\n")[1]).toBe("x");
  });
});

// Audit 2026-11-15 round 2 (FIX_PROGRESS "Round 8 audit", R2). Fixed; kept as regression tests.
describe("audit round 2: code fence info (known bugs)", () => {
  it("R2 keeps a backtick in highlightLines from breaking the fence", () => {
    const out = md(
      doc({ type: "codeBlock", attrs: { language: "js", highlightLines: "1`2" }, content: [text("<img src=x onerror=alert(1)>")] }),
    );
    const opener = out.split("\n").find((line) => line.startsWith("```")) ?? "";
    expect(opener.slice(3)).not.toContain("`");
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", N2, N6, N7). Fixed; kept as regression tests.
describe("audit round 3: export", () => {
  it("N2 a callout colour cannot inject CSS into exported HTML", () => {
    const callout = {
      type: "callout",
      attrs: { emoji: "💡", color: "x);background-image:url(https://evil.example/t.png" },
      content: [p(text("note"))],
    };
    expect(html(doc(callout))).not.toContain("url(https://evil.example");
  });

  it("N6 the exported contents uses the block's configured levels", () => {
    localStorage.clear();
    const content = doc({ type: "tocBlock" }, h(1, "Intro"), h(3, "Deep"));
    const out = html(content, [], [...fullSchemaExtensions, ...createTocExtensions({ levels: [1, 2, 3] })]);
    expect(out).toMatch(/<li[^>]*>Deep<\/li>/);
  });

  it("N6 Markdown contents uses the configured levels too, whatever the viewer saved", () => {
    localStorage.setItem("blockcn.outline.levels", JSON.stringify([1]));
    const content = doc({ type: "tocBlock" }, h(1, "Intro"), h(3, "Deep"));
    const out = md(content, [], [...fullSchemaExtensions, ...createTocExtensions({ levels: [1, 2, 3] })]);
    expect(out).toContain("- Deep");
    localStorage.clear();
  });

  it("N7 escapes heading text in the Markdown contents list", () => {
    localStorage.clear();
    const content = doc({ type: "tocBlock" }, h(1, "Go [x](javascript:alert(1)) <b>"));
    const out = md(content, [], [...fullSchemaExtensions, ...tocExtensions]);
    // No live link: every "](" is escaped (the heading line escapes "[" and "]").
    expect(out).not.toMatch(/(?<!\\)\]\(javascript:/);
    expect(out).not.toContain("<b>");
    expect(out).toContain("\\[x\\]\\(javascript:alert\\(1\\)\\) \\<b\\>");
  });

  it("N2 table cell and inline colours cannot inject CSS; palette and plain colours still export", () => {
    const evil = "red;background-image:url(https://evil.example/t.png)";
    const table = {
      type: "table",
      content: [{ type: "tableRow", content: [
        { type: "tableCell", attrs: { backgroundColor: evil, textColor: evil }, content: [p(text("a"))] },
        { type: "tableCell", attrs: { backgroundColor: "#ff0000", textColor: "var(--blockcn-text-blue)" }, content: [p(text("b"))] },
      ] }],
    };
    const marked = p(
      text("x", [{ type: "highlight", attrs: { color: evil } }]),
      text("y", [{ type: "textStyle", attrs: { color: evil } }]),
    );
    const out = html(doc(table, marked));
    expect(out).not.toContain("evil.example");
    expect(out).toContain("background:#ff0000");
    expect(out).not.toContain("var(--blockcn-text-blue)");
  });

  it("N2 a callout colour from pasted HTML is kept to the palette", () => {
    const editor = createEditor('<aside data-callout="" color="x);background:url(//evil)"><p>note</p></aside>');
    const callout = editor.getJSON().content?.find((node) => node.type === "callout");
    expect(callout?.attrs?.color).toBe("yellow");
    editor.destroy();
  });
});
