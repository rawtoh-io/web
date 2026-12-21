import { createHighlighter, type Highlighter } from "shiki"

let instance: Highlighter | null = null

export async function getShiki(): Promise<Highlighter> {
  if (!instance) {
    instance = await createHighlighter({
      themes: ["github-dark"],
      langs: ["typescript", "json", "text", "rust"],
    })
  }
  return instance
}
