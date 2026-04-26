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
    "חשבונות",
    "קניות לבית",
    "אופנה ואקססוריז",
    "חופשות ונופשים",
    "פנאי",
    "מתנות",
    "אחר",
  ],
  income: ["משכורת", "מענקים", "אחר"],
} as const satisfies Record<DefaultCategoryType, readonly string[]>;

const defaultCategories = [
  { name: "דיור", type: "expense" as const },
  { name: "מזון", type: "expense" as const },
  { name: "תחבורה", type: "expense" as const },
  { name: "בריאות", type: "expense" as const },
  { name: "ביטוחים", type: "expense" as const },
  { name: "חשבונות", type: "expense" as const },
  { name: "קניות לבית", type: "expense" as const },
  { name: "אופנה ואקססוריז", type: "expense" as const },
  { name: "חופשות ונופשים", type: "expense" as const },
  { name: "רכב", type: "expense" as const },
  { name: "פנאי", type: "expense" as const },
  { name: "מתנות", type: "expense" as const },
  { name: "אחר", type: "expense" as const },
  { name: "משכורת", type: "income" as const },
  { name: "מענקים", type: "income" as const },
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
  const allowedNames = new Set<string>(focusedCategoryNames[type]);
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

  const hasLegacyFashionCategory = (existingCategories ?? []).some(
    (category) => category.type === "expense" && category.name === "ביגוד"
  );
  const hasFashionCategory = (existingCategories ?? []).some(
    (category) =>
      category.type === "expense" && category.name === "אופנה ואקססוריז"
  );

  if (hasLegacyFashionCategory && !hasFashionCategory) {
    const { error: renameError } = await supabase
      .from("categories")
      .update({ name: "אופנה ואקססוריז" })
      .eq("user_id", userId)
      .eq("type", "expense")
      .eq("name", "ביגוד");

    if (renameError) {
      throw new Error(renameError.message);
    }
  }

  const existingKeys = new Set(
    (existingCategories ?? []).map((category) => {
      const categoryName =
        category.type === "expense" && category.name === "ביגוד"
          ? "אופנה ואקססוריז"
          : category.name;

      return `${category.type}:${categoryName}`;
    })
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
