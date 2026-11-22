import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AdminPage } from "./admin-page";
import { KitPage } from "./kit";
import { NewPage } from "./new-page";
import "./styles.css";

if (typeof window !== "undefined" && window.location.pathname === "/new") {
  window.history.replaceState({}, "", "/");
}

const path = window.location.pathname;
const Page = path === "/kit" ? KitPage : path === "/admin" ? AdminPage : NewPage;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
