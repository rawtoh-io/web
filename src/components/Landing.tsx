import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  Activity,
  Archive,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Circle,
  Database,
  Folder,
  FolderOpen,
  LayoutGrid,
  MessageSquare,
  Play,
  Plug,
  Plus,
  Server,
  ShieldCheck,
  Sparkles,
  Search,
  Timer,
  User,
  Users,
  Video,
  X,
  Zap,
  Send,
  type LucideIcon,
} from "lucide-react"
import { m } from "../paraglide/messages.js"
import LocaleSelect from "./LocaleSelect"
import { localizeHref } from "../paraglide/runtime.js"

/* ─────────────── Data ─────────────── */

// Everything below mirrors what the app really shows: module slugs, event
// and method names come from the Twitch, OBS and Board manifests.

const NAV_LINKS = [
  {
    label: m.landing_nav_docs,
    href: "/docs/getting-started",
    isExternal: false,
  },
  {
    label: () => "GitHub",
    href: "https://github.com/rawtoh-io",
    isExternal: true,
  },
  {
    label: () => "Discord",
    href: "https://discord.gg/u7hywMkBah",
    isExternal: true,
  },
]

const CODE = {
  reply: [
    'import { event, module } from "rawtoh"',
    "",
    'await module("twitch").request("chat.say", {',
    "  message: `Hello ${event.payload.username}!`,",
    "})",
  ].join("\n"),
  replyTrigger: [
    'import { event } from "rawtoh"',
    "",
    'export default event.payload.message === "!hello"',
  ].join("\n"),
  raid: [
    'import { event, module } from "rawtoh"',
    "",
    'await module("obs").request("scene.set_current", {',
    '  sceneName: "Welcome",',
    "})",
    'await module("twitch").request("chat.shoutout", {',
    "  from_id: event.payload.broadcaster_id,",
    "  to_id: event.payload.raider_id,",
    "})",
  ].join("\n"),
  raidTrigger: [
    'import { event } from "rawtoh"',
    "",
    "// Small raids get the usual chat welcome instead",
    "export default event.payload.viewers >= 5",
  ].join("\n"),
  sub: [
    'import { event, module, storage } from "rawtoh"',
    "",
    'const subs = await storage.update("subs", (n) => (n ?? 0) + 1)',
    "",
    'await module("twitch").request("chat.say", {',
    "  message: `Thanks for the sub, ${event.payload.display_name}!`,",
    "})",
    'await module("board").notify("element.update_text", {',
    '  slug: "subs",',
    "  text: `Subs\\n${subs}`,",
    "})",
  ].join("\n"),
  subTrigger: "// Every subscription counts\nexport default true",
  format: [
    "export function greet(name) {",
    "  return `Hello, ${name}!`",
    "}",
  ].join("\n"),
  action: [
    'import { log, module } from "rawtoh"',
    "",
    '// A mod tapped "BRB" on the board',
    'await module("obs").request("scene.set_current", {',
    '  sceneName: "BRB",',
    "})",
    'await module("obs").request("input.set_mute", {',
    '  inputName: "Mic",',
    "  inputMuted: true,",
    "})",
    'await module("twitch").request("chat.say", {',
    '  message: "Be right back!",',
    "})",
    "",
    'log("BRB scene is live")',
  ].join("\n"),
  trigger: [
    'import { event } from "rawtoh"',
    "",
    "// Only the BRB button, not every tap on the board",
    'export default event.payload.element_slug === "brb"',
  ].join("\n"),
}

type Label = string | (() => string)

const text = (label: Label) => (typeof label === "string" ? label : label())

type TreeNode = {
  id: string
  kind: "folder" | "action" | "trigger" | "shared"
  label: Label
  isEnabled?: boolean
  /** What the editor shows when the node is opened in a tab. */
  code?: string
  children?: TreeNode[]
}

const HELLO_FOLDER: TreeNode = {
  id: "folder-hello",
  kind: "folder",
  label: "hello",
  children: [
    {
      id: "reply",
      kind: "action",
      label: "reply",
      isEnabled: true,
      code: CODE.reply,
      children: [
        {
          id: "reply-trigger",
          kind: "trigger",
          label: "twitch:chat.message",
          isEnabled: true,
          code: CODE.replyTrigger,
        },
      ],
    },
  ],
}

const EXPLORER_ROOT: TreeNode = {
  id: "root",
  kind: "folder",
  label: "/",
  children: [
    HELLO_FOLDER,
    {
      id: "folder-stream",
      kind: "folder",
      label: "stream",
      children: [
        {
          id: "brb",
          kind: "action",
          label: "brb",
          isEnabled: true,
          code: CODE.action,
          children: [
            {
              id: "brb-trigger",
              kind: "trigger",
              label: "board:board.click",
              isEnabled: true,
              code: CODE.trigger,
            },
          ],
        },
        {
          id: "raid-welcome",
          kind: "action",
          label: "raid-welcome",
          isEnabled: false,
          code: CODE.raid,
          children: [
            {
              id: "raid-welcome-trigger",
              kind: "trigger",
              label: "twitch:eventsub.channel_raid",
              isEnabled: true,
              code: CODE.raidTrigger,
            },
          ],
        },
        {
          id: "sub-thanks",
          kind: "action",
          label: "sub-thanks",
          isEnabled: true,
          code: CODE.sub,
          children: [
            {
              id: "sub-thanks-trigger",
              kind: "trigger",
              label: "twitch:chat.sub",
              isEnabled: true,
              code: CODE.subTrigger,
            },
          ],
        },
      ],
    },
    {
      id: "folder-utils",
      kind: "folder",
      label: "utils",
      children: [
        { id: "format", kind: "shared", label: "format", code: CODE.format },
      ],
    },
  ],
}

/** The explorer cut down to what the companion created, as shown in the mockup. */
const HELLO_SCRIPTS: TreeNode = { ...EXPLORER_ROOT, children: [HELLO_FOLDER] }

const DEFAULT_OPEN = [
  "root",
  "folder-hello",
  "reply",
  "folder-stream",
  "folder-utils",
]
const DEFAULT_TABS = ["brb", "brb-trigger"]

/** The rows to draw, top to bottom. `open: null` means everything is open. */
function visibleRows(
  node: TreeNode,
  open: Set<string> | null,
  depth = 0
): { node: TreeNode; depth: number }[] {
  const isOpen = open === null || open.has(node.id)
  return [
    { node, depth },
    ...(isOpen ? (node.children ?? []) : []).flatMap((child) =>
      visibleRows(child, open, depth + 1)
    ),
  ]
}

