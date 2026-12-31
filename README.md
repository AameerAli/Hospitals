# Aurelia Multispeciality Hospital — Static Website

Standalone, 100% static, JSON-driven hospital website built with React, Vite, TypeScript, Tailwind CSS, and Framer Motion.

- **Database-free** · **Backend-free** · **Login-free** · **Admin-free**
- All content, branding, theme tokens, navigation, doctors, departments, services, diagnostics, facilities, gallery, testimonials, FAQs, contact details, legal policies, and SEO metadata live in `public/config/*.json`.
- Edit JSON files in `public/config/` and images in `public/resources/` to update website content without touching React code.

## Commands

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm run preview
```

## Deployment

Deploy the generated `dist/` directory directly to:
- **Cloudflare Pages** (`public/_headers` and `public/_redirects` included)
- **Netlify** (`public/_headers` and `public/_redirects` included)
- **Vercel** (`vercel.json` included)
- **Hostinger / Apache** (`public/.htaccess` included)

JSON files under `/config/` are configured with `max-age=60, must-revalidate` so content updates appear quickly without stale caching, while `/assets/` and `/resources/` use long-lived immutable caching.
