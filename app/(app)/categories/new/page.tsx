import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import NewCategoryForm from "@/components/categories/new-category-form";

type ActionState = {
  error: string;
};

async function createCategory(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const name = String(formData.get("name") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const color = String(formData.get("color") || "").trim();

  if (!name) {
    return { error: "יש להזין שם קטגוריה." };
  }

  if (type !== "income" && type !== "expense") {
    return { error: "סוג קטגוריה לא תקין." };
  }

  const { error } = await supabase.from("categories").insert({
    user_id: user.id,
    name,
    type,
    color: color || null,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "כבר קיימת קטגוריה עם אותו שם ואותו סוג." };
    }

    return { error: error.message };
  }

  redirect("/categories?success=created");
}

export default async function NewCategoryPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">הוספת קטגוריה</h1>
          <Link
            href="/categories"
            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
          >
            חזרה לקטגוריות
          </Link>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <NewCategoryForm createCategory={createCategory} />
        </div>
      </div>
    </main>
  );
}