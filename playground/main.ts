import { mount } from "svelte";
import KitApp from "./svelte-kit/KitApp.svelte";
import "./styles.css";

mount(KitApp, {
  target: document.getElementById("root")!,
});
