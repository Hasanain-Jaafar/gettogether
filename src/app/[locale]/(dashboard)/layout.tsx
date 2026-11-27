import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SingleVideoPlayback } from "@/components/feed/single-video-playback";
import { FullscreenRotation } from "@/components/feed/fullscreen-rotation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, avatar_url")
    .eq("id", user.id)
    .single();

  return (
    <DashboardShell user={user} profile={profile ?? null}>
      {children}
      <SingleVideoPlayback />
      <FullscreenRotation />
    </DashboardShell>
  );
}
