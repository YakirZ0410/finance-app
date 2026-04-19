import Link from "next/link";
import { redirect } from "next/navigation";
import FlashMessage from "@/components/flash-message";
import { createCreditConnectionState } from "@/lib/credit-data/connection-flow";
import { getCreditProviderIntegrationConfig } from "@/lib/credit-data/provider-integration";
import {
  creditCardProviders,
  getCreditCardProviderById,
} from "@/lib/credit-data/provider-catalog";
import { getCreditDataOverview } from "@/lib/credit-data/repository";
import { createClient } from "@/lib/supabase/server";

function formatDateTime(value: string | null) {
  if (!value) {
    return "עדיין לא בוצע";
  }

  return new Intl.DateTimeFormat("he-IL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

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

async function createPlaceholderConnection(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const providerId = String(formData.get("provider_id") || "").trim();
  const provider = getCreditCardProviderById(providerId);

  if (!provider) {
    redirect("/credit-data?error=missing-fields");
  }

  const connectionState = createCreditConnectionState();

  const { data: connection, error } = await supabase
    .from("credit_connections")
    .insert({
      user_id: user.id,
      provider: provider.id,
      connection_mode: "aggregator",
      display_name: `${provider.title} - חיבור ראשוני`,
      status: "pending",
      metadata: {
        stage: "initial_setup",
        notes: "placeholder connection created from credit-data tab",
        providerLabel: provider.title,
        providerBadge: provider.badge,
        nextStep: provider.nextStep,
        providerDescription: provider.description,
        selectedTrack: "aggregator",
        connectionState,
      },
    })
    .select("id")
    .single();

  if (error || !connection) {
    redirect(
      `/credit-data?error=${encodeURIComponent(
        error?.message ?? "connection-create-failed"
      )}`
    );
  }

  redirect(`/api/credit-data/connect?connection_id=${connection.id}`);
}

async function reconnectConnection(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const connectionId = String(formData.get("connection_id") || "").trim();

  if (!connectionId) {
    redirect("/credit-data?error=missing-connection");
  }

  const { data: connection, error: connectionError } = await supabase
    .from("credit_connections")
    .select("id, metadata")
    .eq("id", connectionId)
    .eq("user_id", user.id)
    .single();

  if (connectionError || !connection) {
    redirect("/credit-data?error=connection-not-found");
  }

  const currentMetadata =
    connection.metadata && typeof connection.metadata === "object"
      ? connection.metadata
      : {};

  const nextState = createCreditConnectionState();

  const { error } = await supabase
    .from("credit_connections")
    .update({
      status: "pending",
      metadata: {
        ...currentMetadata,
        stage: "initial_setup",
        notes: "connection returned to setup state",
        connectionState: nextState,
      },
    })
    .eq("id", connectionId)
    .eq("user_id", user.id);

  if (error) {
    redirect(`/credit-data?error=${encodeURIComponent(error.message)}`);
  }

  redirect(`/api/credit-data/connect?connection_id=${connectionId}`);
}

async function disconnectConnection(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const connectionId = String(formData.get("connection_id") || "").trim();

  if (!connectionId) {
    redirect("/credit-data?error=missing-connection");
  }

  const { data: connection, error: connectionError } = await supabase
    .from("credit_connections")
    .select("id, metadata")
    .eq("id", connectionId)
    .eq("user_id", user.id)
    .single();

  if (connectionError || !connection) {
    redirect("/credit-data?error=connection-not-found");
  }

  const currentMetadata =
    connection.metadata && typeof connection.metadata === "object"
      ? connection.metadata
      : {};

  const { error } = await supabase
    .from("credit_connections")
    .update({
      status: "disconnected",
      metadata: {
        ...currentMetadata,
        stage: "initial_setup",
        notes: "connection marked as disconnected by user",
        connectionState: null,
      },
    })
    .eq("id", connectionId)
    .eq("user_id", user.id);

  if (error) {
    redirect(`/credit-data?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/credit-data?success=connection-disconnected");
}

type CreditDataPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

export default async function CreditDataPage({
  searchParams,
}: CreditDataPageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const overview = await getCreditDataOverview(supabase, user.id);
  const isracardConfig = getCreditProviderIntegrationConfig({
    providerId: "isracard",
    providerLabel: "ישראכרט",
    connectionId: "preview",
  });

  const successMessageMap: Record<string, string> = {
    "connection-disconnected": "החיבור סומן כמנותק.",
    "authorization-completed": "חיבור האשראי אושר והושלם בהצלחה.",
    "authorization-cancelled": "תהליך החיבור בוטל וחזר למצב הכנה.",
  };

  const errorMessageMap: Record<string, string> = {
    "missing-fields": "יש לבחור חברת אשראי לפני יצירת חיבור.",
    "missing-connection": "לא נבחר חיבור אשראי.",
    "connection-not-found": "חיבור האשראי לא נמצא.",
    "invalid-credit-callback": "חזרנו מתהליך חיבור בלי נתוני callback תקינים.",
    "invalid-credit-state": "אימות תהליך החיבור נכשל. נסה להתחיל את החיבור מחדש.",
  };

  const successMessage = params?.success
    ? successMessageMap[params.success] ?? ""
    : "";
  const errorMessage = params?.error
    ? errorMessageMap[params.error] ?? params.error
    : "";

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                חיבור אשראי
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                חיבור כרטיסי אשראי
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                כאן בוחרים את חברת האשראי שרוצים לחבר, ויוצרים חיבור ראשוני מבודד
                דרך ספק צד ג&#39; לקראת חיבור אמיתי בהמשך.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium text-slate-500">מצב תשתית</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {overview.schemaReady ? "מוכן ליצירת חיבורים" : "נדרשת מיגרציה"}
              </p>
            </div>
          </div>
        </section>

        {successMessage && <FlashMessage message={successMessage} />}
        {errorMessage && <FlashMessage type="error" message={errorMessage} />}

        {!overview.schemaReady && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-amber-900">נדרשת הכנת מסד נתונים</h3>
            <p className="mt-2 text-sm text-amber-800">
              לפני יצירת חיבור אשראי צריך להריץ את קובץ המיגרציה
              <code className="mx-1">supabase/migrations/20260415_create_credit_data_tables.sql</code>
            </p>
            <p className="mt-2 text-sm text-amber-800">מצב נוכחי: {overview.schemaErrorMessage}</p>
          </section>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
            <div>
              <h3 className="text-xl font-bold text-slate-900">בחר חברת אשראי</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                כל יצירת חיבור פותחת עכשיו גם תהליך חיבור ראשוני, כדי שנוכל לעבור
                למסך הרשאה מסודר ולהכין callback אמיתי מול ספק חיצוני.
              </p>

              <form action={createPlaceholderConnection} className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    חברת האשראי
                  </span>
                  <select
                    name="provider_id"
                    defaultValue="isracard"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900"
                    disabled={!overview.schemaReady}
                  >
                    {creditCardProviders.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.title} - {provider.badge}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={!overview.schemaReady}
                  className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  התחל חיבור
                </button>
              </form>

              <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                יעד ראשון מומלץ: ישראכרט. כדי לעבור להפניה חיצונית אמיתית צריך
                להגדיר
                <code className="mx-1">CREDIT_ISRACARD_CONNECT_URL</code>
                {isracardConfig.missingConfiguration.includes("NEXT_PUBLIC_APP_URL") &&
                  " וגם NEXT_PUBLIC_APP_URL"}.
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h4 className="text-base font-semibold text-slate-900">חברות זמינות להתחלה</h4>
              <div className="mt-4 space-y-3">
                {creditCardProviders.map((provider) => (
                  <div key={provider.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-900">{provider.title}</p>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                        {provider.badge}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {provider.description}
                    </p>
                    {provider.id === "isracard" && (
                      <p className="mt-2 text-xs text-slate-500">
                        {isracardConfig.mode === "external_redirect"
                          ? "תצורת הפניה חיצונית כבר זמינה."
                          : "כרגע ייפתח מסך ביניים עד להגדרת ספק חיצוני אמיתי."}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h3 className="text-xl font-bold text-slate-900">חיבורים שנוצרו</h3>
              <p className="mt-2 text-sm text-slate-600">
                כאן רואים אילו חברות אשראי כבר הוכנו לחיבור, מי ממתין לאישור,
                ומי כבר עבר את שלב ההרשאה הראשוני.
              </p>
            </div>
            <p className="text-sm text-slate-500">סה&quot;כ חיבורים: {overview.connections.length}</p>
          </div>

          {overview.connections.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">עדיין לא נוצר חיבור לחברת אשראי.</p>
          ) : (
            <div className="mt-5 space-y-4">
              {overview.connections.map((connection) => (
                <div key={connection.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2">
                      <p className="text-lg font-semibold text-slate-900">
                        {getMetadataString(connection.metadata, "providerLabel") ||
                          connection.display_name}
                      </p>
                      <div className="flex flex-wrap gap-2 text-sm">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                          מצב: {getConnectionStatusLabel(connection.status)}
                        </span>
                        {getMetadataString(connection.metadata, "providerBadge") && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                            {getMetadataString(connection.metadata, "providerBadge")}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-500">
                        סנכרון אחרון: {formatDateTime(connection.last_synced_at)}
                      </p>
                      {getMetadataString(connection.metadata, "nextStep") && (
                        <p className="text-sm text-slate-600">
                          השלב הבא: {getMetadataString(connection.metadata, "nextStep")}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {connection.status === "pending" && (
                        <Link
                          href={`/api/credit-data/connect?connection_id=${connection.id}`}
                          className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
                        >
                          המשך חיבור
                        </Link>
                      )}

                      {connection.status === "disconnected" ? (
                        <form action={reconnectConnection}>
                          <input type="hidden" name="connection_id" value={connection.id} />
                          <button
                            type="submit"
                            className="rounded-xl border border-slate-300 px-4 py-2 text-sm text-slate-900 hover:bg-slate-50"
                          >
                            חבר מחדש
                          </button>
                        </form>
                      ) : (
                        <form action={disconnectConnection}>
                          <input type="hidden" name="connection_id" value={connection.id} />
                          <button
                            type="submit"
                            className="rounded-xl border border-slate-300 px-4 py-2 text-sm text-slate-900 hover:bg-slate-50"
                          >
                            נתק חיבור
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
