import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

// Tests run without the Worker runtime: its AI binding always needs a Cloudflare login.
export default defineConfig({
  plugins: [react(), tailwindcss(), ...(process.env.VITEST ? [] : [cloudflare()])],
});
