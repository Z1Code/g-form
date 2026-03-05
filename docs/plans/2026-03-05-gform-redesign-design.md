# G-Form Redesign — Design Document

**Date:** 2026-03-05
**Status:** Approved

## Overview

Complete redesign of G-Form (formerly G-Form Studio) from a static HTML page to a modern Next.js application with an impressive scroll-driven 2D→3D architectural transformation effect, inspired by novobudowa.pl.

## Design Decisions

### Identity
- **Name:** G-Form
- **Palette:** Light/cream background (#FAFAF7, #F5F0EB), dark text (#1A1A1A), gold accents (#C4A265), grey lines (#E0DDD8)
- **Fonts:** Syne (headings) + JetBrains Mono (labels) + Instrument Serif (accents)
- **Style:** Minimalist architectural, generous whitespace, thin lines

### Content Structure (Simplified like novobudowa.pl)
1. Hero: Name + tagline with 3D canvas background
2. 3D Interactive Section: Scroll-driven 2D→3D building transformation
3. Portfolio: Project grid with hover effects
4. Services: 3 minimal cards
5. Contact: Simple CTA + info

### 3D Effect (Core Feature)
- **Trigger:** Scroll-driven (GSAP ScrollTrigger)
- **Object:** Modern minimalist building (procedural geometry)
- **Transition:** Wireframe plan (top-down) → extruded 3D solid (3/4 perspective)
- **Tech:** React Three Fiber + Drei + custom BufferGeometry
- **Approach:** Procedural geometry (Enfoque A)

### Stack
- Next.js 15 (App Router) + React 19 + TypeScript
- @react-three/fiber + @react-three/drei + Three.js
- GSAP + ScrollTrigger
- Lenis (smooth scroll)
- styled-components
- Vercel Analytics

### Project Structure
```
g-form/
├── app/ (layout, page, globals.css)
├── components/ (Navigation, Hero, Scene3D, Building, Portfolio, Services, Contact, SmoothScroll, Cursor)
├── lib/ (animations, theme)
├── public/images/
├── package.json, next.config.ts, tsconfig.json, vercel.json
```

## Deployment
- GitHub repository via gh CLI
- Vercel deployment
