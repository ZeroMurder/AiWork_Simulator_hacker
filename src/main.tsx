import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/sidebar.css";
import "./styles/map.css";
import "./styles/deck.css";
import "./styles/dialogs.css";
import "./styles/small.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
