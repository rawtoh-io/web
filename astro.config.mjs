// @ts-check
import { defineConfig } from "astro/config"
import react from "@astrojs/react"
import tailwindcss from "@tailwindcss/vite"
import { paraglideVitePlugin } from "@inlang/paraglide-js"

// https://astro.build/config
export default defineConfig({
  site: "https://www.rawtoh.io",
  server: {
    port: 10002,
  },
  vite: {
    plugins: [
      tailwindcss(),
      // Locale comes from the URL: `/` is English, `/fr/` is French. `cookie`
      // is never read before `url`; it is there so the language select
      // records the choice for nginx's first-visit redirect.
      paraglideVitePlugin({
        project: "./project.inlang",
        outdir: "./src/paraglide",
        strategy: ["url", "cookie", "baseLocale"],
      }),
    ],
  },
  integrations: [react()],
})
