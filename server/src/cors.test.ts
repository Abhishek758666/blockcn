import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { corsOptions, originAllowlist } from "./cors.js";
import { STREAM_PROTOCOL_HEADER } from "./ai/route.js";

describe("corsOptions", () => {
  // Without this a cross-origin client can't read the header, so it never parses the error trailer.
  it("exposes the stream protocol header, with an allowlist and with *", () => {
    for (const env of [{}, { CORS_ORIGINS: "https://app.test" }, { CORS_ORIGINS: "*" }]) {
      assert.deepEqual(corsOptions(env).exposedHeaders, [STREAM_PROTOCOL_HEADER], JSON.stringify(env));
    }
  });

  it("allows the playground when CORS_ORIGINS is unset, and a set list replaces that", () => {
    const defaults = originAllowlist({});
    assert.equal(defaults("http://localhost:5173"), true);
    assert.equal(defaults("https://playground.blockcn.dev"), true);
    assert.equal(defaults("https://evil.example"), false);
    const custom = originAllowlist({ CORS_ORIGINS: "https://app.example.com" });
    assert.equal(custom("https://app.example.com"), true);
    assert.equal(custom("https://playground.blockcn.dev"), false);
  });
});
