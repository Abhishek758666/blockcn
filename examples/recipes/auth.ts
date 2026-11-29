import { useCollaboration } from "@/components/editor/collaboration/useCollaboration";
import { createBlockcnEditor } from "@/components/editor/preset";
import { media } from "@/components/editor/mediaAddon";
import { createUploadFile } from "@/lib/mediaUpload";

function bearer(): Record<string, string> {
  return { Authorization: "Bearer replace-with-a-short-lived-token" };
}

export const kit = createBlockcnEditor({
  addons: [media({ uploadFile: createUploadFile({ endpoint: "/api/upload", getHeaders: bearer }) })],
});

export function useRoom(room: string, token: string) {
  return useCollaboration({
    url: "wss://collab.example.com/collaboration",
    room,
    token,
  });
}
