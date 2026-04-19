import { NextResponse } from "next/server";
import { getCreditProviderIntegrationConfig } from "@/lib/credit-data/provider-integration";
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

  if (!connectionId) {
    return NextResponse.redirect(
      new URL("/credit-data?error=missing-connection", request.url)
    );
  }

  const { data: connection, error } = await supabase
    .from("credit_connections")
    .select("id, provider, display_name, metadata")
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

  const providerLabel =
    typeof currentMetadata.providerLabel === "string"
      ? currentMetadata.providerLabel
      : connection.display_name;
  const integrationConfig = getCreditProviderIntegrationConfig({
    providerId: connection.provider,
    providerLabel,
    connectionId: connection.id,
    requestUrl: request.url,
  });

  const { error: updateError } = await supabase
    .from("credit_connections")
    .update({
      status: "pending",
      metadata: {
        ...currentMetadata,
        stage: "authorization_started",
        connectStartedAt: new Date().toISOString(),
        callbackUrl: integrationConfig.callbackUrl,
        integrationMode: integrationConfig.mode,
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

  if (integrationConfig.mode === "external_redirect" && integrationConfig.externalConnectUrl) {
    const redirectUrl = new URL(integrationConfig.externalConnectUrl);
    redirectUrl.searchParams.set("connection_id", connection.id);
    redirectUrl.searchParams.set("provider", connection.provider);
    redirectUrl.searchParams.set("callback_url", integrationConfig.callbackUrl);

    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.redirect(
    new URL(`/credit-data/connect/${connection.id}`, request.url)
  );
}
