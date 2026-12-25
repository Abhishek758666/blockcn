import { mergeConfig } from "vite";
import config from "./vite.config.ts";

// Ship the docs iframe with the editor revision it was built against.
export default mergeConfig(config, {
  base: "/editor-preview/",
  publicDir: false,
  envDir: false,
  build: {
    outDir: "../docs/public/editor-preview",
    emptyOutDir: true,
    rolldownOptions: { input: "preview.html" },
  },
});
