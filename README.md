# PotoBox — Login-Free File Download Portal

A fast, responsive, mobile-first file and app download website built with React, Vite, Tailwind CSS v4, Recharts, and Firebase (Firestore + Google Sign-In for Admin only).

## Features
- **Public Portal (No Login Required):** Categorized file catalog, live search, recommended carousel, file detail pages with banners and photo galleries, star ratings and guest reviews, ad-gated downloads with countdown timer, visit counter, pop-up notifications, and light/dark mode toggle.
- **Admin Panel (Google Sign-In Only):** Upload/edit/delete files with automatic size & format detection, direct download links, category management, broadcast & pop-up notification customization, ad placement manager (5 slots), dynamic SEO & system settings, collapsible activity monitoring & reviews moderation sections, Recharts analytics, and CSV/printable reports.

## Folder Structure
```text
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── AdBanner.tsx
│   │   ├── AdminFileModal.tsx
│   │   ├── AdminPanel.tsx
│   │   ├── CategoryDrawer.tsx
│   │   ├── DownloadAdModal.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── FileArtwork.tsx
│   │   ├── FileDetailView.tsx
│   │   ├── InfoModal.tsx
│   │   └── VisitPopup.tsx
│   ├── data/
│   │   └── seedData.ts
│   ├── services/
│   │   └── firestoreService.ts
│   ├── utils/
│   │   ├── fileHelpers.ts
│   │   ├── fileHelpers.test.ts
│   │   └── imageHelpers.ts
│   ├── App.tsx
│   ├── firebase.ts
│   ├── index.css
│   ├── main.tsx
│   └── types.ts
├── eslint.config.mjs
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── metadata.json
├── package.json
├── security_spec.md
├── tsconfig.json
└── vite.config.ts
```

## Quick Start Commands
```bash
# 1. Install dependencies
npm install

# 2. Run local development server (http://localhost:3000)
npm run dev

# 3. Run unit tests
npx tsx --test src/utils/fileHelpers.test.ts

# 4. Type-check
npm run lint

# 5. Build for production
npm run build

# 6. Preview production build
npm run preview
```

## First-Time Admin Setup
1. Open the **Admin** button in the top navigation bar.
2. Sign in with the authorized Google account configured in `firestore.rules` and `src/types.ts` (`BOOTSTRAPPED_ADMIN_EMAIL`).
3. Click **Sync Starter Catalog** once to populate categories, files, reviews, notifications, ads, and default SEO settings in Cloud Firestore.
4. For production, deploy and review `firestore.rules` in your Firebase Console and replace `firebase-applet-config.json` with your own Firebase project configuration if hosting independently.
