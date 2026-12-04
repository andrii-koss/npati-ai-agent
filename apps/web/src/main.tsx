import "./session-fetch-install";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@fontsource/inter/300.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@npati/branding/theme.css";
import { App } from "./App";
import "./styles.css";
import { startTextSweep } from "./text-sweep";
import { preloadInterfaceLanguage } from "./i18n";
import { installStaleBuildRecovery } from "./PageErrorBoundary";

startTextSweep();
// After a deploy the previous build's page files are gone: reload once instead of failing to open a page.
installStaleBuildRecovery();

// The interface language is its own file (i18n/locale-loader.ts): load it first, so the app never paints in English
// before switching. A failed load renders in English rather than not at all.
void preloadInterfaceLanguage().finally(() => {
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
});

