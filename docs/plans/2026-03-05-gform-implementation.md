# G-Form Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Rebuild G-Form as a modern Next.js app with a scroll-driven 2D→3D architectural building transformation, light/cream color scheme, deployed to Vercel via GitHub.

**Architecture:** Next.js 15 App Router with React Three Fiber for 3D, GSAP ScrollTrigger for scroll-driven animations synced with Lenis smooth scroll. The core effect is a procedural building that transforms from a flat wireframe floor plan to a full 3D solid model as the user scrolls.

**Tech Stack:** Next.js 15, React 19, TypeScript, @react-three/fiber, @react-three/drei, Three.js, GSAP + @gsap/react + ScrollTrigger, Lenis, styled-components, Vercel Analytics

---

### Task 1: Initialize Next.js Project & Install Dependencies

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`

**Step 1: Create Next.js app**

```bash
cd /c/GForm
npx create-next-app@latest g-form-next --typescript --app --tailwind=false --eslint --src-dir=false --import-alias="@/*" --use-npm
```

**Step 2: Move contents up (we want it in /c/GForm root)**

```bash
# Move all from g-form-next/ to current dir
cp -r g-form-next/* g-form-next/.* . 2>/dev/null; rm -rf g-form-next
```

**Step 3: Install dependencies**

```bash
npm install three @react-three/fiber @react-three/drei gsap @gsap/react lenis styled-components @vercel/analytics
npm install -D @types/three
```

**Step 4: Verify project runs**

```bash
npm run dev &
# Should start on localhost:3000
```

**Step 5: Commit**

```bash
git init
git add -A
git commit -m "chore: initialize Next.js 15 project with 3D dependencies"
```

---

### Task 2: Configure Theme & Global Styles

**Files:**
- Modify: `app/globals.css`
- Create: `lib/theme.ts`
- Modify: `app/layout.tsx`

**Step 1: Create theme tokens**

Create `lib/theme.ts`:
```typescript
export const theme = {
  colors: {
    bg: '#FAFAF7',
    bgAlt: '#F5F0EB',
    surface: '#FFFFFF',
    text: '#1A1A1A',
    textMuted: '#8A8580',
    accent: '#C4A265',
    accentLight: '#D4B67A',
    border: '#E0DDD8',
    borderLight: '#EEEBE6',
  },
  fonts: {
    heading: "'Syne', sans-serif",
    mono: "'JetBrains Mono', monospace",
    serif: "'Instrument Serif', serif",
  },
} as const;
```

**Step 2: Replace globals.css**

```css
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@200;300;400&display=swap');

:root {
  --bg: #FAFAF7;
  --bg-alt: #F5F0EB;
  --surface: #FFFFFF;
  --text: #1A1A1A;
  --text-muted: #8A8580;
  --accent: #C4A265;
  --accent-light: #D4B67A;
  --border: #E0DDD8;
  --border-light: #EEEBE6;
}

*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

html { scroll-behavior: auto; }

body {
  background: var(--bg);
  color: var(--text);
  font-family: 'Syne', sans-serif;
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

::selection {
  background: var(--accent);
  color: white;
}
```

**Step 3: Update layout.tsx with fonts and metadata**

```tsx
import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/react';
import './globals.css';

export const metadata: Metadata = {
  title: 'G-Form — Arquitectura · Interiorismo · Diseño 3D',
  description: 'G-Form. Diseño arquitectónico, interiorismo retail y modelado 3D en Santiago, Chile.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
```

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add light/cream theme and global styles"
```

---

### Task 3: Smooth Scroll with Lenis + GSAP Integration

**Files:**
- Create: `components/SmoothScroll.tsx`
- Modify: `app/page.tsx`

**Step 1: Create SmoothScroll wrapper**

Create `components/SmoothScroll.tsx`:
```tsx
'use client';

import { ReactNode, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function SmoothScroll({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 2,
    });

    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
```

**Step 2: Wire into page.tsx**

```tsx
import SmoothScroll from '@/components/SmoothScroll';

export default function Home() {
  return (
    <SmoothScroll>
      <main>
        <section style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <h1>G-Form</h1>
        </section>
        <section style={{ height: '200vh' }}>
          <p>Scroll test</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
```

**Step 3: Verify smooth scroll works**

Run `npm run dev`, scroll should feel silky smooth.

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add Lenis smooth scroll with GSAP ScrollTrigger sync"
```

---

### Task 4: Navigation Component

**Files:**
- Create: `components/Navigation.tsx`

**Step 1: Create Navigation**

```tsx
'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';

const Nav = styled.nav<{ $scrolled: boolean }>`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: ${p => p.$scrolled ? '16px 56px' : '28px 56px'};
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid ${p => p.$scrolled ? 'var(--border-light)' : 'transparent'};
  background: ${p => p.$scrolled ? 'rgba(250,250,247,0.9)' : 'transparent'};
  backdrop-filter: ${p => p.$scrolled ? 'blur(20px)' : 'none'};
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
`;

const Logo = styled.a`
  font-weight: 800;
  font-size: 20px;
  letter-spacing: -0.01em;
  color: var(--text);
  text-decoration: none;
  span { color: var(--accent); }
`;

const NavLinks = styled.div`
  display: flex;
  align-items: center;
  gap: 36px;
  a {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    letter-spacing: 0.15em;
    color: var(--text-muted);
    text-decoration: none;
    text-transform: uppercase;
    transition: color 0.3s;
    &:hover { color: var(--accent); }
  }
`;

const CTA = styled.a`
  background: var(--text);
  color: var(--bg);
  padding: 10px 24px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  text-decoration: none;
  transition: background 0.3s;
  &:hover { background: var(--accent); }
`;

export default function Navigation() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <Nav $scrolled={scrolled}>
      <Logo href="#"><span>G</span>-Form</Logo>
      <NavLinks>
        <a href="#proyectos">Proyectos</a>
        <a href="#servicios">Servicios</a>
        <a href="#contacto">Contacto</a>
        <CTA href="#contacto">Hablemos</CTA>
      </NavLinks>
    </Nav>
  );
}
```

**Step 2: Commit**

```bash
git add -A
git commit -m "feat: add Navigation component with scroll effect"
```

---

### Task 5: Hero Section

**Files:**
- Create: `components/Hero.tsx`

**Step 1: Create Hero**

```tsx
'use client';

import { useRef } from 'react';
import styled from 'styled-components';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

const HeroSection = styled.section`
  position: relative;
  height: 100vh;
  min-height: 700px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 0 56px 80px;
  overflow: hidden;
`;

const Eyebrow = styled.p`
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 24px;
  opacity: 0;
  transform: translateY(20px);
`;

const Title = styled.h1`
  font-family: 'Syne', sans-serif;
  font-size: clamp(48px, 8vw, 96px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 0.95;
  color: var(--text);
  margin-bottom: 24px;
  opacity: 0;
  transform: translateY(30px);
`;

const Sub = styled.p`
  font-family: 'Instrument Serif', serif;
  font-size: clamp(18px, 2.5vw, 28px);
  color: var(--text-muted);
  max-width: 600px;
  line-height: 1.4;
  opacity: 0;
  transform: translateY(20px);
`;

const ScrollIndicator = styled.div`
  position: absolute;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  opacity: 0;
  span {
    font-family: 'JetBrains Mono', monospace;
    font-size: 9px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .line {
    width: 1px;
    height: 40px;
    background: var(--border);
    position: relative;
    overflow: hidden;
    &::after {
      content: '';
      position: absolute;
      top: -100%;
      width: 100%;
      height: 100%;
      background: var(--accent);
      animation: scrollLine 1.5s ease-in-out infinite;
    }
  }
  @keyframes scrollLine {
    0% { top: -100%; }
    100% { top: 100%; }
  }
`;

export default function Hero() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const tl = gsap.timeline({ delay: 0.5 });
    tl.to('.hero-eyebrow', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' })
      .to('.hero-title', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, '-=0.5')
      .to('.hero-sub', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.5')
      .to('.hero-scroll', { opacity: 1, duration: 0.8, ease: 'power2.out' }, '-=0.3');
  }, { scope: containerRef });

  return (
    <HeroSection ref={containerRef}>
      <Eyebrow className="hero-eyebrow">Arquitectura · Interiorismo · 3D</Eyebrow>
      <Title className="hero-title">
        Diseñamos<br />espacios que<br />inspiran
      </Title>
      <Sub className="hero-sub">
        Estudio de arquitectura y diseño 3D en Santiago, Chile.
        Creamos experiencias espaciales para marcas que quieren destacar.
      </Sub>
      <ScrollIndicator className="hero-scroll">
        <span>Scroll</span>
        <div className="line" />
      </ScrollIndicator>
    </HeroSection>
  );
}
```

**Step 2: Commit**

```bash
git add -A
git commit -m "feat: add Hero section with GSAP entrance animations"
```

---

### Task 6: 3D Building Component (Core Feature)

**Files:**
- Create: `components/Scene3D.tsx`
- Create: `components/Building.tsx`

**Step 1: Create Building geometry component**

Create `components/Building.tsx`:
```tsx
'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface BuildingProps {
  progress: number; // 0 = 2D flat, 1 = fully 3D
}

export default function Building({ progress }: BuildingProps) {
  const groupRef = useRef<THREE.Group>(null);

  // Main body
  const mainGeo = useMemo(() => new THREE.BoxGeometry(4, 5, 3), []);
  const mainEdges = useMemo(() => new THREE.EdgesGeometry(mainGeo), [mainGeo]);

  // Wing
  const wingGeo = useMemo(() => new THREE.BoxGeometry(2, 3.5, 3), []);
  const wingEdges = useMemo(() => new THREE.EdgesGeometry(wingGeo), [wingGeo]);

  // Top floor (recessed)
  const topGeo = useMemo(() => new THREE.BoxGeometry(3.2, 2, 2.4), []);
  const topEdges = useMemo(() => new THREE.EdgesGeometry(topGeo), [topGeo]);

  // Terrace slab
  const terraceGeo = useMemo(() => new THREE.BoxGeometry(4.4, 0.15, 3.4), []);
  const terraceEdges = useMemo(() => new THREE.EdgesGeometry(terraceGeo), [terraceGeo]);

  // Window cutouts (visual only - small boxes)
  const windowGeo = useMemo(() => new THREE.BoxGeometry(0.8, 1.2, 0.1), []);

  useFrame(() => {
    if (!groupRef.current) return;
    // Gentle rotation when 3D
    groupRef.current.rotation.y = THREE.MathUtils.lerp(0, Math.PI * 0.15, progress);
  });

  const p = progress;
  const wireOpacity = 1 - p * 0.5;
  const solidOpacity = p * 0.85;
  const scaleY = THREE.MathUtils.lerp(0.01, 1, p);

  const solidMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#F5F0EB',
    roughness: 0.8,
    metalness: 0.05,
    transparent: true,
    side: THREE.DoubleSide,
  }), []);

  const wireColor = '#C4A265';
  const wireColorDark = '#8A8580';

  // Window positions on main body front face
  const windowPositions = [
    [-1.2, 0.8, 1.51], [-0.2, 0.8, 1.51], [0.8, 0.8, 1.51],
    [-1.2, -0.6, 1.51], [-0.2, -0.6, 1.51], [0.8, -0.6, 1.51],
  ];

  return (
    <group ref={groupRef} scale={[1, scaleY, 1]} position={[0, -2.5 + p * 2.5, 0]}>
      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.5, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#F0EDE8" transparent opacity={0.5} />
      </mesh>

      {/* Grid */}
      <gridHelper args={[20, 40, '#E0DDD8', '#EEEBE6']} position={[0, -2.49, 0]} />

      {/* Main body */}
      <mesh geometry={mainGeo}>
        <meshPhysicalMaterial {...solidMat} opacity={solidOpacity} transparent />
      </mesh>
      <lineSegments geometry={mainEdges}>
        <lineBasicMaterial color={wireColor} transparent opacity={wireOpacity} />
      </lineSegments>

      {/* Wing */}
      <group position={[3, -0.75, 0]}>
        <mesh geometry={wingGeo}>
          <meshPhysicalMaterial {...solidMat} opacity={solidOpacity} transparent />
        </mesh>
        <lineSegments geometry={wingEdges}>
          <lineBasicMaterial color={wireColor} transparent opacity={wireOpacity} />
        </lineSegments>
      </group>

      {/* Top floor */}
      <group position={[0, 3.5, 0]}>
        <mesh geometry={topGeo}>
          <meshPhysicalMaterial {...solidMat} opacity={solidOpacity} transparent />
        </mesh>
        <lineSegments geometry={topEdges}>
          <lineBasicMaterial color={wireColorDark} transparent opacity={wireOpacity} />
        </lineSegments>
      </group>

      {/* Terrace slab */}
      <mesh geometry={terraceGeo} position={[0, 2.5, 0]}>
        <meshPhysicalMaterial {...solidMat} opacity={solidOpacity} transparent />
      </mesh>
      <lineSegments geometry={new THREE.EdgesGeometry(terraceGeo)} position={[0, 2.5, 0]}>
        <lineBasicMaterial color={wireColor} transparent opacity={wireOpacity} />
      </lineSegments>

      {/* Windows */}
      {windowPositions.map((pos, i) => (
        <mesh key={i} geometry={windowGeo} position={pos as [number, number, number]}>
          <meshPhysicalMaterial
            color="#D4CFC8"
            roughness={0.3}
            metalness={0.1}
            transparent
            opacity={solidOpacity * 0.6}
          />
        </mesh>
      ))}
    </group>
  );
}
```

**Step 2: Create Scene3D with scroll-driven camera and progress**

Create `components/Scene3D.tsx`:
```tsx
'use client';

