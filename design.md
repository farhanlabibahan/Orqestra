# Orqestra Design System

Version 3.5 (grey page with one large rounded white content card, an aqua brand panel on welcome and sign-in, a floating quick-action pill; aqua blue as the accent on neutral backgrounds; typefaces Haffer and Perfectly Nineties, as used by Micro). Applies to every screen. Goal: calm, minimal, professional, and usable as a desktop app (Tauri shell around the Next.js app) as well as in a browser. The product handles people's records, so the interface stays quiet and trustworthy, and AI-written content is always labelled.

## 1. Reference and what is taken from it

Reference image: the "Sofa cake / My storehouse" screen. Observed: a large white card with very round corners on a light grey page; a coloured organic-shaped panel with a big bold white geometric headline; floating 3D objects; a white content area with a plain title and a table whose header is small uppercase text, rows with generous height and a "+" action at the right; a floating pill toolbar with small outline icons and one dark rounded-square primary button holding an arrow; icon buttons in a pale grey-blue square; a small yellow avatar at the top right; a thin step indicator at the bottom left.

| Taken | Left out |
|---|---|
| One aqua blue as the brand colour (an accent, never a background wash) | 3D objects, blur, drop-shadow depth, product imagery |
| Light grey page, white card, very round corners | The organic blob as a general decoration (kept only on sign-in) |
| Bold geometric sans headings, plenty of white space | Retail wording |
| Small uppercase table headers, tall rows, a quiet "+" style row action | Row thumbnails |
| Dark charcoal rounded primary button | Any second accent colour |
| Floating pill toolbar for page actions | Yellow avatar (initials in a tint circle instead) |
| Pale grey-blue square icon buttons | Unlabelled icons: every icon button has a visible label or tooltip |
| Thin step indicator | |

## 2. Principles

1. One brand colour (aqua blue) and one action colour (deep teal). Nothing else is coloured unless it carries a status.
2. Quiet surfaces: white cards on a light grey page, thin borders, shadows only on floating elements and on hover.
   Motion is smooth and short: it explains change (a panel opening, a row responding) and never decorates. All of it switches off for users who ask for reduced motion (section 7).
3. Space over decoration. No icon without a label or tooltip.
4. Words beat colour. Every status shows a word and an icon (PRD NFR-19).
5. AI is labelled. Model-written text carries an "AI-assisted" tag and its source. No score, rank or percentage for any person (PRD AI-24).
6. Desktop first, mobile capable: the same layout adapts from a 960 px window to a phone (section 9).
7. Plain language, sentence case.

## 3. Colour

Contrast is the WCAG ratio, computed. Body text needs 4.5; large text and component boundaries need 3.

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `bg` | `#EDF3F5` | App background (light neutral) | n/a |
| `surface` | `#FFFFFF` | Cards, tables, inputs, pill toolbar | n/a |
| `tint` | `#E8F5F8` | Selected row, tags | n/a |
| `rail` | `#FAFAF9` | Sidebar background | n/a |
| `chip` | `#DCE8EC` | Icon button background | n/a |
| `line` | `#DBE6EA` | Borders and dividers | decorative |
| `ink` | `#0E2A33` | Headings and body | 15.03 on surface |
| `muted` | `#52707A` | Secondary text, placeholders | 5.31 on surface; 4.74 on `bg` |
| `action` | `#0B5566` | Primary button fill | white text on it 8.38 |
| `on-action` | `#FFFFFF` | Text and icon on `action` | |
| `brand` | `#0A7F98` | Links, current nav item, focus ring, step indicator | 4.66 on surface; 4.16 on `bg` (large text and focus only) |
| `brand-strong` | `#086378` | Hover; brand text on tint | 8.25 on surface |
| `brand-panel` | `#0A7F98` | Sign-in panel fill only | white text 5.81 |
| `success` | `#3F7B4B` | Positive status | 4.99 on surface |
| `warning` | `#9A5B08` | Needs attention | 5.34 on surface |
| `danger` | `#B03A22` | Errors, destructive | 5.95 on surface |

