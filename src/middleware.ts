import { defineMiddleware } from "astro:middleware"
import { paraglideMiddleware } from "./paraglide/server.js"

// Runs at build time too: gives each prerendered page the locale of its URL.
// A bare Request, because reading headers of a prerendered page warns.
export const onRequest = defineMiddleware((context, next) =>
  paraglideMiddleware(new Request(context.url), () => next())
)