function findNode(node: TreeNode, id: string): TreeNode | undefined {
  if (node.id === id) return node
  for (const child of node.children ?? []) {
    const found = findNode(child, id)
    if (found) return found
  }
  return undefined
}

const findTab = (id: string) => findNode(EXPLORER_ROOT, id)

/** The tree cut down to the nodes whose name matches `query`, plus their ancestors. */
function pruneToSearch(node: TreeNode, query: string): TreeNode | undefined {
  const children = (node.children ?? []).flatMap(
    (child) => pruneToSearch(child, query) ?? []
  )
  const isMatch = text(node.label).toLowerCase().includes(query.toLowerCase())
  return children.length || isMatch ? { ...node, children } : undefined
}

/** Ids of the nodes above `id`, outermost first, or null if it isn't there. */
function ancestorsOf(node: TreeNode, id: string): string[] | null {
  if (node.id === id) return []
  for (const child of node.children ?? []) {
    const below = ancestorsOf(child, id)
    if (below) return [node.id, ...below]
  }
  return null
}

const FLOWS = [
  {
    module: "twitch",
    event: "chat.sub",
    title: m.landing_flow_sub_title,
    calls: [
      { module: "twitch", method: "chat.say", what: m.landing_flow_sub_thank },
      {
        module: "board",
        method: "element.update_text",
        what: m.landing_flow_sub_counter,
      },
    ],
  },
  {
    module: "twitch",
    event: "eventsub.channel_raid",
    title: m.landing_flow_raid_title,
    calls: [
      {
        module: "obs",
        method: "scene.set_current",
        what: m.landing_flow_raid_scene,
      },
      {
        module: "twitch",
        method: "chat.shoutout",
        what: m.landing_flow_raid_shoutout,
      },
    ],
  },
  {
    module: "board",
    event: "board.click",
    title: m.landing_flow_brb_title,
    calls: [
      {
        module: "obs",
        method: "scene.set_current",
        what: m.landing_flow_brb_scene,
      },
      {
        module: "obs",
        method: "input.set_mute",
        what: m.landing_flow_brb_mute,
      },
      {
        module: "twitch",
        method: "chat.say",
        what: m.landing_flow_brb_chat,
      },
    ],
  },
]

const PROCESSES = [
  {
    status: "ok",
    trigger: "board:board.click",
    duration: "184ms",
    ago: m.landing_processes_ago_now,
  },
  {
    status: "ok",
    trigger: "twitch:chat.sub",
    duration: "131ms",
    ago: m.landing_processes_ago_2_minutes,
  },
  {
    status: "error",
    trigger: "twitch:eventsub.channel_raid",
    duration: "57ms",
    ago: m.landing_processes_ago_6_minutes,
  },
] as const

const MODULE_CALLS = [
  { module: "obs", instance: "studio", method: "scene.set_current", ms: 41 },
  { module: "obs", instance: "studio", method: "input.set_mute", ms: 38 },
  { module: "twitch", instance: "main-bot", method: "chat.say", ms: 96 },
]

const LIVE_EVENTS = [
  { module: "twitch", instance: "main-bot", name: "chat.message" },
  { module: "board", instance: "main", name: "board.click", by: "Alex" },
  { module: "twitch", instance: "main-bot", name: "chat.sub" },
  { module: "obs", instance: "studio", name: "scene.current_changed" },
  { module: "twitch", instance: "main-bot", name: "eventsub.channel_follow" },
  { module: "board", instance: "main", name: "board.click", by: "Sam" },
  { module: "obs", instance: "studio", name: "input.mute_state_changed" },
  { module: "twitch", instance: "main-bot", name: "eventsub.channel_raid" },
  { module: "twitch", instance: "main-bot", name: "eventsub.channel_cheer" },
  { module: "obs", instance: "studio", name: "stream.state_changed" },
]

type BoardTile = {
  slug: string
  label: Label
  color: string
  col: string
  row: string
  type: "button" | "switch" | "text"
}

const BOARD_TILES: BoardTile[] = [
  {
    slug: "brb",
    label: "BRB",
    color: "#6c5ce7",
    col: "1",
    row: "1",
    type: "button",
  },
  {
    slug: "game",
    label: m.landing_board_tile_game,
    color: "#2563eb",
    col: "2",
    row: "1",
    type: "button",
  },
  {
    slug: "cam",
    label: m.landing_board_tile_cam,
    color: "#0891b2",
    col: "3",
    row: "1",
    type: "button",
  },
  {
    slug: "subs",
    label: "Subs",
    color: "#1f2937",
    col: "4",
    row: "1 / 3",
    type: "text",
  },
  {
    slug: "slow",
    label: m.landing_board_tile_slow,
    color: "#d97706",
    col: "1",
    row: "2",
    type: "button",
  },
  {
    slug: "shoutout",
    label: m.landing_board_tile_shoutout,
    color: "#7c3aed",
    col: "2 / 4",
    row: "2",
    type: "button",
  },
  {
    slug: "ad",
    label: m.landing_board_tile_ad,
    color: "#059669",
    col: "1",
    row: "3",
    type: "button",
  },
  {
    slug: "giveaway",
    label: m.landing_board_tile_giveaway,
    color: "#dc2626",
    col: "2 / 4",
    row: "3",
    type: "button",
  },
  {
    slug: "mods",
    label: m.landing_board_tile_mods,
    color: "#374151",
    col: "4",
    row: "3",
    type: "switch",
  },
]

const BOARD_TAPS = [
  { slug: "brb", by: "Alex" },
  { slug: "slow", by: "Sam" },
  { slug: "shoutout", by: "Alex" },
  { slug: "giveaway", by: "Sam" },
  { slug: "game", by: "Alex" },
]

const INSTANCES = [
  { module: "Twitch", name: "main-bot", latency: 38 },
  { module: "OBS Studio", name: "studio", latency: 12 },
  { module: "Board", name: "main", latency: 25 },
  { module: "MIDI", name: "x-touch", latency: 9 },
]

const AI_PROMPT = m.landing_companion_prompt_example

const REALTIME_STATS = [
  {
    value: m.landing_realtime_stat_script_value,
    label: m.landing_realtime_stat_script_label,
  },
  {
    value: m.landing_realtime_stat_obs_value,
    label: m.landing_realtime_stat_obs_label,
  },
  {
    value: m.landing_realtime_stat_polling_value,
    label: m.landing_realtime_stat_polling_label,
  },
]

