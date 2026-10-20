import { createRoot } from "react-dom/client";
import logoUrl from "../../assets/agua-logo.svg";
import { App } from "./App.tsx";
import "./styles.css";

const favicon = document.createElement("link");
favicon.rel = "icon";
favicon.type = "image/svg+xml";
favicon.href = logoUrl;
document.head.append(favicon);

// No StrictMode: demos count renders, and StrictMode's double render would make those counts lie.
createRoot(document.getElementById("root") as HTMLElement).render(<App logoUrl={logoUrl} />);
