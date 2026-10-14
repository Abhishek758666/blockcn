import { createBlockcnEditor, mentions } from "@/components/editor/preset";

export const kit = createBlockcnEditor({
  addons: [
    mentions({
      fetchMentions: async (query) => {
        const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`);
        const people = (await response.json()) as { id: string; label: string }[];
        return people;
      },
    }),
  ],
});
