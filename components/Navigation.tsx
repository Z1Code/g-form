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

  @media (max-width: 768px) {
    padding: ${(p) => (p.$scrolled ? "12px 20px" : "20px 20px")};
  }
`;

const Logo = styled.a`
  font-weight: 800;
  font-size: 22px;
  letter-spacing: -0.02em;
  color: var(--text);
  text-decoration: none;
  z-index: 102;
  span {
    color: var(--accent);
  }
`;

const Burger = styled.button<{ $open: boolean }>`
  display: none;
  background: none;
  border: none;
  cursor: pointer;
  width: 28px;
  height: 20px;
  position: relative;
  z-index: 102;

  span {
    display: block;
    position: absolute;
    left: 0;
    width: 100%;
    height: 2px;
    background: var(--text);
    transition: all 0.3s ease;

    &:nth-child(1) {
      top: ${(p) => (p.$open ? "9px" : "0")};
      transform: ${(p) => (p.$open ? "rotate(45deg)" : "none")};
    }
    &:nth-child(2) {
      top: 9px;
      opacity: ${(p) => (p.$open ? 0 : 1)};
    }
    &:nth-child(3) {
      top: ${(p) => (p.$open ? "9px" : "18px")};
      transform: ${(p) => (p.$open ? "rotate(-45deg)" : "none")};
    }
  }

  @media (max-width: 768px) {
    display: block;
  }
`;

const NavLinks = styled.div<{ $open: boolean }>`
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

  @media (max-width: 768px) {
    position: fixed;
    inset: 0;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 32px;
    background: var(--bg);
    transform: translateX(${(p) => (p.$open ? "0" : "100%")});
    transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);

    a {
      font-size: 13px;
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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <Nav $scrolled={scrolled}>
      <Logo href="#">
        <span>G</span>-Form
      </Logo>
      <Burger $open={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
        <span />
        <span />
        <span />
      </Burger>
      <NavLinks $open={menuOpen}>
        <a href="#proyectos" onClick={closeMenu}>Proyectos</a>
        <a href="#servicios" onClick={closeMenu}>Servicios</a>
        <a href="#contacto" onClick={closeMenu}>Contacto</a>
        <CTA href="#contacto" onClick={closeMenu}>Hablemos</CTA>
      </NavLinks>
    </Nav>
  );
}
