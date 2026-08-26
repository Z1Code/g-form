"use client";

import { useRef } from "react";
import styled from "styled-components";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const Section = styled.section`
  padding: 160px 56px 80px;
  max-width: 1400px;
  margin: 0 auto;

  @media (max-width: 768px) {
    padding: 80px 24px 60px;
  }
`;

const Label = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 24px;
  opacity: 0;
  transform: translateY(20px);
`;

const Title = styled.h2`
  font-size: clamp(36px, 6vw, 72px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
  color: var(--text);
  margin-bottom: 48px;
  opacity: 0;
  transform: translateY(30px);
`;

const TitleAccent = styled.span`
  font-family: "Instrument Serif", serif;
  font-style: italic;
  font-weight: 400;
  color: var(--accent);
`;

const Row = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 48px;
  opacity: 0;
  transform: translateY(20px);
`;

const Info = styled.div`
  p {
    font-family: "JetBrains Mono", monospace;
    font-size: 12px;
    color: var(--text-muted);
    line-height: 2;
    a {
      color: var(--text);
      text-decoration: none;
      transition: color 0.3s;
      &:hover {
        color: var(--accent);
      }
    }
  }
`;

const CTAButton = styled.a`
  display: inline-block;
  background: var(--text);
  color: var(--bg);
  padding: 16px 48px;
  font-family: "JetBrains Mono", monospace;
  font-size: 11px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  text-decoration: none;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  &:hover {
    background: var(--accent);
    transform: translateY(-2px);
  }
`;

const Footer = styled.footer`
  margin-top: 160px;
  padding: 24px 0;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  p {
    font-family: "JetBrains Mono", monospace;
    font-size: 10px;
    color: var(--text-muted);
    letter-spacing: 0.1em;
  }

  @media (max-width: 768px) {
    margin-top: 80px;
    flex-direction: column;
    gap: 8px;
  }
`;

export default function Contact() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: ref.current,
          start: "top 70%",
        },
      });

      tl.to(".contact-label", {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power3.out",
      })
        .to(
          ".contact-title",
          { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" },
          "-=0.3"
        )
        .to(
          ".contact-row",
          { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" },
          "-=0.3"
        );
    },
    { scope: ref }
  );

  return (
    <Section ref={ref} id="contacto">
      <Label className="contact-label">Contacto</Label>
      <Title className="contact-title">
        Hablemos <TitleAccent>de</TitleAccent>
        <br />
        tu proyecto
      </Title>
      <Row className="contact-row">
        <Info>
          <p>
            <a href="mailto:hola@gform.studio">hola@gform.studio</a>
          </p>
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
