import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CODE_LENGTH } from "../shared/protocol.ts";
import { Home } from "./Home.tsx";
import { Room } from "./Room.tsx";
import "@fontsource/anton";
import "./style.css";

const code = new RegExp(`^/play/(\\w{${CODE_LENGTH}})/?$`).exec(location.pathname)?.[1]?.toUpperCase();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main>{code ? <Room code={code} /> : <Home />}</main>
  </StrictMode>,
);