import { useRef, useState, useEffect, Suspense } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import styled from 'styled-components';
import Building from './Building';

gsap.registerPlugin(ScrollTrigger);

const Section = styled.section`
  position: relative;
  height: 300vh; /* Long section for scroll-driven animation */
`;

const CanvasWrapper = styled.div`
  position: sticky;
  top: 0;
  height: 100vh;
  width: 100%;
`;

const Labels = styled.div`
  position: absolute;
  bottom: 48px;
  left: 56px;
  z-index: 10;
  pointer-events: none;
`;

const Label = styled.p`
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 4px;
`;

const LabelTitle = styled.h3`
  font-family: 'Syne', sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: var(--text);
`;

function CameraController({ progress }: { progress: number }) {
  const { camera } = useThree();

  useFrame(() => {
    // Interpolate camera from top-down (2D) to 3/4 perspective (3D)
    const topPos = new THREE.Vector3(0, 15, 0.1);
    const perspPos = new THREE.Vector3(6, 5, 8);

    camera.position.lerpVectors(topPos, perspPos, progress);

    const lookTarget = new THREE.Vector3(0, 0, 0);
    camera.lookAt(lookTarget);
  });

  return null;
}

function SceneContent({ progress }: { progress: number }) {
  return (
    <>
      <CameraController progress={progress} />

      {/* Lighting */}
      <ambientLight intensity={0.6} color="#FFF8F0" />
      <directionalLight
        position={[8, 12, 6]}
        intensity={0.8}
        color="#FFF5E6"
        castShadow
      />
      <directionalLight position={[-4, 6, -4]} intensity={0.3} color="#E8E4DF" />

      <Building progress={progress} />

      <ContactShadows
        position={[0, -2.5, 0]}
        opacity={progress * 0.4}
        scale={20}
        blur={2}
        far={10}
      />

      <Environment preset="city" environmentIntensity={0.3} />
    </>
  );
}

