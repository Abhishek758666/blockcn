/**
 * Printed with the browser. A PDF library (pdfmake, jsPDF) is hundreds of
 * kilobytes even when loaded on demand, and the print dialog already paginates
 * and can save a PDF. The frame holds only the exported HTML, so the editor
 * chrome is not on the page.
 */
export const PRINT_DOCUMENT_CSS =
  "@media print{@page{margin:2cm}body{max-width:none;padding:0}h1,h2,h3,h4,h5,h6{break-after:avoid}img,table,pre,blockquote,figure{break-inside:avoid}tr{break-inside:avoid}}";

/** Prints `html` from a hidden frame. The frame is removed after printing. */
export function printHtmlDocument(html: string): void {
  if (typeof document === "undefined") return;
  document.querySelector("iframe[data-blockcn-print]")?.remove();
  const frame = document.createElement("iframe");
  frame.setAttribute("data-blockcn-print", "");
  frame.setAttribute("aria-hidden", "true");
  frame.title = "";
  frame.style.position = "fixed";
  frame.style.inlineSize = "0";
  frame.style.blockSize = "0";
  frame.style.border = "0";
  frame.style.insetInlineStart = "0";
  frame.style.insetBlockStart = "0";
  document.body.append(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win || typeof win.print !== "function") {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  let pending = true;
  const done = () => {
    if (!pending) return;
    pending = false;
    window.clearTimeout(timer);
    frame.remove();
  };
  const timer = window.setTimeout(done, 60_000);
  win.addEventListener("afterprint", done, { once: true });
  win.focus();
  win.print();
}
