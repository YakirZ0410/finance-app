import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { searchParams } = new URL(request.url);
  const connectionId = searchParams.get("connection_id")?.trim();
  const state = searchParams.get("state")?.trim();
  const result = searchParams.get("result")?.trim();

  if (!connectionId || !state || !result) {
    return NextResponse.redirect(
      new URL("/credit-data?error=invalid-credit-callback", request.url)
    );
  }

  const { data: connection, error } = await supabase
    .from("credit_connections")
    .select("id, metadata")
    .eq("id", connectionId)
    .eq("user_id", user.id)
    .single();

  if (error || !connection) {
    return NextResponse.redirect(
      new URL("/credit-data?error=connection-not-found", request.url)
    );
  }

  const currentMetadata =
    connection.metadata && typeof connection.metadata === "object"
      ? connection.metadata
      : {};

  const expectedState =
    typeof currentMetadata.connectionState === "string"
      ? currentMetadata.connectionState
      : "";

  if (!expectedState || expectedState !== state) {
    return NextResponse.redirect(
      new URL("/credit-data?error=invalid-credit-state", request.url)
    );
  }

  const isSuccess = result === "success";
  const nextConsentDate = new Date();
  nextConsentDate.setMonth(nextConsentDate.getMonth() + 6);

  const { error: updateError } = await supabase
    .from("credit_connections")
    .update({
      status: isSuccess ? "connected" : "sandbox_ready",
      consent_expires_at: isSuccess ? nextConsentDate.toISOString() : null,
      metadata: {
        ...currentMetadata,
        stage: isSuccess ? "authorization_completed" : "authorization_cancelled",
        callbackCompletedAt: new Date().toISOString(),
        connectionState: null,
      },
    })
    .eq("id", connection.id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.redirect(
      new URL(
        `/credit-data?error=${encodeURIComponent(updateError.message)}`,
        request.url
      )
    );
  }

  return NextResponse.redirect(
    new URL(
      `/credit-data?success=${
        isSuccess ? "authorization-completed" : "authorization-cancelled"
      }`,
      request.url
    )
  );
}
