import type { APIRoute } from "astro"

const pages = Object.keys(import.meta.glob("./**/*.astro"))

export const GET: APIRoute = ({ site }) => {
  const urls = pages
    // Trailing slash: nginx serves each page as <path>/index.html.
    .map((file) => file.slice(1).replace(/(\/index)?\.astro$/, "") + "/")
    .sort()
    .map((path) => `<url><loc>${new URL(path, site)}</loc></url>`)

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
    { headers: { "Content-Type": "application/xml" } }
  )
}
