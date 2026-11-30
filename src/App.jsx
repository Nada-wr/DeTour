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
            background: "rgb(var(--surface-rgb))",
            color: "rgb(var(--ink-rgb))",
            border: "1px solid rgb(var(--ink-rgb) / 0.12)",
            borderRadius: "var(--radius-card)",
            boxShadow: "0 18px 40px -22px rgb(var(--ink-rgb) / 0.45)",
            fontFamily: "var(--font-body)",
            fontSize: "13px",
            lineHeight: "20px",
          },
        }}
      />
    </LangProvider>
  );
}
