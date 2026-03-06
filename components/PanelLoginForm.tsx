"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import styled from "styled-components";

const Wrapper = styled.main`
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: radial-gradient(circle at 10% 10%, #f5efe6 0%, #fafaf7 45%, #f2ece2 100%);
`;

const Card = styled.section`
  width: min(420px, 100%);
  border: 1px solid var(--border);
  background: #fff;
  padding: 24px;
`;

const Label = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 8px;
`;

const Title = styled.h1`
  font-family: "Syne", sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 14px;
`;

const Note = styled.p`
  font-family: "Instrument Serif", serif;
  font-size: 17px;
  line-height: 1.45;
  color: var(--text-muted);
  margin-bottom: 18px;
`;

const Input = styled.input`
  width: 100%;
  border: 1px solid var(--border);
  padding: 10px 11px;
  font-family: "JetBrains Mono", monospace;
  font-size: 12px;
  color: var(--text);
  background: #fff;
  margin-bottom: 10px;
`;

const Button = styled.button`
  border: 1px solid var(--text);
  background: var(--text);
  color: var(--bg);
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  padding: 10px 12px;
  cursor: pointer;
  width: 100%;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ErrorText = styled.p`
  margin-top: 10px;
  color: #9f3d33;
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  line-height: 1.45;
  text-transform: uppercase;
`;

export default function PanelLoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password.trim()) {
      setError("Ingresa tu contraseña.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/panel-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "No se pudo iniciar sesión.");
        return;
      }
      router.push("/panel");
      router.refresh();
    } catch {
      setError("Error de red al autenticar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Wrapper>
      <Card>
        <Label>G-Form Privado</Label>
        <Title>Panel de edición</Title>
        <Note>
          Inicia sesión para gestionar planos, importaciones y ajustes 2D -&gt; 3D.
        </Note>
        <form onSubmit={handleSubmit}>
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Contraseña del panel"
          />
          <Button disabled={submitting} type="submit">
            {submitting ? "Entrando..." : "Entrar"}
          </Button>
        </form>
        {error && <ErrorText>{error}</ErrorText>}
      </Card>
    </Wrapper>
  );
}
