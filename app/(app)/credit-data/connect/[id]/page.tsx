import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getCreditCallbackRoute,
  getCreditConnectRoute,
} from "@/lib/credit-data/connection-flow";
import { getCreditProviderIntegrationConfig } from "@/lib/credit-data/provider-integration";
import { createClient } from "@/lib/supabase/server";

type CreditConnectPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function getMetadataString(
  metadata: Record<string, unknown> | null | undefined,
  key: string
) {
  const value = metadata?.[key];

  return typeof value === "string" ? value : "";
}

function getConnectionStatusLabel(status: string) {
  switch (status) {
    case "connected":
      return "מחובר";
    case "sandbox_ready":
      return "מוכן לחיבור";
    case "disconnected":
      return "מנותק";
    case "pending":
      return "ממתין לאישור";
    default:
      return status;
  }
}

export default async function CreditConnectPage({
  params,
}: CreditConnectPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: connection, error } = await supabase
    .from("credit_connections")
    .select("id, provider, display_name, status, metadata")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !connection) {
    redirect("/credit-data?error=connection-not-found");
  }

  const providerLabel =
    getMetadataString(connection.metadata, "providerLabel") || connection.display_name;
  const providerBadge = getMetadataString(connection.metadata, "providerBadge");
  const nextStep = getMetadataString(connection.metadata, "nextStep");
  const connectionState = getMetadataString(connection.metadata, "connectionState");
  const integrationConfig = getCreditProviderIntegrationConfig({
    providerId: connection.provider,
    providerLabel,
    connectionId: connection.id,
  });

  if (!connectionState) {
    redirect(getCreditConnectRoute(connection.id));
  }

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            הרשאת אשראי
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            ממשיכים לחיבור של {providerLabel}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            זהו מסך ביניים שמדמה את שלב ההרשאה של ספק צד ג&#39;. כשנחבר ספק אמיתי,
            המשתמש יועבר מכאן למסך ההתחברות והרשאה של אותו ספק.
          </p>

          {connection.provider === "isracard" && (
            <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              חיבור ישראכרט הוא היעד הראשון. ברגע שנגדיר את
              <code className="mx-1">CREDIT_ISRACARD_CONNECT_URL</code>
              המערכת תדע להפנות מכאן למסלול חיצוני אמיתי.
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              חברה: {providerLabel}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              מצב: {getConnectionStatusLabel(connection.status)}
            </span>
            {providerBadge && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                {providerBadge}
              </span>
            )}
          </div>

          {nextStep && (
            <p className="mt-4 text-sm text-slate-600">השלב הבא: {nextStep}</p>
          )}

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
            <p className="text-sm font-medium text-slate-900">תצורת החיבור הנוכחית</p>
            <p className="mt-2 text-sm text-slate-600">
              מצב אינטגרציה:{" "}
              {integrationConfig.mode === "external_redirect"
                ? "הפניה חיצונית זמינה"
                : "מסלול ביניים עד להגדרת ספק חיצוני"}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Callback מוכן: <span dir="ltr">{integrationConfig.callbackUrl}</span>
            </p>
            {integrationConfig.missingConfiguration.length > 0 && (
              <p className="mt-2 text-sm text-amber-700">
                משתנים שחסרים כרגע:{" "}
                {integrationConfig.missingConfiguration.join(", ")}
              </p>
            )}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link
              href={getCreditCallbackRoute({
                connectionId: connection.id,
                state: connectionState,
                result: "success",
              })}
              className="rounded-xl bg-slate-900 px-4 py-3 text-center text-sm font-medium text-white hover:bg-slate-800"
            >
              אשר חיבור והמשך
            </Link>

            <Link
              href={getCreditCallbackRoute({
                connectionId: connection.id,
                state: connectionState,
                result: "cancel",
              })}
              className="rounded-xl border border-slate-300 px-4 py-3 text-center text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              בטל וחזור
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
