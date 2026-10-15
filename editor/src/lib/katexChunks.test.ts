import katex from "katex";
import { describe, expect, it } from "vitest";
import { katexJsGzipSizes } from "../../scripts/katexChunks.mjs";

const before = `
dist/assets/katex-DJhrJSbw.js                                258.59 kB │ gzip:  77.43 kB
dist/assets/katex-DMqEsVPU.js                                259.19 kB │ gzip:  77.75 kB
dist/assets/katex-Ngnvt50Q.css                                29.80 kB │ gzip:   7.97 kB
`;

describe("katex chunk log", () => {
  it("reads each katex JS chunk and skips the stylesheet", () => {
    expect(katexJsGzipSizes(before)).toEqual([77.43, 77.75]);
  });

  it("reads a single shared chunk", () => {
    const after = "dist/assets/katex-AAAAAAAA.js  259.19 kB │ gzip:  77.75 kB";
    expect(katexJsGzipSizes(after)).toEqual([77.75]);
  });

  it("renders with the options Mermaid passes to KaTeX", () => {
    const mathml = katex.renderToString("E=mc^2", {
      throwOnError: true,
      displayMode: true,
      output: "mathml",
    });
    const both = katex.renderToString("E=mc^2", {
      throwOnError: true,
      displayMode: true,
      output: "htmlAndMathml",
    });
    expect(mathml).toContain("<math");
    expect(both).toContain("katex");
    expect(both).toContain("<math");
  });
});
