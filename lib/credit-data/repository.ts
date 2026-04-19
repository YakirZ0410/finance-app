import { SupabaseClient } from "@supabase/supabase-js";

type CreditConnectionRow = {
  id: string;
  provider: string;
  provider_account_id: string | null;
  display_name: string;
  status: string;
  connection_mode: string;
  consent_expires_at: string | null;
  last_synced_at: string | null;
  created_at: string;
  metadata: Record<string, unknown>;
};

type CreditSyncRunRow = {
  id: string;
  connection_id: string;
  status: string;
  sync_mode: string;
  started_at: string;
  finished_at: string | null;
  transactions_received: number;
  transactions_inserted: number;
  error_message: string | null;
};

type CreditTransactionRow = {
  id: string;
  connection_id: string;
  posted_at: string;
  merchant_name: string | null;
  description: string;
  amount: number;
  currency: string;
  status: string;
  provider: string;
  imported_transaction_id: string | null;
};

export type CreditDataOverview = {
  schemaReady: boolean;
  schemaErrorMessage: string;
  connections: CreditConnectionRow[];
  syncRuns: CreditSyncRunRow[];
  transactions: CreditTransactionRow[];
};

function isMissingRelationError(message: string) {
  const normalized = message.toLowerCase();

  return (
    normalized.includes("does not exist") ||
    normalized.includes("relation") ||
    normalized.includes("could not find the table")
  );
}

export async function getCreditDataOverview(
  supabase: SupabaseClient,
  userId: string
): Promise<CreditDataOverview> {
  const { data: connections, error: connectionsError } = await supabase
    .from("credit_connections")
    .select(
      "id, provider, provider_account_id, display_name, status, connection_mode, consent_expires_at, last_synced_at, created_at, metadata"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (connectionsError) {
    return {
      schemaReady: false,
      schemaErrorMessage: isMissingRelationError(connectionsError.message)
        ? "טבלאות חיבורי האשראי עדיין לא נוצרו במסד הנתונים."
        : connectionsError.message,
      connections: [],
      syncRuns: [],
      transactions: [],
    };
  }

  const { data: syncRuns, error: syncRunsError } = await supabase
    .from("credit_sync_runs")
    .select(
      "id, connection_id, status, sync_mode, started_at, finished_at, transactions_received, transactions_inserted, error_message"
    )
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(8);

  if (syncRunsError) {
    return {
      schemaReady: false,
      schemaErrorMessage: syncRunsError.message,
      connections: connections ?? [],
      syncRuns: [],
      transactions: [],
    };
  }

  const { data: transactions, error: transactionsError } = await supabase
    .from("credit_transactions_raw")
    .select(
      "id, connection_id, posted_at, merchant_name, description, amount, currency, status, provider, imported_transaction_id"
    )
    .eq("user_id", userId)
    .order("posted_at", { ascending: false })
    .limit(12);

  if (transactionsError) {
    return {
      schemaReady: false,
      schemaErrorMessage: transactionsError.message,
      connections: connections ?? [],
      syncRuns: syncRuns ?? [],
      transactions: [],
    };
  }

  return {
    schemaReady: true,
    schemaErrorMessage: "",
    connections: connections ?? [],
    syncRuns: syncRuns ?? [],
    transactions: transactions ?? [],
  };
}
