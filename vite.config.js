import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// IMPORTANT: `base` must match your repo name for GitHub Pages to load assets.
// If your repo is github.com/<user>/wordle-endless, base is "/wordle-endless/".
// If you deploy to a custom domain or a <user>.github.io root repo, set base: "/".
export default defineConfig({
  plugins: [react()],
  base: "/wordle-endless/",
});
