import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Missing #root element");

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// PWA service worker registration is injected by vite-plugin-pwa at build time
// (virtual:pwa-register). Guarded so dev mode without the plugin still works,
// and skipped inside the Android WebView shell (synthetic https://gpa.local
// origin), where service workers are neither needed nor supported.
const isAndroidShell = typeof window !== "undefined" && window.location.hostname === "gpa.local";
if (!isAndroidShell) {
  import("virtual:pwa-register")
    .then(({ registerSW }) => registerSW({ immediate: true }))
    .catch(() => undefined);
}
