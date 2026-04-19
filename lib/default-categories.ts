import { SupabaseClient } from "@supabase/supabase-js";

const essentialExpenseCategories = [
  "ביטוחים",
  "בריאות",
  "תקשורת",
  "תחבורה",
];

export async function ensureEssentialExpenseCategories(
  supabase: SupabaseClient,
  userId: string
) {
  const { data: existingCategories, error: existingCategoriesError } =
    await supabase
      .from("categories")
      .select("name")
      .eq("user_id", userId)
      .eq("type", "expense")
      .in("name", essentialExpenseCategories);

  if (existingCategoriesError) {
    throw new Error(existingCategoriesError.message);
  }

  const existingNames = new Set(
    (existingCategories ?? []).map((category) => category.name)
  );

  const categoriesToInsert = essentialExpenseCategories
    .filter((name) => !existingNames.has(name))
    .map((name) => ({
      user_id: userId,
      name,
      type: "expense" as const,
      color: null,
    }));

  if (categoriesToInsert.length === 0) {
    return;
  }

  const { error: insertError } = await supabase
    .from("categories")
    .insert(categoriesToInsert);

  if (insertError) {
    throw new Error(insertError.message);
  }
}