const AI_POINTS = [
  {
    title: m.landing_ai_point_stack_title,
    desc: m.landing_ai_point_stack_description,
  },
  {
    title: m.landing_ai_point_tools_title,
    desc: m.landing_ai_point_tools_description,
  },
  {
    title: m.landing_ai_point_code_title,
    desc: m.landing_ai_point_code_description,
  },
  {
    title: m.landing_ai_point_regenerate_title,
    desc: m.landing_ai_point_regenerate_description,
  },
  {
    title: m.landing_ai_point_model_title,
    desc: m.landing_ai_point_model_description,
  },
]

const BOARD_POINTS = [
  {
    title: m.landing_board_point_layout_title,
    desc: m.landing_board_point_layout_description,
  },
  {
    title: m.landing_board_point_device_title,
    desc: m.landing_board_point_device_description,
  },
  {
    title: m.landing_board_point_event_title,
    desc: m.landing_board_point_event_description,
  },
  {
    title: m.landing_board_point_live_title,
    desc: m.landing_board_point_live_description,
  },
  {
    title: m.landing_board_point_accounts_title,
    desc: m.landing_board_point_accounts_description,
  },
]

const RELIABILITY_POINTS = [
  {
    title: m.landing_reliability_point_events_title,
    desc: m.landing_reliability_point_events_description,
  },
  {
    title: m.landing_reliability_point_down_title,
    desc: m.landing_reliability_point_down_description,
  },
  {
    title: m.landing_reliability_point_bridge_title,
    desc: m.landing_reliability_point_bridge_description,
  },
  {
    title: m.landing_reliability_point_sandbox_title,
    desc: m.landing_reliability_point_sandbox_description,
  },
]

const SOLO_POINTS = [
  {
    title: m.landing_solo_point_typed_title,
    desc: m.landing_solo_point_typed_description,
  },
  {
    title: m.landing_solo_point_server_title,
    desc: m.landing_solo_point_server_description,
  },
  {
    title: m.landing_solo_point_activity_title,
    desc: m.landing_solo_point_activity_description,
  },
  {
    title: m.landing_solo_point_phone_title,
    desc: m.landing_solo_point_phone_description,
  },
]

const OPEN_POINTS = [
  {
    title: m.landing_open_point_protocol_title,
    desc: m.landing_open_point_protocol_description,
  },
  {
    title: m.landing_open_point_sdk_title,
    desc: m.landing_open_point_sdk_description,
  },
  {
    title: m.landing_open_point_typed_title,
    desc: m.landing_open_point_typed_description,
  },
  {
    title: m.landing_open_point_key_title,
    desc: m.landing_open_point_key_description,
  },
]

const BEFORE_AFTER = [
  {
    before: m.landing_compare_idle_mods_before,
    after: m.landing_compare_idle_mods_after,
  },
  {
    before: m.landing_compare_obs_before,
    after: m.landing_compare_obs_after,
  },
  {
    before: m.landing_compare_deck_before,
    after: m.landing_compare_deck_after,
  },
]

const FEATURES = [
  {
    icon: Users,
    title: m.landing_features_roles_title,
    desc: m.landing_features_roles_description,
  },
  {
    icon: Server,
    title: m.landing_features_server_title,
    desc: m.landing_features_server_description,
  },
  {
    icon: Database,
    title: m.landing_features_storage_title,
    desc: m.landing_features_storage_description,
  },
  {
    icon: Timer,
    title: m.landing_features_cooldowns_title,
    desc: m.landing_features_cooldowns_description,
  },
  {
    icon: Archive,
    title: m.landing_features_shared_title,
    desc: m.landing_features_shared_description,
  },
  {
    icon: BrainCircuit,
    title: m.landing_features_ai_title,
    desc: m.landing_features_ai_description,
  },
]

const MODULES = [
  {
    icon: MessageSquare,
    name: "Twitch",
    href: "/docs/modules/twitch",
    desc: m.landing_modules_twitch_description,
    accent: "text-violet-400",
    accentBg: "bg-violet-500/10",
  },
  {
    icon: Video,
    name: "OBS Studio",
    href: "/docs/modules/obs",
    desc: m.landing_modules_obs_description,
    accent: "text-blue-400",
    accentBg: "bg-blue-500/10",
  },
  {
    icon: Users,
    name: "Discord",
    href: "/docs/modules/discord",
    desc: m.landing_modules_discord_description,
    accent: "text-indigo-400",
    accentBg: "bg-indigo-500/10",
  },
  {
    icon: Timer,
    name: "Cron",
    href: "/docs/modules/cron",
    desc: m.landing_modules_cron_description,
    accent: "text-amber-400",
    accentBg: "bg-amber-500/10",
  },
  {
    icon: LayoutGrid,
    name: m.landing_modules_board_name,
    href: "/docs/modules/board",
    desc: m.landing_modules_board_description,
    accent: "text-fuchsia-400",
    accentBg: "bg-fuchsia-500/10",
  },
  {
    icon: Plug,
    name: m.landing_modules_custom_name,
    href: "/docs/modules/create-your-own",
    desc: m.landing_modules_custom_description,
    accent: "text-emerald-400",
    accentBg: "bg-emerald-500/10",
  },
]

/* ─────────────── Code highlighting ─────────────── */

// Colours of the app's editor: Monaco's dark theme, plus the rawtoh globals
// the app tints with its own palette.
const RAWTOH_WORDS: Record<string, string> = {
  event: "var(--event-fg)",
  trigger: "var(--trigger-fg)",
  module: "var(--module-fg)",
  log: "var(--action-fg)",
  sleep: "var(--action-fg)",
  storage: "var(--action-fg)",
}
const KEYWORDS = new Set(["import", "from", "export", "default", "await"])
const LITERALS = new Set(["true", "false", "null", "const"])
const TOKEN = /(\/\/.*)|("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|([A-Za-z_]\w*)/g

function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of line.matchAll(TOKEN)) {
    const [text, comment, str, word] = m
    const color = comment
      ? "#6a9955"
      : str
        ? "#ce9178"
        : word && RAWTOH_WORDS[word]
          ? RAWTOH_WORDS[word]
          : word && KEYWORDS.has(word)
            ? "#c586c0"
            : word && LITERALS.has(word)
              ? "#569cd6"
              : undefined
    if (!color) continue
    out.push(line.slice(last, m.index))
    out.push(
      <span key={m.index} style={{ color }}>
        {text}
      </span>
    )
    last = m.index + text.length
  }
  out.push(line.slice(last))
  return out
}

