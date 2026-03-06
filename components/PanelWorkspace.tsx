"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styled from "styled-components";
import Scene3D from "@/components/Scene3D";

const Wrapper = styled.div`
  min-height: 100vh;
  background: var(--bg);
`;

const Topbar = styled.header`
  position: sticky;
  top: 0;
  z-index: 120;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 18px;
  border-bottom: 1px solid var(--border);
  background: rgba(250, 250, 247, 0.92);
  backdrop-filter: blur(8px);
`;

const TitleWrap = styled.div`
  display: flex;
  align-items: baseline;
  gap: 10px;
`;

const Title = styled.h1`
  font-family: "Syne", sans-serif;
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
`;

const Tag = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--text-muted);
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const LinkButton = styled.a`
  border: 1px solid var(--border);
  background: #fff;
  color: var(--text);
  text-decoration: none;
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  padding: 8px 10px;
`;

const Button = styled.button`
  border: 1px solid var(--text);
  background: var(--text);
  color: var(--bg);
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  padding: 8px 10px;
  cursor: pointer;
`;

export default function PanelWorkspace() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch("/api/panel-auth", { method: "DELETE" });
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Wrapper>
      <Topbar>
        <TitleWrap>
          <Title>Panel de planos</Title>
          <Tag>Privado</Tag>
        </TitleWrap>
        <Actions>
          <LinkButton href="/">Ver sitio público</LinkButton>
          <Button onClick={handleLogout}>{loading ? "Saliendo..." : "Cerrar sesión"}</Button>
        </Actions>
      </Topbar>
      <Scene3D adminControls />
    </Wrapper>
  );
}