export default function Scene3D() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useGSAP(() => {
    ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1,
      onUpdate: (self) => {
        setProgress(self.progress);
      },
    });
  }, { scope: sectionRef });

  const labelText = progress < 0.3 ? 'Plano técnico' : progress < 0.7 ? 'Transformando...' : 'Render 3D';

  return (
    <Section ref={sectionRef} id="proyectos">
      <CanvasWrapper>
        <Labels>
          <Label>Vista</Label>
          <LabelTitle>{labelText}</LabelTitle>
          <Label style={{ marginTop: 8 }}>{Math.round(progress * 100)}%</Label>
        </Labels>
        <Canvas
          camera={{ fov: 45, near: 0.1, far: 100, position: [0, 15, 0.1] }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
          style={{ background: 'transparent' }}
        >
          <Suspense fallback={null}>
            <SceneContent progress={progress} />
          </Suspense>
        </Canvas>
      </CanvasWrapper>
    </Section>
  );
}
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: add scroll-driven 3D building with 2D→3D transformation"
```

---

### Task 7: Services Section

**Files:**
- Create: `components/Services.tsx`

**Step 1: Create Services component**

```tsx
'use client';

import { useRef } from 'react';
import styled from 'styled-components';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger);

const Section = styled.section`
  padding: 160px 56px;
  max-width: 1400px;
  margin: 0 auto;
`;

