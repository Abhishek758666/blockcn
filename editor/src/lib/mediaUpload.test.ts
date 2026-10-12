import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createUploadFile,
  formatFileSize,
  mediaNodeTypeForFile,
  validateUploadFile,
} from "@/lib/mediaUpload";
import { parseVideoUrl } from "@/lib/mediaUrl";

describe("mediaUpload helpers", () => {
  it("maps MIME types to blocks", () => {
    expect(mediaNodeTypeForFile({ type: "image/webp" })).toBe("image");
    expect(mediaNodeTypeForFile({ type: "video/mp4" })).toBe("videoBlock");
    expect(mediaNodeTypeForFile({ type: "audio/mpeg" })).toBe("audioBlock");
    expect(mediaNodeTypeForFile({ type: "application/pdf" })).toBe("fileBlock");
    expect(mediaNodeTypeForFile({ type: "" })).toBe("fileBlock");
  });

  it("checks a picked file against the block kind", () => {
    expect(validateUploadFile("image", { type: "image/png" })).toBeNull();
    expect(validateUploadFile("image", { type: "video/mp4" })).toBe("Choose an image file.");
    expect(validateUploadFile("audio", { type: "image/png" })).toBe("Choose an audio file.");
    expect(validateUploadFile("video", { type: "" })).toBe("Choose a video file.");
    expect(validateUploadFile("file", { type: "" })).toBeNull();
  });

  it("formats sizes", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(25 * 1024 * 1024)).toBe("25 MB");
  });

  it("treats object URLs as playable video files", () => {
    expect(parseVideoUrl("blob:http://localhost/abc")).toEqual({
      kind: "file",
      src: "blob:http://localhost/abc",
    });
  });
});

class FakeXhr {
  static last: FakeXhr;
  method = "";
  url = "";
  status = 0;
  responseText = "";
  withCredentials = false;
  headers: Record<string, string> = {};
  body: FormData | null = null;
  aborted = false;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(key: string, value: string) {
    this.headers[key] = value;
  }
  send(body: FormData) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  respond(status: number, body: string) {
    this.status = status;
    this.responseText = body;
    this.onload?.();
  }
}

describe("createUploadFile", () => {
  afterEach(() => vi.unstubAllGlobals());

  const file = new File(["hello"], "a.png", { type: "image/png" });

  function start(options: Parameters<typeof createUploadFile>[0] = { endpoint: "/api/upload" }) {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const controller = new AbortController();
    const onProgress = vi.fn();
    const promise = createUploadFile(options)(file, { onProgress, signal: controller.signal });
    return { promise, controller, onProgress, xhr: FakeXhr.last };
  }

  it("posts multipart form data and reports progress", async () => {
    const { promise, onProgress, xhr } = start({
      endpoint: "/api/upload",
      fieldName: "upload",
      headers: { Authorization: "Bearer t" },
    });
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe("/api/upload");
    expect(xhr.headers).toEqual({ Authorization: "Bearer t" });
    expect((xhr.body!.get("upload") as File).name).toBe("a.png");

    xhr.upload.onprogress!({ lengthComputable: true, loaded: 1, total: 4 } as ProgressEvent);
    expect(onProgress).toHaveBeenCalledWith(25);

    xhr.respond(201, JSON.stringify({ url: "http://x/uploads/a.png", size: 5 }));
    await expect(promise).resolves.toEqual({ url: "http://x/uploads/a.png", size: 5 });
  });

  it("rejects with the server's error message", async () => {
    const { promise, xhr } = start();
    xhr.respond(413, JSON.stringify({ error: "File is larger than 10 MB." }));
    await expect(promise).rejects.toThrow("File is larger than 10 MB.");
  });

  it("rejects a response without a url", async () => {
    const { promise, xhr } = start();
    xhr.respond(200, "{}");
    await expect(promise).rejects.toThrow("missing a url");
  });

  it("aborts the request when the signal fires", async () => {
    const { promise, controller, xhr } = start();
    controller.abort();
    expect(xhr.aborted).toBe(true);
    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  });

  it("calls getHeaders for every upload and merges it over headers", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    let n = 0;
    const upload = createUploadFile({
      endpoint: "/api/upload",
      headers: { "X-App": "1", Authorization: "Bearer stale" },
      getHeaders: () => ({ Authorization: `Bearer t${++n}` }),
    });
    const signal = new AbortController().signal;
    void upload(file, { onProgress: vi.fn(), signal }).catch(() => {});
    expect(FakeXhr.last.headers).toEqual({ "X-App": "1", Authorization: "Bearer t1" });
    void upload(file, { onProgress: vi.fn(), signal }).catch(() => {});
    expect(FakeXhr.last.headers.Authorization).toBe("Bearer t2");
  });

  it("awaits an async getHeaders before sending", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const upload = createUploadFile({
      endpoint: "/api/upload",
      getHeaders: async () => ({ Authorization: "Bearer fresh" }),
    });
    const promise = upload(file, { onProgress: vi.fn(), signal: new AbortController().signal });
    await vi.waitFor(() => expect(FakeXhr.last.headers.Authorization).toBe("Bearer fresh"));
    FakeXhr.last.respond(201, JSON.stringify({ url: "http://x/a.png" }));
    await expect(promise).resolves.toEqual({ url: "http://x/a.png" });
  });

  it("rejects when getHeaders throws, without sending", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const before = FakeXhr.last;
    const upload = createUploadFile({
      endpoint: "/api/upload",
      getHeaders: async () => {
        throw new Error("Not signed in");
      },
    });
    await expect(upload(file, { onProgress: vi.fn(), signal: new AbortController().signal })).rejects.toThrow(
      "Not signed in",
    );
    expect(FakeXhr.last).toBe(before);
  });
});
