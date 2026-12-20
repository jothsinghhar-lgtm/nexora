import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { checkBinary } from "@/lib/video/renderer";
import { VideoWorkspace } from "@/components/VideoWorkspace";

export const dynamic = "force-dynamic";

export default async function VideoPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [ffmpeg, espeak] = await Promise.all([
    checkBinary("ffmpeg", ["-version"]),
    checkBinary("espeak-ng", ["--version"]),
  ]);

  return (
    <VideoWorkspace
      user={user}
      ffmpegAvailable={ffmpeg.available}
      espeakAvailable={espeak.available}
    />
  );
}