const SectionLabel = styled.p`
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 48px;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 48px;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  padding: 48px 0;
  border-top: 1px solid var(--border);
  opacity: 0;
  transform: translateY(30px);
`;

const CardNumber = styled.span`
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  color: var(--accent);
  letter-spacing: 0.1em;
`;

const CardTitle = styled.h3`
  font-size: 24px;
  font-weight: 700;
  color: var(--text);
  margin: 16px 0 12px;
`;

const CardDesc = styled.p`
  font-family: 'Instrument Serif', serif;
  font-size: 16px;
  line-height: 1.6;
  color: var(--text-muted);
`;

const services = [
  { num: '01', title: 'Diseño Arquitectónico', desc: 'Proyectos residenciales y comerciales con renders fotorrealistas y documentación técnica completa.' },
  { num: '02', title: 'Interiorismo Retail', desc: 'Diseño de espacios comerciales para grandes marcas. Locales en mall, mobiliario custom, experiencias de marca.' },
  { num: '03', title: 'Modelado & Figuras 3D', desc: 'Creación de figuras coleccionables, esculturas y modelos 3D para impresión y visualización digital.' },
];

export default function Services() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.to('.service-card', {
      opacity: 1,
      y: 0,
      duration: 0.8,
      stagger: 0.15,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: ref.current,
        start: 'top 70%',
      },
    });
  }, { scope: ref });

  return (
    <Section ref={ref} id="servicios">
      <SectionLabel>Servicios</SectionLabel>
      <Grid>
        {services.map((s) => (
          <Card key={s.num} className="service-card">
            <CardNumber>{s.num}</CardNumber>
            <CardTitle>{s.title}</CardTitle>
            <CardDesc>{s.desc}</CardDesc>
          </Card>
        ))}
      </Grid>
    </Section>
  );
}
```

**Step 2: Commit**

```bash
git add -A
git commit -m "feat: add Services section with scroll reveal"
```

---

### Task 8: Contact Section

**Files:**
- Create: `components/Contact.tsx`

**Step 1: Create Contact component**

```tsx
'use client';

