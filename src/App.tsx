import { ModeToggle } from "@/components/mode-toggle";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Editor } from "@/components/editor/Editor";
import { useEditor } from "@/components/editor/useEditor";

function App() {
  const editor = useEditor();

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TooltipProvider>
        <div className="min-h-screen bg-background px-4 py-10 text-foreground">
          <div className="mx-auto max-w-3xl">
            <Editor editor={editor}>
              <div className="mb-4 flex items-center justify-end gap-2">
                <Editor.Export />
                <ModeToggle />
              </div>
              <Editor.Frame>
                <Editor.Content />
                <Editor.Chrome />
              </Editor.Frame>
              <Editor.Outline />
            </Editor>
          </div>
        </div>
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
