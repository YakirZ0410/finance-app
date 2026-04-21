import { SupabaseClient } from "@supabase/supabase-js";

export type DefaultCategoryType = "income" | "expense";

const focusedCategoryNames = {
  expense: [
    "דיור",
    "מזון",
    "תחבורה",
    "רכב",
    "בריאות",
    "ביטוחים",
    "תקשורת",
    "חשבונות",
    "קניות לבית",
    "פנאי",
    "מתנות",
    "אחר",
  ],
  income: ["משכורת", "החזרים", "אחר"],
} as const satisfies Record<DefaultCategoryType, readonly string[]>;

const defaultCategories = [
  { name: "דיור", type: "expense" as const },
  { name: "מזון", type: "expense" as const },
  { name: "תחבורה", type: "expense" as const },
  { name: "בריאות", type: "expense" as const },
  { name: "ביטוחים", type: "expense" as const },
  { name: "תקשורת", type: "expense" as const },
  { name: "חשבונות", type: "expense" as const },
  { name: "קניות לבית", type: "expense" as const },
  { name: "רכב", type: "expense" as const },
  { name: "פנאי", type: "expense" as const },
  { name: "מתנות", type: "expense" as const },
  { name: "אחר", type: "expense" as const },
  { name: "משכורת", type: "income" as const },
  { name: "החזרים", type: "income" as const },
  { name: "אחר", type: "income" as const },
] as const;

export function getFocusedCategoryNames(type: DefaultCategoryType) {
  return focusedCategoryNames[type];
}

export function getVisibleCategories<T extends { id: string; name: string; type: DefaultCategoryType }>(
  categories: T[],
  type: DefaultCategoryType,
  selectedCategoryId?: string
) {
  const allowedNames = new Set(focusedCategoryNames[type]);
  const selectedCategory = selectedCategoryId
    ? categories.find((category) => category.id === selectedCategoryId)
    : undefined;

  const filteredCategories = categories.filter((category) => {
    return category.type === type && allowedNames.has(category.name);
  });

  if (
    selectedCategory &&
    selectedCategory.type === type &&
    !filteredCategories.some((category) => category.id === selectedCategory.id)
  ) {
    return [...filteredCategories, selectedCategory];
  }

  return filteredCategories;
}

export async function ensureDefaultCategories(
  supabase: SupabaseClient,
  userId: string
) {
  const { data: existingCategories, error: existingCategoriesError } =
    await supabase
      .from("categories")
      .select("name, type")
      .eq("user_id", userId);

  if (existingCategoriesError) {
    throw new Error(existingCategoriesError.message);
  }

  const existingKeys = new Set(
    (existingCategories ?? []).map((category) => `${category.type}:${category.name}`)
  );

  const categoriesToInsert = defaultCategories
    .filter((category) => !existingKeys.has(`${category.type}:${category.name}`))
    .map((category) => ({
      user_id: userId,
      name: category.name,
      type: category.type,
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
