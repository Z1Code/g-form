"use client";

import { useRef } from "react";
import styled from "styled-components";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const Section = styled.section`
  padding: 160px 56px;
  max-width: 1400px;
  margin: 0 auto;

  @media (max-width: 768px) {
    padding: 80px 24px;
  }

  @media (orientation: portrait) {
    padding-top: 24px;
  }
`;

const SectionLabel = styled.p`
  font-family: "JetBrains Mono", monospace;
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
  font-family: "JetBrains Mono", monospace;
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
  font-family: "Instrument Serif", serif;
  font-size: 16px;
  line-height: 1.6;
  color: var(--text-muted);
`;

const services = [
  {
    num: "01",
    title: "Diseño Arquitectónico",
    desc: "Proyectos residenciales y comerciales con renders fotorrealistas y documentación técnica completa.",
  },
  {
    num: "02",
    title: "Interiorismo Retail",
    desc: "Diseño de espacios comerciales para grandes marcas. Locales en mall, mobiliario custom, experiencias de marca.",
  },
  {
    num: "03",
    title: "Modelado & Figuras 3D",
    desc: "Creación de figuras coleccionables, esculturas y modelos 3D para impresión y visualización digital.",
  },
];

export default function Services() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.to(".service-card", {
        opacity: 1,
        y: 0,
        duration: 0.8,
        stagger: 0.15,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ref.current,
          start: "top 70%",
        },
      });
    },
    { scope: ref }
  );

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
