import { ChevronDown, Languages } from "lucide-react"
import { m } from "../paraglide/messages.js"
import { getLocale, locales, setLocale } from "../paraglide/runtime.js"

const NAMES = { en: "English", fr: "Français" }

// Native <select> (keyboard + mobile pickers for free) with its own chrome;
// setLocale() navigates to the same page in the chosen locale.
export default function LocaleSelect({ className = "" }) {
  return (
    <div
      className={`relative inline-flex items-center text-muted-foreground transition-colors hover:text-foreground ${className}`}
    >
      <Languages
        className="pointer-events-none absolute left-2.5 h-4 w-4"
        aria-hidden="true"
      />
      <select
        aria-label={m.language_label()}
        value={getLocale()}
        onChange={(e) => setLocale(e.target.value as (typeof locales)[number])}
        className="h-9 cursor-pointer appearance-none rounded-lg border border-border bg-transparent pr-8 pl-9 text-sm leading-none text-inherit outline-none hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {locales.map((locale) => (
          <option
            key={locale}
            value={locale}
            className="bg-background text-foreground"
          >
            {NAMES[locale]}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5"
        aria-hidden="true"
      />
    </div>
  )
}
