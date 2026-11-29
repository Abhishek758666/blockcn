import { createBlockcnEditor } from "@/components/editor/preset";
import { mentions } from "@/components/editor/addons/mentionsAddon";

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
