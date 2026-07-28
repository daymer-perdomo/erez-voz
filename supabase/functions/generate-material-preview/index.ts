import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument } from "npm:pdf-lib@1.17.1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Missing Authorization header" }, 401);

  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: userData, error: userErr } = await authClient.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: "Invalid session" }, 401);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .single();

  if (profile?.role !== "admin") return json({ error: "Forbidden" }, 403);

  const body = await req.json().catch(() => null);
  const materialId = body?.material_id as string | undefined;
  if (!materialId) return json({ error: "material_id is required" }, 400);

  const { data: material, error: materialErr } = await admin
    .from("materials")
    .select("id, file_path, preview_pages")
    .eq("id", materialId)
    .single();

  if (materialErr || !material || !material.file_path) {
    return json({ error: "Material or source file not found" }, 404);
  }

  try {
    const { data: fileBlob, error: downloadErr } = await admin.storage
      .from("materials")
      .download(material.file_path);
    if (downloadErr || !fileBlob) throw new Error("Could not download source file");

    const sourceBytes = new Uint8Array(await fileBlob.arrayBuffer());
    const sourceDoc = await PDFDocument.load(sourceBytes);
    const totalPages = sourceDoc.getPageCount();
    const previewPageCount = Math.max(1, Math.min(material.preview_pages ?? 2, totalPages));

    const previewDoc = await PDFDocument.create();
    const indices = Array.from({ length: previewPageCount }, (_, i) => i);
    const copiedPages = await previewDoc.copyPages(sourceDoc, indices);
    copiedPages.forEach((p) => previewDoc.addPage(p));

    // pdf-lib firma por defecto el documento como Producer/Creator "pdf-lib
    // (https://github.com/Hopding/pdf-lib)", visible en "Propiedades del documento"
    // del lector de PDF — un detalle interno que no debe quedar expuesto al cliente.
    previewDoc.setProducer("");
    previewDoc.setCreator("");
    previewDoc.setAuthor("");

    const previewBytes = await previewDoc.save();

    const previewPath = `${materialId}/preview.pdf`;
    const { error: uploadErr } = await admin.storage
      .from("material-previews")
      .upload(previewPath, previewBytes, { upsert: true, contentType: "application/pdf" });
    if (uploadErr) throw new Error("Could not upload preview: " + uploadErr.message);

    const { data: urlData } = admin.storage.from("material-previews").getPublicUrl(previewPath);

    await admin.from("materials").update({
      preview_url: urlData.publicUrl,
      preview_status: "ready",
      page_count: totalPages,
    }).eq("id", materialId);

    return json({
      preview_url: urlData.publicUrl,
      page_count: totalPages,
      preview_page_count: previewPageCount,
    });
  } catch (e) {
    await admin.from("materials").update({ preview_status: "error" }).eq("id", materialId);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
