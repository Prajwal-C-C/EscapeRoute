import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { SettingsPage } from "@/components/settings/SettingsPage";

export default async function AccountSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/?showLogin=true&callbackUrl=%2Fsettings");
  }

  return <SettingsPage />;
}