function Code({
  code,
  marks,
}: {
  code: string
  marks?: Record<number, "added" | "removed">
}) {
  return (
    <pre className="overflow-x-auto bg-[#1e1e1e] py-4 font-mono text-[13px] leading-[1.55] text-[#d4d4d4]">
      {code.split("\n").map((line, i) => {
        const mark = marks?.[i + 1]
        return (
          <div
            key={i}
            className={
              mark === "added"
                ? "flex bg-emerald-500/15"
                : mark === "removed"
                  ? "flex bg-red-500/15"
                  : "flex"
            }
          >
            <span className="w-10 shrink-0 pr-4 text-right text-[#858585] select-none">
              {i + 1}
            </span>
            <span className="pr-4 whitespace-pre">{highlight(line)}</span>
          </div>
        )
      })}
    </pre>
  )
}

/* ─────────────── App pieces ─────────────── */

function ModuleBadge({
  module,
  instance,
}: {
  module: string
  instance?: string
}) {
  return (
    <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-module-bg px-2 text-xs font-medium whitespace-nowrap text-module-fg">
      {module}
      {instance && (
        <>
          <span className="opacity-40">›</span>
          {instance}
        </>
      )}
    </span>
  )
}

function KindIcon({
  kind,
  className,
}: {
  kind: "action" | "trigger" | "shared"
  className: string
}) {
  if (kind === "action")
    return <Play className={`text-action-fg ${className}`} />
  if (kind === "trigger")
    return <Zap className={`text-trigger-fg ${className}`} />
  return <Archive className={`text-shared-fg ${className}`} />
}

function markMatch(label: string, query: string) {
  const idx = label.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return label
  return (
    <>
      {label.slice(0, idx)}
      <mark className="bg-yellow-800 text-inherit">
        {label.slice(idx, idx + query.length)}
      </mark>
      {label.slice(idx + query.length)}
    </>
  )
}

function TreeRow({
  node,
  depth,
  isOpen,
  isSelected = false,
  highlight,
  onSelect,
  onToggle,
}: {
  node: TreeNode
  depth: number
  isOpen: boolean
  isSelected?: boolean
  highlight?: string
  /** Click on the row. Leave out for a tree that is only there to be read. */
  onSelect?: () => void
  /** Click on the chevron. */
  onToggle?: () => void
}) {
  const isOpenable = node.kind !== "trigger" && node.kind !== "shared"
  const Chevron = isOpen ? ChevronDown : ChevronRight
  return (
    <div
      className={`flex items-center p-1 ${isSelected ? "bg-primary/10" : ""} ${onSelect ? "cursor-pointer hover:bg-primary/5" : ""}`}
      {...(onSelect && {
        role: "button",
        tabIndex: 0,
        onClick: onSelect,
        onKeyDown: (e) => e.key === "Enter" && onSelect(),
      })}
    >
      {Array.from({ length: depth }, (_, i) => (
        <div
          key={i}
          className="relative w-5 shrink-0 self-stretch before:absolute before:-top-1 before:left-2 before:h-[calc(100%+8px)] before:border-l before:border-dotted before:border-muted-foreground/25 before:content-['']"
        />
      ))}
      <div
        className="flex w-5 shrink-0 items-center"
        onClick={(e) => {
          if (!isOpenable || !onToggle) return
          e.stopPropagation()
          onToggle()
        }}
      >
        {isOpenable && <Chevron className="size-4" />}
      </div>
      <div className="flex shrink-0 items-center">
        {node.kind === "folder" &&
          (isOpen ? (
            <FolderOpen className="size-5" />
          ) : (
            <Folder className="size-5" />
          ))}
        {(node.kind === "action" || node.kind === "trigger") && (
          <div className="relative">
            <div
              className={`absolute -top-1 -left-1 size-2 rounded-full ${node.isEnabled ? "bg-green-400" : "bg-red-400"}`}
            />
            <KindIcon kind={node.kind} className="size-5" />
          </div>
        )}
        {node.kind === "shared" && (
          <KindIcon kind={node.kind} className="size-5" />
        )}
      </div>
      <div className="flex items-center gap-1 pl-1 text-sm whitespace-nowrap">
        <span>
          {highlight
            ? markMatch(text(node.label), highlight)
            : text(node.label)}
        </span>
      </div>
    </div>
  )
}

