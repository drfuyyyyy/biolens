import "./lib/backendAuth"; // installe l'intercepteur de token AVANT tout appel réseau
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