import styled from 'styled-components';

const Section = styled.section`
  padding: 160px 56px 80px;
  max-width: 1400px;
  margin: 0 auto;
`;

const Label = styled.p`
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 24px;
`;

const Title = styled.h2`
  font-size: clamp(36px, 6vw, 72px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
  color: var(--text);
  margin-bottom: 48px;
`;

const Row = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 48px;
`;

const Info = styled.div`
  p {
    font-family: 'JetBrains Mono', monospace;
    font-size: 12px;
    color: var(--text-muted);
    line-height: 2;
    a {
      color: var(--text);
      text-decoration: none;
      &:hover { color: var(--accent); }
    }
  }
`;

const CTAButton = styled.a`
  display: inline-block;
  background: var(--text);
  color: var(--bg);
  padding: 16px 48px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  text-decoration: none;
  transition: background 0.3s;
  &:hover { background: var(--accent); }
`;

const Footer = styled.footer`
  margin-top: 160px;
  padding: 24px 0;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  p {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    color: var(--text-muted);
    letter-spacing: 0.1em;
  }
`;

export default function Contact() {
  return (
    <Section id="contacto">
      <Label>Contacto</Label>
      <Title>Hablemos de<br />tu proyecto</Title>
      <Row>
        <Info>
          <p><a href="mailto:hola@gform.studio">hola@gform.studio</a></p>
          <p>Santiago, Chile</p>
        </Info>
        <CTAButton href="mailto:hola@gform.studio">Iniciar proyecto</CTAButton>
      </Row>
      <Footer>
        <p>&copy; 2026 G-Form</p>
        <p>Arquitectura · Interiorismo · 3D</p>
      </Footer>
    </Section>
  );
}
```

