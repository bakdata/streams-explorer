import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import App from "./components/App";
import { loadFonts } from "./lib/fonts";

const queryClient = new QueryClient();

await loadFonts();
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>
);
