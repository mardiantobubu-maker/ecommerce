import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: "Supabase Admin not configured" },
      { status: 500 }
    );
  }

  try {
    const { blogId } = await request.json();

    if (!blogId) {
      return NextResponse.json({ error: "Missing blogId" }, { status: 400 });
    }

    // Try atomic RPC first if available
    const { data: rpcCount, error: rpcError } = await supabaseAdmin.rpc(
      "increment_blog_views",
      { blog_id: blogId }
    );

    if (!rpcError && typeof rpcCount === "number") {
      return NextResponse.json({ views: rpcCount });
    }

    // Fallback: read-and-update via service role (bypasses RLS)
    const { data: current, error: fetchError } = await supabaseAdmin
      .from("blogs")
      .select("views")
      .eq("id", blogId)
      .single();

    if (fetchError || !current) {
      return NextResponse.json(
        { error: fetchError?.message || "Blog not found" },
        { status: 404 }
      );
    }

    const newViews = (current.views || 0) + 1;
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("blogs")
      .update({ views: newViews })
      .eq("id", blogId)
      .select("views")
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ views: updated?.views ?? newViews });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