**Step 2: Commit**

```bash
git add -A
git commit -m "feat: add Contact section and footer"
```

---

### Task 9: Styled-Components Registry for Next.js App Router

**Files:**
- Create: `lib/registry.tsx`
- Modify: `app/layout.tsx`

**Step 1: Create styled-components registry (required for App Router SSR)**

Create `lib/registry.tsx`:
```tsx
'use client';

import React, { useState } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { ServerStyleSheet, StyleSheetManager } from 'styled-components';

export default function StyledComponentsRegistry({ children }: { children: React.ReactNode }) {
  const [styledComponentsStyleSheet] = useState(() => new ServerStyleSheet());

  useServerInsertedHTML(() => {
    const styles = styledComponentsStyleSheet.getStyleElement();
    styledComponentsStyleSheet.instance.clearTag();
    return <>{styles}</>;
  });

  if (typeof window !== 'undefined') return <>{children}</>;

  return (
    <StyleSheetManager sheet={styledComponentsStyleSheet.instance}>
      {children}
    </StyleSheetManager>
  );
}
```

**Step 2: Update layout.tsx to wrap with registry**

```tsx
import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/react';
import StyledComponentsRegistry from '@/lib/registry';
import './globals.css';

export const metadata: Metadata = {
  title: 'G-Form — Arquitectura · Interiorismo · Diseño 3D',
  description: 'G-Form. Diseño arquitectónico, interiorismo retail y modelado 3D en Santiago, Chile.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <StyledComponentsRegistry>
          {children}
        </StyledComponentsRegistry>
        <Analytics />
      </body>
    </html>
  );
}
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: add styled-components SSR registry for App Router"
```

---

### Task 10: Assemble Page & Configure Next.js

**Files:**
- Modify: `app/page.tsx`
- Modify: `next.config.ts`

**Step 1: Update next.config.ts for styled-components**

```typescript
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  compiler: {
    styledComponents: true,
  },
};

export default nextConfig;
```

**Step 2: Assemble all components in page.tsx**

```tsx
import SmoothScroll from '@/components/SmoothScroll';
import Navigation from '@/components/Navigation';
import Hero from '@/components/Hero';
import Scene3D from '@/components/Scene3D';
import Services from '@/components/Services';
import Contact from '@/components/Contact';

export default function Home() {
  return (
    <SmoothScroll>
      <Navigation />
      <main>
        <Hero />
        <Scene3D />
        <Services />
        <Contact />
      </main>
    </SmoothScroll>
  );
}
```

**Step 3: Verify everything works**

```bash
npm run dev
# Open http://localhost:3000
# Test: smooth scroll, hero animations, 3D transformation on scroll, services reveal
```

**Step 4: Build test**

```bash
npm run build
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: assemble full page with all components"
```

---

### Task 11: Push to GitHub & Deploy to Vercel

**Files:**
- Create: `.gitignore` (should already exist from create-next-app)
- Create: `vercel.json`

**Step 1: Create GitHub repo and push**

```bash
cd /c/GForm
gh repo create g-form --public --source=. --push
```

**Step 2: Deploy to Vercel**

```bash
npx vercel --prod
```

Or link via Vercel dashboard for auto-deploys on push.

**Step 3: Commit any deployment config**

```bash
git add -A
git commit -m "chore: add Vercel deployment config"
git push
```

---

### Task 12: Polish & Verify

**Step 1: Test on mobile (responsive)**
**Step 2: Test scroll performance (should be 60fps)**
**Step 3: Test 3D transformation smoothness**
**Step 4: Lighthouse audit for performance**
**Step 5: Fix any issues found**
