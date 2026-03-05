"use client";

import { useRef, useState, Suspense } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Environment, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import styled from "styled-components";
import Building from "./Building";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const Section = styled.section`
  position: relative;
  height: 300vh;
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
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 4px;
`;

const LabelTitle = styled.h3`
  font-family: "Syne", sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: var(--text);
`;

const ProgressBar = styled.div<{ $progress: number }>`
  position: absolute;
  right: 56px;
  top: 50%;
  transform: translateY(-50%);
  width: 2px;
  height: 200px;
  background: var(--border);
  z-index: 10;

  &::after {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: ${(p) => p.$progress * 100}%;
    background: var(--accent);
    transition: height 0.1s;
  }
`;

const ViewLabel = styled.div<{ $progress: number }>`
  position: absolute;
  right: 56px;
  top: calc(50% - 120px);
  z-index: 10;
  text-align: right;

  span {
    font-family: "JetBrains Mono", monospace;
    font-size: 9px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text-muted);
    display: block;
    margin-bottom: 4px;
  }

  strong {
    font-family: "Syne", sans-serif;
    font-size: 13px;
    font-weight: 600;
    color: ${(p) => (p.$progress > 0.5 ? "var(--accent)" : "var(--text)")};
    transition: color 0.3s;
  }
`;

function CameraController({ progress }: { progress: number }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3());

  useFrame(() => {
    // Top-down (2D) -> 3/4 perspective (3D)
    const topPos = new THREE.Vector3(0, 16, 0.1);
    const perspPos = new THREE.Vector3(7, 5.5, 9);

    targetPos.current.lerpVectors(topPos, perspPos, Math.pow(progress, 0.7));
    camera.position.lerp(targetPos.current, 0.08);
    camera.lookAt(0, 0, 0);
  });

  return null;
}

function SceneContent({ progress }: { progress: number }) {
  return (
    <>
      <CameraController progress={progress} />

      {/* Lighting */}
      <ambientLight intensity={0.7} color="#FFF8F0" />
      <directionalLight
        position={[8, 12, 6]}
        intensity={0.9}
        color="#FFF5E6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        position={[-5, 8, -4]}
        intensity={0.3}
        color="#E8E4DF"
      />
      <pointLight position={[0, 6, 4]} intensity={0.2} color="#C4A265" />

      <Building progress={progress} />

      <ContactShadows
        position={[0, -2.5, 0]}
        opacity={progress * 0.35}
        scale={25}
        blur={2.5}
        far={12}
      />

      <Environment preset="city" environmentIntensity={0.25} />
    </>
  );
}

export default function Scene3D() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 1.5,
        onUpdate: (self) => {
          setProgress(self.progress);
        },
      });
    },
    { scope: sectionRef }
  );

  const labelText =
    progress < 0.2
      ? "Plano técnico"
      : progress < 0.5
        ? "Elevando estructura..."
        : progress < 0.8
          ? "Materializando..."
          : "Render 3D";

  return (
    <Section ref={sectionRef} id="proyectos">
      <CanvasWrapper>
        <Labels>
          <Label>Vista interactiva</Label>
          <LabelTitle>{labelText}</LabelTitle>
        </Labels>

        <ViewLabel $progress={progress}>
          <span>Modo</span>
          <strong>{progress < 0.5 ? "2D" : "3D"}</strong>
        </ViewLabel>

        <ProgressBar $progress={progress} />

        <Canvas
          camera={{ fov: 45, near: 0.1, far: 100, position: [0, 16, 0.1] }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
          style={{ background: "transparent" }}
        >
          <Suspense fallback={null}>
            <SceneContent progress={progress} />
          </Suspense>
        </Canvas>
      </CanvasWrapper>
    </Section>
  );
}
