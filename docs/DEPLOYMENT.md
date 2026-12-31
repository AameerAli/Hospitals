# Deployment Guide

## 1. Local Deployment (Node.js + SQLite)
```bash
cp .env.example .env
npm install
npm run build:packages
npm run dev:all
```

## 2. Cloudflare Workers + D1 + R2
```bash
cd infrastructure/cloudflare
npx wrangler d1 create hospitalos-db
npx wrangler r2 bucket create hospitalos-media
npx wrangler secret put JWT_SECRET
# Update database_id in wrangler.toml, then:
npx wrangler deploy
```

## 3. Docker Compose (Self-Hosted)
```bash
docker compose -f infrastructure/docker/docker-compose.yml up --build -d
```
API listens on `http://localhost:3001` with persistent SQLite & uploads volume (and an optional PostgreSQL 16 container ready for PostgreSQL cutover).
