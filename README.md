# Order Flow

Order Flow is a fresh Next.js restaurant order-management app for restaurants, cafes, bars, lounges, karaoke rooms, food trucks, and service businesses.

The first working version is intentionally local-state only. It does not require API keys, database credentials, payment credentials, or an AI provider to run.

## Stack

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Local sample data and in-browser state
- Vercel-ready npm scripts

## Included Screens

- Dashboard
- Take Orders
- Kitchen View
- Bar View
- Manager View
- Menu Editor
- Areas/Tables/Rooms
- Staff
- Order History
- Settings

## Included Workflows

- Fast menu entry with categories, search, favorites, and large tap targets
- Table, room, area, bar, patio, and truck-window assignment
- Menu items with stations, modifiers, add-ons, notes, quantity controls, and availability toggles
- Menu Editor file upload for menu photos, screenshots, and PDFs with text import into editable items
- Owner Settings / Store Customization for business type, labels, branding, floor layout, reservations, billing, taxes, specials, roles, and permissions
- Discounts, tax, tips, service charge, subtotal, and total calculations
- Split-order calculator
- Kitchen and bar ticket boards with item status changes
- Receipt preview and print-friendly receipt output
- Manager PIN approval for voided items
- Order status changes for manager workflows
- Staff status updates
- Table and room status updates
- Toast notifications, empty states, modals, and error/warning states
- Dark mode and light mode
- Mobile bottom cart bar and responsive navigation
- Voice-order placeholder parser with confirmation before adding items

## Voice Ordering

The microphone button opens a voice-order confirmation modal. Because this version must run without API keys, it uses placeholder text parsing instead of live AI transcription.

Try:

```text
Room 5 wants two lychee sojus, one coke, and fries with no salt.
```

The parser maps that sentence into structured order items and asks you to confirm before adding them.

## Local Development

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

## Quality Checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Deploy To Vercel

Option 1: import the GitHub repository in the Vercel dashboard. Vercel will auto-detect Next.js.

Option 2: deploy with the Vercel CLI:

```bash
npm install -g vercel
vercel
vercel --prod
```

No environment variables are required for the current version.


## Vercel Deployment Settings

This project is a Next.js app, so use Vercel's normal Next.js settings:

- Framework Preset: `Next.js`
- Install Command: `npm install`
- Build Command: `npm run build`
- Output Directory: leave blank/default for Next.js. Do not set this to `dist`; `dist` is for Vite apps.
- Root Directory: repository root, the same folder that contains `package.json`
- Environment Variables: none required for the current local-state preview version
- Node.js Version: 20.x or newer. The project declares `>=20.9.0` because Next.js requires it.

A `vercel.json` file is included only to make the framework, install command, and build command explicit for preview deployments. It intentionally does not set an output directory because Vercel handles Next.js output automatically.

### If the Preview Link Shows a Login or Protection Page

In Vercel, open the project, then go to:

```text
Settings → Deployment Protection
```

To make preview links public, turn off Vercel Authentication / Deployment Protection for Preview deployments. If you want it protected but shareable, set a shared password there and send that password with the preview link.

## Push To GitHub

```bash
git init
git add .
git commit -m "Initial Order Flow app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/order-flow.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username and create the empty repository on GitHub first.

## Next Upgrades

- Persist orders, staff, menu, tables, and settings in a real database
- Add authentication and role-based permissions
- Replace placeholder voice parsing with real speech-to-text and AI item matching
- Add payment capture, refunds, tips, and receipt emailing
- Add real printer integrations for kitchen, bar, and receipt printers
- Add audit logs for voids, discounts, comps, and manager approvals
- Add multi-location support and analytics