function Frame({
  title,
  children,
  className = "",
}: {
  title: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-muted shadow-xl shadow-black/20 ${className}`}
    >
      <div className="flex h-10 items-center gap-2 border-b border-border px-3 text-xs font-medium text-muted-foreground">
        {title}
      </div>
      {children}
    </div>
  )
}

/**
 * The script editor, laid out as in the app and clickable the same way: the
 * explorer opens scripts in tabs, folders and chevrons fold, tabs close.
 */
function EditorMockup() {
  const [open, setOpen] = useState(() => new Set(DEFAULT_OPEN))
  const [tabs, setTabs] = useState(DEFAULT_TABS)
  const [activeId, setActiveId] = useState<string | undefined>(DEFAULT_TABS[0])
  const [search, setSearch] = useState("")
  const active = activeId ? findTab(activeId) : undefined
  const shownTree = search
    ? pruneToSearch(EXPLORER_ROOT, search)
    : EXPLORER_ROOT

  // Reveal the active script in the explorer, as the app does: whatever
  // made it active, the folders and actions above it open.
  useEffect(() => {
    const ancestors = activeId ? ancestorsOf(EXPLORER_ROOT, activeId) : null
    if (!ancestors) return
    setOpen((prev) =>
      ancestors.every((id) => prev.has(id))
        ? prev
        : new Set([...prev, ...ancestors])
    )
  }, [activeId])

  // Keep the active tab in view. Scrolls the strip only: scrollIntoView
  // would also drag the page to the mockup on load.
  const tabStrip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = tabStrip.current
    const tab = strip?.querySelector<HTMLElement>("[data-active]")
    if (!strip || !tab) return
    const left = tab.offsetLeft
    const right = left + tab.offsetWidth
    if (left < strip.scrollLeft) strip.scrollLeft = left
    else if (right > strip.scrollLeft + strip.clientWidth)
      strip.scrollLeft = right - strip.clientWidth
  }, [activeId, tabs])

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const openFile = (id: string) => {
    setTabs((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setActiveId(id)
  }

  const closeTab = (id: string) => {
    const next = tabs.filter((t) => t !== id)
    if (activeId === id)
      setActiveId(next[Math.min(tabs.indexOf(id), next.length - 1)])
    setTabs(next)
  }

  return (
    <div className="flex h-[27rem] gap-1 rounded-xl border border-border bg-background p-2 text-left shadow-2xl shadow-black/40">
      <div className="group/explorer hidden w-72 shrink-0 flex-col overflow-hidden rounded-lg bg-muted md:flex">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
          <span className="text-xs font-medium text-muted-foreground">
            {m.landing_editor_explorer()}
          </span>
          <div className="ml-auto flex items-center gap-2 text-muted-foreground opacity-0 transition-opacity group-hover/explorer:opacity-100">
            <Plus className="size-3.5" />
            <ChevronsUpDown className="size-3.5" />
            <ChevronsDownUp className="size-3.5" />
          </div>
        </div>
        <div className="shrink-0 border-b border-border p-2">
          <label className="flex h-9 items-center gap-2 rounded-md border border-border bg-background/40 px-3 text-sm text-muted-foreground focus-within:border-ring">
            <Search className="size-4 shrink-0" />
            <input
              value={search}
              placeholder={m.landing_editor_search()}
              aria-label={m.landing_editor_search()}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setSearch("")}
              className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-2">
          {shownTree ? (
            // A search shows every match: the whole pruned tree is open.
            visibleRows(shownTree, search ? null : open).map(
              ({ node, depth }) => (
                <TreeRow
                  key={node.id}
                  node={node}
                  depth={depth}
                  isOpen={Boolean(search) || open.has(node.id)}
                  isSelected={node.id === activeId}
                  highlight={search || undefined}
                  onSelect={() =>
                    node.kind === "folder" ? toggle(node.id) : openFile(node.id)
                  }
                  onToggle={() => toggle(node.id)}
                />
              )
            )
          ) : (
            <p className="p-2 text-sm text-muted-foreground">
              {m.landing_editor_no_results()}
            </p>
          )}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg bg-muted">
        <div className="flex shrink-0 items-center border-b border-border">
          <div
            ref={tabStrip}
            className="relative flex min-w-0 flex-1 [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((id) => {
              const tab = findTab(id)
              if (!tab || tab.kind === "folder") return null
              return (
                <div
                  key={id}
                  data-active={id === activeId || undefined}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveId(id)}
                  onKeyDown={(e) => e.key === "Enter" && setActiveId(id)}
                  className={`flex h-12 shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 text-sm whitespace-nowrap transition-colors ${id === activeId ? "border-b-primary text-foreground" : "border-b-transparent text-muted-foreground hover:text-foreground"}`}
                >
                  <KindIcon kind={tab.kind} className="size-3.5 shrink-0" />
                  {text(tab.label)}
                  <button
                    type="button"
                    aria-label={m.landing_editor_close_tab({
                      name: text(tab.label),
                    })}
                    className="ml-1 rounded-sm p-0.5 hover:bg-background/60"
                    onClick={(e) => {
                      e.stopPropagation()
                      closeTab(id)
                    }}
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )
            })}
          </div>
          <div className="flex h-12 shrink-0 items-center gap-4 px-4">
            {(active?.kind === "action" || active?.kind === "trigger") && (
              <Activity className="size-4" />
            )}
            <BookOpen className="size-4" />
          </div>
        </div>
        {active?.code ? (
          <div className="min-h-0 flex-1 overflow-auto bg-[#1e1e1e]">
            <Code code={active.code} />
          </div>
        ) : (
          <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {m.landing_editor_empty()}
          </p>
        )}
      </div>
    </div>
  )
}

/** "Recent processes", with one run open on its Logs tab. */
function ProcessesMockup() {
  return (
    <Frame title={m.landing_processes_title()}>
      {PROCESSES.map((p, i) => (
        <div key={p.trigger}>
          <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs">
            <ChevronRight
              className={`size-3 shrink-0 text-muted-foreground ${i === 0 ? "rotate-90" : ""}`}
            />
            {p.status === "ok" ? (
              <Check className="size-3.5 shrink-0 text-green-500" />
            ) : (
              <X className="size-3.5 shrink-0 text-destructive" />
            )}
            <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-trigger-bg px-2 font-medium text-trigger-fg">
              {p.trigger}
            </span>
            <span className="shrink-0 text-muted-foreground">{p.duration}</span>
            <span className="ml-auto hidden shrink-0 text-muted-foreground sm:inline">
              {p.ago()}
            </span>
          </div>
          {i === 0 && (
            <div className="border-b border-border bg-background/40">
              <div className="flex h-8 items-center gap-1 border-b border-border px-2 text-[11px]">
                <span className="px-2 text-muted-foreground">
                  {m.landing_processes_tab_event()}
                </span>
                <span className="border-b-2 border-b-primary px-2 py-1.5">
                  {m.landing_processes_logs()}{" "}
                  <span className="text-muted-foreground">(4)</span>
                </span>
              </div>
              <div className="border-b border-border px-3 py-2">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {m.landing_processes_module_calls()}
                </span>
                <div className="mt-1 flex flex-col gap-1.5">
                  {MODULE_CALLS.map((call) => (
                    <div
                      key={call.method}
                      className="flex items-center gap-1.5 text-[11px]"
                    >
                      <ChevronRight className="size-2.5 shrink-0 text-muted-foreground" />
                      <Circle className="size-1.5 shrink-0 fill-current text-green-500" />
                      <span className="inline-flex h-5 shrink-0 items-center rounded-full border border-border px-2 text-xs font-medium">
                        request
                      </span>
                      <ModuleBadge
                        module={call.module}
                        instance={call.instance}
                      />
                      <span className="truncate text-action-fg">
                        {call.method}
                      </span>
                      <span className="ml-auto shrink-0 text-muted-foreground">
                        {call.ms}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-3 py-2">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {m.landing_processes_logs()}
                </span>
                <pre className="mt-1 font-mono text-[11px] text-foreground/70">
                  BRB scene is live
                </pre>
              </div>
            </div>
          )}
        </div>
      ))}
    </Frame>
  )
}

/** "Recent events", fed by a loop of real event names. */
function EventsMockup() {
  const [items, setItems] = useState(LIVE_EVENTS.slice(0, 6))
  const idx = useRef(6)

  useEffect(() => {
    const id = setInterval(() => {
      setItems((prev) => {
        const next = LIVE_EVENTS[idx.current % LIVE_EVENTS.length]!
        idx.current++
        return [next, ...prev.slice(0, 5)]
      })
    }, 1800)
    return () => clearInterval(id)
  }, [])

  return (
    <Frame
      title={
        <>
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          {m.landing_events_title()}
        </>
      }
    >
      {items.map((e, i) => (
        <div
          key={`${e.name}-${i}`}
          className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs last:border-b-0"
        >
          <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
          <ModuleBadge module={e.module} instance={e.instance} />
          <span className="truncate font-medium text-event-fg">{e.name}</span>
          {e.by && (
            <span className="shrink-0 text-muted-foreground">
              {m.landing_events_by({ name: e.by })}
            </span>
          )}
        </div>
      ))}
    </Frame>
  )
}

const COMPANION_TOOLS = [
  "listTree",
  "createAction",
  "createTrigger",
  "openNode",
]

/** The companion panel: one request, the tools it ran, and what it left in the explorer. */
function CompanionMockup() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="rounded-xl border border-border bg-background p-4 shadow-xl shadow-black/20">
        <div className="flex items-center gap-2 border-b border-border pb-3 text-sm font-semibold">
          <Sparkles className="size-4 text-automation-fg" />
          {m.landing_companion_title()}
        </div>
        <div className="mt-4 flex flex-col gap-3 text-sm">
          <div className="ml-8 self-end rounded-lg bg-primary px-3 py-2 text-primary-foreground">
            {AI_PROMPT()}
          </div>
          <div className="mr-8 flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-1.5 font-mono text-xs text-muted-foreground">
              {COMPANION_TOOLS.map((tool) => (
                <span
                  key={tool}
                  className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5"
                >
                  <Check className="size-3" />
                  {tool}
                </span>
              ))}
            </div>
            <p className="leading-relaxed">{m.landing_companion_reply()}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          <span className="flex-1 truncate">
            {m.landing_companion_placeholder()}
          </span>
          <Send className="size-4 shrink-0" />
        </div>
      </div>
      <Frame title={m.landing_editor_explorer()}>
        <div className="p-2">
          {visibleRows(HELLO_SCRIPTS, null).map(({ node, depth }) => (
            <TreeRow key={node.id} node={node} depth={depth} isOpen />
          ))}
        </div>
      </Frame>
    </div>
  )
}

/** A board as operators see it, with the events it sends to Rawtoh. */
function BoardMockup() {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 2400)
    return () => clearInterval(id)
  }, [])

  const tap = BOARD_TAPS[tick % BOARD_TAPS.length]!
  const previous =
    BOARD_TAPS[(tick + BOARD_TAPS.length - 1) % BOARD_TAPS.length]!
  const subs = 128 + Math.floor(tick / 2)

  return (
    <div className="space-y-3" aria-hidden>
      <div className="overflow-hidden rounded-xl border border-border shadow-xl shadow-black/20">
        <div
          className="grid h-72 grid-cols-4 grid-rows-3 gap-1 p-1"
          style={{ backgroundColor: "#0f0f0f" }}
        >
          {BOARD_TILES.map((tile) => (
            <div
              key={tile.slug}
              className={`flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-md px-1 text-center text-sm font-semibold whitespace-pre-line text-white ring-1 ring-white/10 transition-all duration-200 select-none ring-inset ${tile.slug === tap.slug ? "scale-95 brightness-75" : ""}`}
              style={{
                backgroundColor: tile.color,
                gridColumn: tile.col,
                gridRow: tile.row,
              }}
            >
              {tile.type === "text"
                ? `${text(tile.label)}\n${subs}`
                : text(tile.label)}
            </div>
          ))}
        </div>
      </div>
      <Frame title={m.landing_events_title()}>
        {[tap, previous].map((t, i) => (
          <div
            key={`${t.slug}-${i}`}
            className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs last:border-b-0"
            style={{ opacity: 1 - i * 0.45 }}
          >
            <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
            <ModuleBadge module="board" instance="main" />
            <span className="font-medium text-event-fg">board.click</span>
            <span className="truncate font-mono text-muted-foreground">
              {t.slug}
            </span>
            <span className="ml-auto shrink-0 text-muted-foreground">
              {m.landing_events_by({ name: t.by })}
            </span>
          </div>
        ))}
      </Frame>
    </div>
  )
}

/** The three flows in plain words: pick what happens, see what Rawtoh does. */
function HeroMockup() {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setActive((i) => (i + 1) % FLOWS.length), 3500)
    return () => clearInterval(id)
  }, [])

  const label = "mb-3 text-xs font-semibold tracking-wide uppercase"
  // Same min-h on both cards: the "then" list changes size between flows, nothing below may jump.
  const card =
    "min-h-64 flex-1 space-y-2 rounded-xl border border-border bg-card p-4 shadow-xl shadow-black/20"

  return (
    <div className="mx-auto grid max-w-3xl gap-4 text-left sm:grid-cols-[1fr_auto_1fr]">
      <div className="flex flex-col">
        <div className={`${label} text-event-fg`}>
          {m.landing_hero_demo_when()}
        </div>
        <div className={card}>
          {FLOWS.map((flow, i) => (
            <button
              key={flow.event}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={`block w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors ${i === active ? "border-ring bg-background/60 text-foreground" : "border-border/40 text-muted-foreground hover:text-foreground"}`}
            >
              <div className="flex items-center gap-1.5 text-xs">
                <ModuleBadge module={flow.module} />
                <span className="font-mono text-event-fg">{flow.event}</span>
              </div>
              <div className="mt-1">{flow.title()}</div>
            </button>
          ))}
        </div>
      </div>
      <ChevronRight className="mx-auto size-6 rotate-90 self-center text-muted-foreground sm:mt-7 sm:rotate-0" />
      <div className="flex flex-col">
        <div className={`${label} text-action-fg`}>
          {m.landing_hero_demo_then()}
        </div>
        <div className={card}>
          {FLOWS[active]!.calls.map((call) => (
            <div
              key={call.method}
              className="rounded-lg border border-border/40 bg-background/60 px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-1.5 text-xs">
                <ModuleBadge module={call.module} />
                <span className="font-mono text-action-fg">{call.method}</span>
              </div>
              <div className="mt-1">{call.what()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** The "Module instances" table. */
function InstancesMockup() {
  return (
    <Frame title={m.landing_instances_title()} className="text-left">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="px-4 py-2.5 font-medium">
              {m.landing_instances_column_module()}
            </th>
            <th className="px-4 py-2.5 font-medium">
              {m.landing_instances_column_name()}
            </th>
            <th className="px-4 py-2.5 font-medium">
              {m.landing_instances_column_status()}
            </th>
          </tr>
        </thead>
        <tbody>
          {INSTANCES.map((row) => (
            <tr key={row.name} className="border-b border-border last:border-0">
              <td className="px-4 py-2.5 font-medium">{text(row.module)}</td>
              <td className="px-4 py-2.5">{row.name}</td>
              <td className="px-4 py-2.5">
                <span className="inline-flex h-5 items-center gap-1 rounded-full border border-green-800 bg-green-950 px-2 text-xs font-medium text-green-400">
                  <Circle className="size-2 fill-current" />
                  {row.latency}ms
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  )
}

function Glow() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute top-0 left-1/2 h-[800px] w-[500px] -translate-x-1/2 rounded-full bg-violet-400/15 blur-[120px]" />
      <div className="absolute top-1/4 left-1/3 h-[400px] w-[400px] -translate-x-1/2 rounded-full bg-blue-400/12 blur-[100px]" />
      <div className="absolute right-1/4 bottom-0 h-[500px] w-[400px] rounded-full bg-emerald-400/12 blur-[100px]" />
    </div>
  )
}

function Pill({
  children,
  className,
}: {
  children: ReactNode
  className: string
}) {
  return (
    <div
      className={`mb-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${className}`}
    >
      {children}
    </div>
  )
}

function Points({
  points,
  className,
}: {
  points: { title: () => string; desc: () => string }[]
  className: string
}) {
  return (
    <ul className="mt-8 space-y-4">
      {points.map((point) => (
        <li key={point.title()} className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${className}`}
          >
            <Check className="size-3.5" />
          </span>
          <span className="text-sm text-muted-foreground">
            <strong className="text-foreground">{point.title()}</strong> —{" "}
            {point.desc()}
          </span>
        </li>
      ))}
    </ul>
  )
}

