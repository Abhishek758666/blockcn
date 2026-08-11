import { ModeToggle } from "@/components/mode-toggle";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Editor } from "@/components/editor/Editor";

function App() {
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
            <div className="mb-4 flex justify-end">
              <ModeToggle />
            </div>
            <Editor />
          </div>
        </div>
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
