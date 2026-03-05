"use client";

import { useEffect, useState } from "react";
import styled from "styled-components";

const Nav = styled.nav<{ $scrolled: boolean }>`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: ${(p) => (p.$scrolled ? "16px 56px" : "28px 56px")};
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid
    ${(p) => (p.$scrolled ? "var(--border-light)" : "transparent")};
  background: ${(p) =>
    p.$scrolled ? "rgba(250,250,247,0.92)" : "transparent"};
  backdrop-filter: ${(p) => (p.$scrolled ? "blur(20px)" : "none")};
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
`;

const Logo = styled.a`
  font-weight: 800;
  font-size: 22px;
  letter-spacing: -0.02em;
  color: var(--text);
  text-decoration: none;
  span {
    color: var(--accent);
  }
`;

const NavLinks = styled.div`
  display: flex;
  align-items: center;
  gap: 36px;
  a {
    font-family: "JetBrains Mono", monospace;
    font-size: 10px;
    letter-spacing: 0.15em;
    color: var(--text-muted);
    text-decoration: none;
    text-transform: uppercase;
    transition: color 0.3s;
    &:hover {
      color: var(--accent);
    }
  }
`;

const CTA = styled.a`
  background: var(--text);
  color: var(--bg);
  padding: 10px 24px;
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  text-decoration: none;
  transition: background 0.3s;
  &:hover {
    background: var(--accent);
  }
`;

export default function Navigation() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <Nav $scrolled={scrolled}>
      <Logo href="#">
        <span>G</span>-Form
      </Logo>
      <NavLinks>
        <a href="#proyectos">Proyectos</a>
        <a href="#servicios">Servicios</a>
        <a href="#contacto">Contacto</a>
        <CTA href="#contacto">Hablemos</CTA>
      </NavLinks>
    </Nav>
  );
}
