import { SupabaseClient } from "@supabase/supabase-js";

const leisureDiningKeywords = [
  "בית קפה",
  "בתי קפה",
  "קפה",
  "מסעדה",
  "מסעדות",
] as const;

const previousDiningCategoryNames = [
  "מזון",
  "אוכל",
  "מסעדה",
  "מסעדות",
] as const;

export async function recategorizeDiningTransactionsAsLeisure(
  supabase: SupabaseClient,
  userId: string
) {
  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name")
    .eq("user_id", userId)
    .eq("type", "expense");

  if (categoriesError) {
    throw new Error(categoriesError.message);
  }

  const leisureCategory = categories?.find((category) => category.name === "פנאי");

  if (!leisureCategory) {
    return;
  }

  const previousDiningCategoryIds = new Set(
    (categories ?? [])
      .filter((category) => previousDiningCategoryNames.includes(category.name))
      .map((category) => category.id)
  );

  const titleFilters = leisureDiningKeywords
    .map((keyword) => `title.ilike.%${keyword}%`)
    .join(",");

  const { data: diningTransactions, error: diningTransactionsError } = await supabase
    .from("transactions")
    .select("id, category_id")
    .eq("user_id", userId)
    .eq("type", "expense")
    .or(titleFilters);

  if (diningTransactionsError) {
    throw new Error(diningTransactionsError.message);
  }

  const transactionIdsToUpdate = (diningTransactions ?? [])
    .filter((transaction) => {
      return (
        !transaction.category_id ||
        previousDiningCategoryIds.has(transaction.category_id)
      );
    })
    .map((transaction) => transaction.id);

  if (transactionIdsToUpdate.length === 0) {
    return;
  }

  const { error: updateError } = await supabase
    .from("transactions")
    .update({ category_id: leisureCategory.id })
    .eq("user_id", userId)
    .in("id", transactionIdsToUpdate);

  if (updateError) {
    throw new Error(updateError.message);
  }
}