Rules: no other hues; never `ink` on `brand` (2.75, fails); placeholders use `muted`. Dark theme is out of scope for version 1.

## 4. Typography

| Role | Size and weight | Line height |
|---|---|---|
| Display (sign-in, empty states) | 36 px, 700 | 44 px |
| Page title | 28 px, 600 | 36 px |
| Section title | 18 px, 600 | 28 px |
| Body | 15 px, 400 | 24 px |
| Label | 13 px, 500 | 20 px |
| Table header | 11 px, 600, uppercase, 0.06 em tracking | 16 px |
| Caption | 12 px, 400 | 16 px |
| Mono | 13 px | 20 px |

**Typefaces: as used by Micro.** Interface and body text use **Haffer** (weights 400, 600 and 700 as listed in the roles above). Display headlines (sign-in, setup, empty states) use **Perfectly Nineties** (400). Font stack: `Haffer`, then Noto Sans Bengali (Bangla text), then the system font; display stack: `Perfectly Nineties`, then Haffer. Bangla text gets 4 px more line height (PRD NFR-20). The font files are bundled with the app (`public/fonts`), licensed by the team, and not fetched from a font service, so the desktop app works offline and looks the same on all three systems. Tabular figures in tables.

Note on the source documents: they name no font. These two were chosen by the team to match the Micro product; they replace the earlier default of Inter and the placeholder micro1.

## 5. Shape, spacing, elevation

| Token | Value |
|---|---|
| Spacing scale | 4, 8, 12, 16, 24, 32, 48 px |
| Radius | 8 px inputs and small buttons; 12 px icon buttons; 20 px cards; 28 px app frame and pill toolbar |
| Border | 1 px `line` |
| Shadow | None on cards. One soft shadow (`0 8px 24px rgba(20,18,31,0.10)`) for the floating toolbar, menus and dialogs |
| Motion | See section 7: three durations, two easings, all animations on every screen, reduced-motion respected |

## 6. Layout