function SectionHeader({
  pill,
  icon: Icon,
  color,
  title,
  description,
}: {
  pill: string
  icon: LucideIcon
  color: string
  title: string
  description?: string
}) {
  return (
    <div className="max-w-2xl">
      <Pill className={color}>
        <Icon className="size-3" />
        {pill}
      </Pill>
      <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {description && (
        <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}

function Section({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <section id={id} className="border-t border-border py-24 sm:py-32">
      <div className="mx-auto max-w-5xl px-6">{children}</div>
    </section>
  )
}

function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-6 py-4">
        <a
          href={localizeHref("/")}
          className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight"
        >
          <img src="/logo.svg" alt="Rawtoh" className="h-7 w-7" />
          Rawtoh.
        </a>

        <div className="hidden items-center gap-4 sm:flex">
          {NAV_LINKS.map(({ label, href, isExternal }) => (
            <a
              key={href}
              href={isExternal ? href : localizeHref(href)}
              {...(isExternal
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
            >
              {label()}
            </a>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden sm:block">
            <LocaleSelect />
          </span>
          <a
            href="https://app.rawtoh.io"
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90 sm:px-4 sm:py-2"
          >
            {m.landing_cta_try_free()}
          </a>
          <button
            type="button"
            onClick={() => setIsMenuOpen((wasOpen) => !wasOpen)}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            aria-label={
              isMenuOpen
                ? m.landing_nav_close_menu()
                : m.landing_nav_open_menu()
            }
            className="-mr-2 rounded-lg p-2 text-muted-foreground transition-colors hover:text-foreground sm:hidden"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              className="h-5 w-5"
              aria-hidden
            >
              {isMenuOpen ? (
                <>
                  <path d="M6 6l12 12" />
                  <path d="M18 6L6 18" />
                </>
              ) : (
                <>
                  <path d="M4 7h16" />
                  <path d="M4 12h16" />
                  <path d="M4 17h16" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {isMenuOpen && (
        <div
          id="mobile-menu"
          className="border-t border-border px-6 py-2 sm:hidden"
        >
          {NAV_LINKS.map(({ label, href, isExternal }) => (
            <a
              key={href}
              href={isExternal ? href : localizeHref(href)}
              {...(isExternal
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              onClick={() => setIsMenuOpen(false)}
              className="block py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {label()}
            </a>
          ))}
          <LocaleSelect className="mt-2" />
        </div>
      )}
    </nav>
  )
}

/* ─────────────── Main ─────────────── */

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="relative overflow-hidden pt-24 pb-20 sm:pt-32 sm:pb-28">
          <Glow />
          <div className="mx-auto max-w-5xl px-6 text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-sm text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {m.landing_hero_badge()}
            </div>
            <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.5rem] lg:leading-[1.1]">
              {m.landing_hero_title_before()}{" "}
              <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent sm:block">
                {m.landing_hero_title_highlight()}
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {m.landing_hero_description()}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <a
                href="https://app.rawtoh.io"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                {m.landing_cta_try_free()} <span aria-hidden>→</span>
              </a>
              <a
                href={localizeHref("/docs/getting-started")}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-6 py-3 text-sm font-medium transition-colors hover:bg-accent"
              >
                {m.landing_cta_read_docs()}
              </a>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {m.landing_hero_free_note()}
            </p>
            <div className="mt-16">
              <HeroMockup />
            </div>
            <dl className="mx-auto mt-12 grid max-w-3xl gap-4 text-left sm:grid-cols-3">
              {REALTIME_STATS.map((s) => (
                <div
                  key={s.label()}
                  className="rounded-xl border border-border bg-card/50 px-5 py-4"
                >
                  <dt className="text-2xl font-bold tracking-tight">
                    {s.value()}
                  </dt>
                  <dd className="mt-1 text-sm text-muted-foreground">
                    {s.label()}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground/70">
              {m.landing_realtime_stat_note()}
            </p>
          </div>
        </section>

        {/* ── Board ── */}
        <Section>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Pill className="border-fuchsia-500/20 bg-fuchsia-500/10 text-fuchsia-400">
                <LayoutGrid className="size-3" />
                {m.landing_board_pill()}
              </Pill>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {m.landing_board_title()}
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
                {m.landing_board_description()}
              </p>
              <Points
                points={BOARD_POINTS}
                className="bg-fuchsia-500/10 text-fuchsia-400"
              />
            </div>
            <BoardMockup />
          </div>
        </Section>

        {/* ── Scripting ── */}
        <Section>
          <div className="max-w-2xl">
            <Pill className="border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
              <Play className="size-3" />
              {m.landing_scripting_pill()}
            </Pill>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {m.landing_scripting_title()}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
              {m.landing_scripting_description()}
            </p>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center rounded-md bg-module-bg px-2.5 py-1 font-medium text-module-fg">
              {m.landing_loop_module()}
            </span>
            <span className="text-muted-foreground">
              {m.landing_loop_emits()}
            </span>
            <span className="inline-flex items-center rounded-md bg-event-bg px-2.5 py-1 font-medium text-event-fg">
              {m.landing_loop_event()}
            </span>
            <span className="text-muted-foreground">
              {m.landing_loop_matches()}
            </span>
            <span className="inline-flex items-center rounded-md bg-trigger-bg px-2.5 py-1 font-medium text-trigger-fg">
              {m.landing_loop_trigger()}
            </span>
            <span className="text-muted-foreground">
              {m.landing_loop_runs()}
            </span>
            <span className="inline-flex items-center rounded-md bg-action-bg px-2.5 py-1 font-medium text-action-fg">
              {m.landing_loop_action()}
            </span>
          </div>
          <div className="mt-12">
            <EditorMockup />
          </div>
        </Section>

        {/* ── Activity ── */}
        <Section>
          <div className="max-w-2xl">
            <Pill className="border-blue-500/20 bg-blue-500/10 text-blue-400">
              <Activity className="size-3" />
              {m.landing_activity_pill()}
            </Pill>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {m.landing_activity_title()}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
              {m.landing_activity_description()}
            </p>
          </div>
          <div className="mt-12 grid items-start gap-8 lg:grid-cols-2">
            <EventsMockup />
            <ProcessesMockup />
          </div>
        </Section>

        {/* ── AI ── */}
        <Section>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Pill className="border-violet-500/20 bg-violet-500/10 text-violet-400">
                <Sparkles className="size-3" />
                {m.landing_ai_pill()}
              </Pill>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {m.landing_ai_title()}
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
                {m.landing_ai_description()}
              </p>
              <Points
                points={AI_POINTS}
                className="bg-violet-500/10 text-violet-400"
              />
              <p className="mt-8 text-sm text-muted-foreground">
                <a
                  href={localizeHref("/docs/ai")}
                  className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-violet-400"
                >
                  {m.landing_ai_docs_link()}
                </a>
              </p>
            </div>
            <CompanionMockup />
          </div>
        </Section>

        {/* ── Modules ── */}
        <Section>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Pill className="border-violet-500/20 bg-violet-500/10 text-module-fg">
                <Plug className="size-3" />
                {m.landing_modules_pill()}
              </Pill>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {m.landing_modules_title()}
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
                {m.landing_modules_description()}
              </p>
            </div>
            <InstancesMockup />
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => (
              <a
                key={mod.href}
                href={localizeHref(mod.href)}
                className="group rounded-xl border border-border bg-card p-6 shadow-xl shadow-black/5 transition hover:border-ring hover:bg-accent"
              >
                <div
                  className={`mb-4 flex size-10 items-center justify-center rounded-xl ${mod.accentBg} ${mod.accent}`}
                >
                  <mod.icon className="size-5" />
                </div>
                <h3 className="text-base font-semibold">{text(mod.name)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {mod.desc()}
                </p>
              </a>
            ))}
          </div>
        </Section>

        {/* ── Your own modules ── */}
        <Section id="your-modules">
          <SectionHeader
            pill={m.landing_open_pill()}
            icon={Plug}
            color="border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
            title={m.landing_open_title()}
            description={m.landing_open_description()}
          />
          <Points
            points={OPEN_POINTS}
            className="bg-emerald-500/10 text-emerald-400"
          />
          <p className="mt-8 text-sm text-muted-foreground">
            <a
              href={localizeHref("/docs/modules/create-your-own")}
              className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-emerald-400"
            >
              {m.landing_open_docs_link()}
            </a>
          </p>
        </Section>

        {/* ── Features ── */}
        <Section>
          <SectionHeader
            pill={m.landing_features_pill()}
            icon={LayoutGrid}
            color="border-indigo-500/20 bg-indigo-500/10 text-indigo-400"
            title={m.landing_features_title()}
            description={m.landing_features_subtitle()}
          />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title()}
                className="rounded-xl border border-border bg-card p-6 shadow-xl shadow-black/5"
              >
                <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <f.icon className="size-5" />
                </div>
                <h3 className="text-base font-semibold">{f.title()}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {f.desc()}
                </p>
              </div>
            ))}
          </div>
        </Section>

        {/* ── Reliability ── */}
        <Section id="reliability">
          <SectionHeader
            pill={m.landing_reliability_pill()}
            icon={ShieldCheck}
            color="border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
            title={m.landing_reliability_title()}
            description={m.landing_reliability_description()}
          />
          <Points
            points={RELIABILITY_POINTS}
            className="bg-emerald-500/10 text-emerald-400"
          />
          <p className="mt-8 text-sm text-muted-foreground">
            <a
              href={localizeHref("/docs/security")}
              className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-emerald-400"
            >
              {m.landing_reliability_docs_link()}
            </a>
          </p>
        </Section>

        {/* ── Before / After ── */}
        <Section>
          <SectionHeader
            pill={m.landing_compare_pill()}
            icon={Users}
            color="border-rose-500/20 bg-rose-500/10 text-rose-400"
            title={m.landing_compare_title()}
            description={m.landing_compare_subtitle()}
          />
          <div className="mt-12 space-y-4">
            {BEFORE_AFTER.map((item) => (
              <div key={item.before()} className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-4 rounded-xl border border-border bg-card/50 px-6 py-4">
                  <span className="shrink-0 text-sm font-medium text-destructive/80">
                    {m.landing_compare_before_label()}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {item.before()}
                  </span>
                </div>
                <div className="flex items-center gap-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-6 py-4">
                  <span className="shrink-0 text-sm font-medium text-emerald-400">
                    {m.landing_compare_after_label()}
                  </span>
                  <span className="text-sm">{item.after()}</span>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* ── Solo ── */}
        <Section>
          <SectionHeader
            pill={m.landing_solo_pill()}
            icon={User}
            color="border-amber-500/20 bg-amber-500/10 text-amber-400"
            title={m.landing_solo_title()}
            description={m.landing_solo_description()}
          />
          <Points
            points={SOLO_POINTS}
            className="bg-amber-500/10 text-amber-400"
          />
        </Section>

        {/* ── CTA ── */}
        <section className="border-t border-border py-24 sm:py-32">
          <div className="mx-auto max-w-5xl px-6 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {m.landing_final_cta_title()}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              {m.landing_final_cta_description()}
            </p>
            <div className="mt-10 flex flex-col items-center gap-4">
              <a
                href="https://app.rawtoh.io"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-8 py-4 text-base font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                {m.landing_final_cta_button()} <span aria-hidden>→</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <span className="flex items-center gap-2 text-sm font-medium tracking-tight">
            <img src="/logo.svg" alt="Rawtoh" className="h-5 w-5" />
            Rawtoh.
          </span>
          <div className="flex gap-6">
            <a
              href={localizeHref("/docs/getting-started")}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {m.landing_nav_docs()}
            </a>
            <a
              href="https://github.com/rawtoh-io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              GitHub
            </a>
            <a
              href="https://discord.gg/u7hywMkBah"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Discord
            </a>
          </div>
          <span className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Rawtoh
          </span>
        </div>
      </footer>
    </div>
  )
}
