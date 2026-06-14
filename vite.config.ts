import { defineConfig } from "vite";

export default defineConfig(({ command, mode }) => ({
  base: command === "build" && mode === "github-pages" ? "/MacroKeeptrack/" : "/",
  server: {
    host: "127.0.0.1",
  },
}));
