// A stand-in for the Anthropic Messages API (ANTHROPIC_BASE_URL points here in
// e2e). Every request streams a little text and then stops with
// `max_tokens`, the way a real response that hits the output limit ends.
import { createServer } from "node:http";

const port = Number(process.env.PORT || 8012);

const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`);

createServer((req, res) => {
  if (req.method !== "POST") {
    res.writeHead(200).end("ok");
    return;
  }
  req.resume();
  req.on("end", async () => {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    send(res, "message_start", {
      message: {
        id: "msg_stub",
        type: "message",
        role: "assistant",
        model: "stub",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 0 },
      },
    });
    send(res, "content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    for (const text of ["A partial ", "rewrite that "]) {
      send(res, "content_block_delta", { index: 0, delta: { type: "text_delta", text } });
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    send(res, "content_block_stop", { index: 0 });
    send(res, "message_delta", { delta: { stop_reason: "max_tokens", stop_sequence: null }, usage: { output_tokens: 4 } });
    send(res, "message_stop", {});
    res.end();
  });
}).listen(port);