1. App frame: the window content sits on `bg`; the main area is one large white card (28 px radius) inside a 16 px page margin on desktop, edge to edge on compact widths.
2. Left sidebar, always present on medium and expanded widths, collapsible: 240 px open, 64 px icon rail collapsed. Items: Dashboard, Employees, Attendance, Leave, Exit, Hiring, Agents, Inbox, Reports, Settings; items a role cannot use are hidden. Current item: `tint` fill, `brand-strong` text, a 3 px `brand` bar at the left. Details in 6.1.
3. Header row: page title at left; at right the user's initials in a `tint` circle with a menu.
4. Floating pill toolbar (the reference's centre pill): bottom centre of the content area, white, 28 px radius, soft shadow. Holds the page's actions as icon buttons with labels, and at most one primary `action` button. Used on list and detail pages (for example Employees: Filter, Import, Add employee). On compact widths it docks to the bottom edge, full width.
5. Content max width 1120 px, forms 560 px.

### 6.1 Sidebar

Use the [three-role access architecture](docs/access-architecture.md) to group destinations. Employees land in the personal portal and see their tasks, attendance and leave. HR Admins land on the HR dashboard and see HR and Hiring. Super Admins use the same HR workspace and also see a Platform section for agents, database operations, credentials and audit. Hide unauthorized destinations; the server remains responsible for enforcing access.

| Part | Spec |
|---|---|
| Structure | Top: product name (collapsed: a one-letter mark). Middle: nav items grouped with small uppercase group labels (People, Hiring, Automation, Admin; group labels fade out when collapsed). Bottom: collapse button and the user's initials circle with menu |
| Collapse control | A labelled icon button at the bottom ("Collapse sidebar" / "Expand sidebar") with `aria-expanded`, plus `Ctrl/Cmd+B`. The chevron icon rotates 180 degrees as the sidebar changes state |
| Open and collapsed | 240 px and 64 px. The state is saved and restored on the next launch. Expanded windows default to open; medium windows default to collapsed; the user's choice wins |
| Collapsed behaviour | Icons stay centred; labels are hidden from view but remain in the accessibility tree; each icon shows a tooltip to the right on hover and on keyboard focus; a badge (for example unread inbox count) becomes a small dot with the number in the tooltip |
| Item states | Rest: `ink` text. Hover: `tint` background slides in from the left, icon nudges 2 px right. Focus: `brand` outline. Current: `tint`, `brand-strong`, 3 px bar. Pressed: background one step darker |
| Compact windows | The sidebar becomes a drawer: slides in from the left over a scrim, closes on selection, scrim click or `Esc`, focus is trapped while open |
| Nested items | None in version 1; one level only, to stay minimal |

The animation of the sidebar is specified in 7.3.

## 7. Motion and hover effects

Principle: motion confirms what the user did and shows where things went. It is smooth, short and consistent on every screen. It never loops, bounces or draws attention to itself.

### 7.1 Tokens

| Token | Value | Use |
|---|---|---|
| `dur-fast` | 150 ms | Hover, focus, press, colour changes |
| `dur-base` | 220 ms | Menus, tooltips, toasts, tab underline, row actions |
| `dur-slow` | 300 ms | Sidebar, drawers, dialogs, page transitions |
| `ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Things entering or growing |
| `ease-standard` | `cubic-bezier(0.4, 0, 0.2, 1)` | Things moving or leaving |

### 7.2 Rules

1. Animate only `transform`, `opacity` and colours wherever possible; the sidebar width is the one deliberate exception (7.3). Never animate layout of long tables or lists.
2. No animation longer than 300 ms; no looping animation except a loading indicator.
3. Hover effects apply only on devices that hover (`@media (hover: hover)`). Nothing essential appears only on hover.
4. Reduced motion: when the system asks for reduced motion, every transform animation is removed and replaced by an instant change or a 100 ms opacity fade; the sidebar jumps between widths.
5. Animations are interruptible: pressing the collapse button twice quickly reverses smoothly from the current position.
6. Target 60 frames per second in all three system web views; if an effect drops frames on the slowest of them, remove it rather than reduce its duration.

### 7.3 Sidebar animation

| Step | Behaviour |
|---|---|
| Collapse | Width goes 240 to 64 px over `dur-slow` with `ease-standard`. Labels and group titles fade to zero and slide 4 px left over `dur-fast`, finishing before the width finishes, so text never wraps or clips mid-animation. Icons stay fixed in place. The collapse chevron rotates 180 degrees over `dur-base`. The main card follows the sidebar width continuously (grid column transition), with no jump |
| Expand | Width goes 64 to 240 px over `dur-slow` with `ease-out`. Labels fade in and slide from 4 px left over `dur-base`, starting once the width is about two thirds open |
| Tooltips (collapsed) | Fade and slide 4 px from the left over `dur-fast`, after a 300 ms hover delay (no delay on keyboard focus) |
| Active bar | The 3 px `brand` bar slides vertically to the newly selected item over `dur-base` rather than disappearing and reappearing |
| Drawer (compact) | Slides in from the left over `dur-slow` with `ease-out`, scrim fades in over `dur-base`; leaves with `ease-standard` |
| Group labels | Fade with the item labels |

### 7.4 Hover, press and focus effects

| Element | Hover | Press | Notes |
|---|---|---|---|
| Sidebar item | `tint` background wipes in from the left; icon shifts 2 px right | Background one step darker | `dur-fast` |
| Primary button | Fill lightens one step; rises 1 px | Returns to 0 px, fill one step darker | No shadow growth |
| Secondary and icon buttons | `tint` or `chip` darkens one step; icon scales to 1.05 | Scale 0.97 | `dur-fast` |
| Card (clickable only) | Border moves to `brand` at 40 percent; a soft shadow fades in using an overlay layer; rises 2 px | Returns to 0 px | Static cards have no hover effect |
| Table row | Background becomes `bg`; the row action (chevron or "+") slides 4 px right and its colour changes to `brand` | Background `tint` | Applies to rows only, never animates the table layout |
| Link | Underline draws from left to right over `dur-base` | | |
| Input | Border colour changes to `brand` on focus with a 2 px ring that fades in; the label stays put | | |
| Tag and status pill | None | | Static |
| Tab | Underline slides from the previous tab to the new one over `dur-base` | | |
| Pill toolbar | Each icon button as above; the toolbar itself does not move | | |
| Avatar menu | Ring fades in around the initials circle | | |

### 7.5 Motion on every screen

| Moment | Behaviour |
|---|---|
| Page change | Content fades in and rises 8 px over `dur-slow` with `ease-out`; the sidebar and header do not animate |
| Lists and tables | First load: up to 8 rows fade in with a 30 ms stagger, the rest appear with the page; no stagger on later updates |
| Dialog | Fades in and scales from 0.98 to 1 over `dur-slow`; the scrim fades over `dur-base`; closing reverses at `dur-base` |
| Menus and popovers | Fade and rise 4 px over `dur-base` |
| Toasts | Slide in from the right 16 px and fade over `dur-base`; leave by fading over `dur-fast` |
| Pill toolbar | Rises 8 px and fades in when the page loads; when a selection appears it swaps its actions with a 150 ms cross-fade |
| Step indicator | The line between dots fills over `dur-slow` when a step completes; the dot gets a check with a 150 ms scale from 0.8 to 1 |
| Evidence status change | The status pill cross-fades over `dur-base`; no colour flash |
| Banner (offline, AI unavailable) | Slides down 8 px and fades in over `dur-base` |
| Loading | A skeleton block with a slow, low-contrast shimmer (1.5 s loop) for content that takes more than 300 ms; none for faster loads. The only looping animation allowed |
| Sign-in panel | The organic shape drifts by a few pixels on page load only (one 600 ms movement); no continuous motion |
| Accordion and expandable rows | Height animates over `dur-base` for up to 10 rows of content, otherwise instant |

### 7.6 Implementation

CSS transitions with the tokens above as CSS variables; no animation library is required. The sidebar uses a CSS grid column (`grid-template-columns`) transition so the main card resizes with it. Respect `prefers-reduced-motion`. Do not add per-page animation code outside the shared tokens, so all screens move the same way.


## 8. Components

| Component | Spec |
|---|---|
| Primary button | `action` fill, `on-action` text, 8 px radius, 40 px high; hover lightens by one step; disabled uses `chip` fill and `muted` text with the reason shown beside it |
| Secondary button | White, 1 px `line`, `ink`; hover `tint` |
| Icon button | 40 by 40, `chip` fill, 12 px radius, 20 px outline icon, 1.5 px stroke; tooltip required |
| Destructive button | White, `danger` text and border; confirmed in a dialog |
| Input | White, 1 px `line`, 8 px radius, 40 px high; label above, helper below; error uses `danger` text with an icon |
| Card | White, 1 px `line`, 20 px radius, 24 px padding |
| Table | No vertical lines, 1 px row dividers, 56 px rows, uppercase `muted` header, `+` or chevron row action at the right, hover `bg`, selected `tint` |
| Tag | Pill, `tint` fill, `brand-strong` text, 12 px |
| Status pill | Icon plus word in the status colour, 1 px border in the same colour |
| Dialog | White, 20 px radius, soft shadow, 480 px wide, focus trapped, Escape closes |
| Toast | Top right, white card, status icon and text, 6 seconds; never the only place an error appears |
| Empty state | One sentence and one action; no illustration |
| Step indicator | Thin line with small labelled dots; current uses `brand`, done shows a check |

Focus: 2 px `brand` outline with a 2 px white offset on every interactive element. Every control has a visible label (PRD FR-M20-03).

## 9. Desktop-app and responsive behaviour (Tauri and Next.js)

### 9.1 Window sizes

Design for a resizable window, not a phone first. Widths are the window's inner width; the same page works at all of them. Values are proposed here, not taken from the sources.

| Class | Width | Layout |
|---|---|---|
| Compact | under 720 px | No sidebar; top bar with a menu button; pill toolbar docked to the bottom; tables become stacked rows; one column |
| Medium | 720 to 1099 px | 64 px icon rail; content one or two columns; tables keep their main columns and hide secondary ones behind a row detail |
| Expanded | 1100 px and wider | Full 240 px sidebar; two-column detail pages (for example Agent Studio: request left, plain-words spec right) |

Minimum window size: 960 by 640 px for the desktop app (set in the Tauri window configuration). The browser build still supports compact widths for the mobile-first check-in and leave pages (PRD NFR-21).

### 9.2 Desktop behaviour rules

1. Everything works with keyboard only. Shortcuts: `Ctrl/Cmd+K` quick search, `Ctrl/Cmd+B` collapse the sidebar, `Esc` closes dialogs, arrow keys move in tables and menus, `Enter` activates the focused row. Shortcut hints appear in tooltips.
2. No hover-only controls. Hover adds emphasis; nothing essential appears only on hover (touch screens and keyboards still work).
3. Click targets are at least 32 px high on desktop and 44 px on compact widths.
4. Use real scrolling containers: the sidebar and the content scroll separately; the header and toolbar stay put. Thin, low-contrast scrollbars on all three systems; no scroll chaining or pull-to-refresh behaviour.
5. Text in content is selectable and copyable; chrome (sidebar, toolbar, buttons) is not selectable.
6. Window chrome: use the native title bar and controls on every system. A custom title bar is a later option; if added, it needs a defined drag region that excludes buttons.
7. Remember window size, position and sidebar state between launches.
8. Show a quiet banner in `tint` when the connection to the server is lost ("You are offline. Changes are not saved.") and block submit buttons until it returns. The app does not claim offline support (see 9.4).
9. Open external links in the system browser, not inside the app window.
10. Files: resume upload uses the system file dialog; export downloads use the system save dialog.
11. Text scaling: layouts must hold at 125 and 150 percent system scale and on high-density screens; all icons are vector.
12. Avoid CSS that is poorly supported by the system web views (WebKit on macOS and Linux, WebView2 on Windows): no heavy `backdrop-filter`, no very new CSS features without a fallback. Test on all three systems before release.

### 9.3 How it fits Tauri with Next.js (architecture constraint)

Tauri shows web content in a system web view. The Plan's app is a server-rendered Next.js app with server actions, API routes, Auth.js sessions and cron routes (Plan p.5-6, p.22). A static export of Next.js cannot run those. Therefore:

| Option | What it means | Fit with the Plan |
|---|---|---|
| A. Tauri window loads the deployed Next.js app by URL (hosted or self-hosted) | The desktop app is a shell around the same server; sign-in, database access and cron stay on the server | Keeps the Plan's architecture unchanged. Recommended |
| B. Static export bundled inside Tauri, talking to the server by API | Requires moving server actions and sessions into a separate API; large redesign | Conflicts with the Plan |
| C. Run the whole server locally inside the desktop package | Heavy; needs Node and Postgres bundled | Not in the Plan |

This design file assumes option A. The URL, window capabilities and what the web content may ask the desktop shell to do (the Tauri permission model) must be configured so that remote pages get no more access than needed; check the current Tauri documentation when implementing, since this was not verified here. The desktop app adds no features of its own in version 1.

### 9.4 Not claimed

Offline use, local database, system notifications, auto-update and tray icon are not designed here and are not claimed.

### 9.5 Conflict with the Plan to resolve

The Plan lists native desktop apps as deliberately not built, saying the web app installs as a progressive web app and native apps wait for a pilot request (Plan p.5; PRD section 2.4). Adding a Tauri shell reverses that statement. Treat it as a new decision: update PRD section 2.4 and the module list if it is accepted, and record the effort (not estimated here). Owner on the three-person build: Person A (shell, window configuration, layout), because it touches the layout and configuration files A owns.

## 10. Product-specific patterns

### 10.1 Evidence status (candidate page)

| Status | Word | Icon | Colour |
|---|---|---|---|
| SELF_REPORTED | Self-reported | Document | `muted` |
| VERIFIED | Verified | Check | `success` |
| NEEDS_VERIFICATION | Needs verification | Alert triangle | `warning` |
| MISSING | Missing | Dash | `muted` |

Coverage line first ("4 of 6 sourced"); then one row per criterion: status pill, the quote in a quiet block, an "Open source passage" link. Verify stays disabled until the passage is opened. No score, bar, ranking or gradient on lists or cards (PRD FR-M10-08 to -10, FR-M14-05).

### 10.2 Agent Studio

Expanded width: request at left, plain-words description at right, assumptions and "Not supported" lists above it, dry-run table (up to 10 rows) below. A step indicator shows Describe, Dry run, Review, Published. Publish is disabled for the author with the reason "A different admin must approve" shown beside it. Compact and medium widths stack the two columns.

### 10.3 Inbox

Each proposal shows the rule that produced it, the person concerned, Accept and Dismiss; dismissing asks for a reason from the five listed reasons plus free text (PRD FR-M7-23).

### 10.4 AI-assisted content and AI outage

"AI-assisted" tag beside model-written text. When AI is unavailable: a `tint` banner, "AI is unavailable. You can continue manually.", with the manual action beside it (PRD AI-21, AI-23).

### 10.5 Sign-in and setup

The only decorative use of colour: a left panel in `brand-panel` with a simple organic shape, the product name in 36 px white bold and one sentence, beside a white form card. At compact widths and in the desktop app below 960 px the panel is hidden.

## 11. Content style

1. Sentence case, no emoji, no exclamation marks.
2. Buttons are verbs: "Request leave", "Run dry run", "Publish version".
3. Dates in the organisation's time zone, "12 Dec 2026"; 24-hour times; taka as ৳.
4. Errors say what happened and what to do in one sentence.
5. Bangla strings are reviewed by a person who reads Bangla.

## 12. Accessibility (from the PRD)

WCAG 2.1 AA target; keyboard only on every page; visible focus; status never by colour alone; server-rendered pages for low bandwidth; the axe check runs in CI on sign-in, dashboard, leave, Agent Studio and the candidate page (PRD NFR-18, FR-M20-04). The same checks apply in the desktop window.

## 13. Implementation notes

```ts
// tailwind.config.ts (theme.extend)
colors: {
  bg: '#EDF3F5', surface: '#FFFFFF', tint: '#E8F5F8', chip: '#DCE8EC', line: '#DBE6EA',
  ink: '#0E2A33', muted: '#52707A',
  action: '#0B5566', brand: '#0A7F98', 'brand-strong': '#086378', 'brand-panel': '#0A7F98',
  success: '#3F7B4B', warning: '#9A5B08', danger: '#B03A22',
},
borderRadius: { control: '8px', icon: '12px', card: '20px', frame: '28px' },
screens: { md: '720px', xl: '1100px' },
transitionDuration: { fast: '150ms', base: '220ms', slow: '300ms' },
transitionTimingFunction: {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
},
fontFamily: { sans: ['Haffer', 'Noto Sans Bengali', 'system-ui', 'sans-serif'], display: ['Perfectly Nineties', 'Haffer', 'Noto Sans Bengali', 'system-ui', 'sans-serif'] },
```

Ownership in the three-person build: Person A owns the tokens (including the motion tokens in section 7 and the sidebar component), `src/components/ui/*`, the layout, sidebar, pill toolbar and the desktop shell; they are created in Phase 0 and frozen after the `skeleton-v1` tag. B and C build in their own component folders from these primitives and add no colours, sizes or shadows. A change to this file goes through A.

## 14. Not decided here

| Item | Note |
|---|---|
| Logo and wordmark | No source gives one; plain text "Orqestra" until one exists |
| Dark theme | Out of scope for version 1 |
| Icon set | Any single outline set, 20 px, 1.5 px stroke; not chosen |
| Tauri version, packaging, signing, updates | Not covered by the sources; decide when the shell is accepted (section 9.5) |
| Effort for the desktop shell | Not estimated |
| Effort for the sidebar and motion work | Not estimated; it belongs to Person A's layout task in Phase 0 and the shared primitives |
