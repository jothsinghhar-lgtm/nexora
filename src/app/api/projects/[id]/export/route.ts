import JSZip from "jszip";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, userId: auth.user.id },
    include: { files: { orderBy: { path: "asc" } } },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const zip = new JSZip();
  for (const file of project.files) {
    zip.file(file.path, file.content);
  }
  zip.file(
    "README.md",
    `# ${project.name}\n\n${project.description || "Built with Nexora App Builder."}\n\nOpen \`index.html\` in your browser or serve this folder with any static HTTP server.\n`
  );

  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nexora-app";

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${safeName}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
