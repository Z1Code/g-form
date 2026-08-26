"use client";

import { useRef } from "react";
import styled from "styled-components";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const HeroSection = styled.section`
  position: relative;
  height: 100vh;
  min-height: 700px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 0 56px 80px;
  overflow: hidden;

  @media (max-width: 768px) {
    padding: 0 24px 60px;
    min-height: 600px;
  }

  @media (orientation: portrait) {
    height: auto;
    min-height: 0;
    padding-top: 120px;
    padding-bottom: 48px;
  }
`;

const Eyebrow = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 24px;
  opacity: 0;
  transform: translateY(20px);
`;

const Title = styled.h1`
  font-family: "Syne", sans-serif;
  font-size: clamp(48px, 8vw, 96px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 0.95;
  color: var(--text);
  margin-bottom: 24px;
  opacity: 0;
  transform: translateY(30px);
`;

const TitleAccent = styled.span`
  font-family: "Instrument Serif", serif;
  font-style: italic;
  font-weight: 400;
  color: var(--accent);
`;

const Sub = styled.p`
  font-family: "Instrument Serif", serif;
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
    font-family: "JetBrains Mono", monospace;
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
      content: "";
      position: absolute;
      top: -100%;
      width: 100%;
      height: 100%;
      background: var(--accent);
      animation: scrollLine 1.5s ease-in-out infinite;
    }
  }
  @keyframes scrollLine {
    0% {
      top: -100%;
    }
    100% {
      top: 100%;
    }
  }
`;

const HeroBg = styled.div`
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: 0.06;
  background-image:
    linear-gradient(var(--border) 1px, transparent 1px),
    linear-gradient(90deg, var(--border) 1px, transparent 1px);
  background-size: 60px 60px;
`;

export default function Hero() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ delay: 0.3 });
      tl.to(".hero-eyebrow", {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: "power3.out",
      })
        .to(
          ".hero-title",
          { opacity: 1, y: 0, duration: 1, ease: "power3.out" },
          "-=0.5"
        )
        .to(
          ".hero-sub",
          { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" },
          "-=0.5"
        )
        .to(
          ".hero-scroll",
          { opacity: 1, duration: 0.8, ease: "power2.out" },
          "-=0.3"
        );
    },
    { scope: containerRef }
  );

  return (
    <HeroSection ref={containerRef}>
      <HeroBg />
      <div style={{ position: "relative", zIndex: 5, maxWidth: 900 }}>
        <Eyebrow className="hero-eyebrow">
          Arquitectura · Interiorismo · 3D
        </Eyebrow>
        <Title className="hero-title">
          Diseñamos
          <br />
          espacios <TitleAccent>que</TitleAccent>
          <br />
          inspiran
        </Title>
        <Sub className="hero-sub">
          Estudio de arquitectura y diseño 3D en Santiago, Chile. Creamos
          experiencias espaciales para marcas que quieren destacar.
        </Sub>
      </div>
      <ScrollIndicator className="hero-scroll">
        <span>Scroll</span>
        <div className="line" />
      </ScrollIndicator>
    </HeroSection>
  );
}
