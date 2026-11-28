import { Toaster } from "sonner";
import { LangProvider } from "@/lib/i18n";
import Workspace from "@/components/workspace/Workspace";

export default function App() {
  return (
    <LangProvider>
      <Workspace />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "#FCFBF7",
            color: "#1A1F1A",
            border: "1px solid rgba(26,31,26,0.12)",
            borderRadius: "14px",
            boxShadow: "0 18px 40px -22px rgba(26,31,26,0.45)",
            fontFamily: "var(--font-body)",
            fontSize: "12.5px",
          },
        }}
      />
    </LangProvider>
  );
}
