import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import StyledComponentsRegistry from "@/lib/registry";
import "./globals.css";

export const metadata: Metadata = {
  title: "G-Form — Arquitectura · Interiorismo · Diseño 3D",
  description:
    "G-Form. Diseño arquitectónico, interiorismo retail y modelado 3D en Santiago, Chile.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>
        <StyledComponentsRegistry>{children}</StyledComponentsRegistry>
        <Analytics />
      </body>
    </html>
  );
}
