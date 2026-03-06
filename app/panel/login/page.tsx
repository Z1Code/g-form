import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import PanelLoginForm from "@/components/PanelLoginForm";
import { isPanelSession, PANEL_SESSION_COOKIE } from "@/lib/auth/panel";

export default async function PanelLoginPage() {
  const cookieStore = await cookies();
  const session = cookieStore.get(PANEL_SESSION_COOKIE)?.value;
  if (isPanelSession(session)) {
    redirect("/panel");
  }
  return <PanelLoginForm />;
}
