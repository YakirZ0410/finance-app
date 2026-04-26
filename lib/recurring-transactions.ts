import { SupabaseClient } from "@supabase/supabase-js";

function getPeriodParts(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const period = `${year}-${String(month).padStart(2, "0")}`;

  return { year, month, period };
}

function buildTransactionDate(year: number, month: number, dayOfMonth: number) {
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.min(dayOfMonth, lastDayOfMonth);

  return `${year}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(
    2,
    "0"
  )}`;
}

function getPeriodKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function getMonthBounds(targetDate = new Date()) {
  const year = targetDate.getFullYear();
  const month = targetDate.getMonth() + 1;
  const period = getPeriodKey(year, month);
  const lastDayOfMonth = new Date(year, month, 0).getDate();

  return {
    year,
    month,
    period,
    monthStart: `${period}-01`,
    monthEnd: `${period}-${String(lastDayOfMonth).padStart(2, "0")}`,
  };
}

function getNextOccurrenceDate(
  frequency: "monthly" | "yearly",
  currentDate: Date,
  dayOfMonth: number
) {
  if (frequency === "yearly") {
    return new Date(
      currentDate.getFullYear() + 1,
      currentDate.getMonth(),
      dayOfMonth
    );
  }

  return new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    dayOfMonth
  );
}

function isDateWithinMonth(date: string, monthStart: string, monthEnd: string) {
  return date >= monthStart && date <= monthEnd;
}

export async function syncExpiredRecurringTransactions(
  supabase: SupabaseClient,
  userId: string,
  targetDate = new Date()
) {
  const today = targetDate.toISOString().split("T")[0];

  const { error } = await supabase
    .from("recurring_transactions")
    .update({ is_active: false })
    .eq("user_id", userId)
    .eq("is_active", true)
    .not("end_date", "is", null)
    .lt("end_date", today);

  if (error) {
    throw new Error(error.message);
  }
}

export async function resumeScheduledRecurringTransactions(
  supabase: SupabaseClient,
  userId: string,
  targetDate = new Date()
) {
  const { monthStart, monthEnd } = getMonthBounds(targetDate);

  const { data: recurringTransactions, error } = await supabase
    .from("recurring_transactions")
    .select("id, start_date, end_date, is_active")
    .eq("user_id", userId)
    .eq("is_active", false);

  if (error) {
    throw new Error(error.message);
  }

  const recurringIdsToResume = (recurringTransactions ?? [])
    .filter((item) => {
      if (!item.start_date) {
        return false;
      }

      const startsThisMonth = isDateWithinMonth(
        item.start_date,
        monthStart,
        monthEnd
      );
      const canStillRunThisMonth = !item.end_date || item.end_date >= monthStart;

      return startsThisMonth && canStillRunThisMonth;
    })
    .map((item) => item.id);

  if (recurringIdsToResume.length === 0) {
    return { resumed: 0 };
  }

  const { error: updateError } = await supabase
    .from("recurring_transactions")
    .update({ is_active: true })
    .eq("user_id", userId)
    .in("id", recurringIdsToResume);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return { resumed: recurringIdsToResume.length };
}

export async function generateRecurringTransactionsForMonth(
  supabase: SupabaseClient,
  userId: string,
  targetDate = new Date()
) {
  const { year, month, period } = getPeriodParts(targetDate);
  const { monthStart, monthEnd } = getMonthBounds(targetDate);

  const { data: recurringTransactions, error } = await supabase
    .from("recurring_transactions")
    .select(
      "id, title, type, amount, category_id, frequency, day_of_month, start_date, end_date, is_active"
    )
    .eq("user_id", userId)
    .eq("is_active", true);

  if (error) {
    throw new Error(error.message);
  }

  const itemsToInsert =
    recurringTransactions
      ?.filter((item) => {
        if (!item.is_active) return false;

        if (item.start_date && item.start_date > monthEnd) {
          return false;
        }

        if (item.end_date && item.end_date < monthStart) {
          return false;
        }

        if (item.frequency === "yearly") {
          const startMonth = new Date(item.start_date).getMonth() + 1;
          if (startMonth !== month) {
            return false;
          }
        }

        return true;
      })
      .map((item) => ({
        user_id: userId,
        title: item.title,
        type: item.type,
        amount: item.amount,
        category_id: item.category_id,
        transaction_date: buildTransactionDate(year, month, item.day_of_month),
        source_recurring_id: item.id,
        source_recurring_period: period,
      })) ?? [];

  if (itemsToInsert.length === 0) {
    return { inserted: 0, period };
  }

  const { error: insertError } = await supabase.from("transactions").upsert(
    itemsToInsert,
    {
      onConflict: "user_id,source_recurring_id,source_recurring_period",
      ignoreDuplicates: true,
    }
  );

  if (insertError) {
    throw new Error(insertError.message);
  }

  return {
    inserted: itemsToInsert.length,
    period,
  };
}

export async function generateRecurringTransactionsForUpcomingMonths(
  supabase: SupabaseClient,
  userId: string,
  monthsAhead = 12,
  targetDate = new Date()
) {
  let inserted = 0;

  for (let monthOffset = 0; monthOffset <= monthsAhead; monthOffset += 1) {
    const monthDate = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth() + monthOffset,
      1
    );
    const result = await generateRecurringTransactionsForMonth(
      supabase,
      userId,
      monthDate
    );

    inserted += result.inserted;
  }

  return { inserted };
}

export async function backfillRecurringTransactionsFromStartDate(
  supabase: SupabaseClient,
  userId: string,
  recurringTransactionId: string,
  untilDate = new Date()
) {
  const { data: recurringTransaction, error: recurringTransactionError } =
    await supabase
      .from("recurring_transactions")
      .select(
        "id, title, type, amount, category_id, frequency, day_of_month, start_date, end_date, is_active"
      )
      .eq("id", recurringTransactionId)
      .eq("user_id", userId)
      .single();

  if (recurringTransactionError || !recurringTransaction) {
    throw new Error("הפעולה הקבועה לא נמצאה לצורך מילוי אוטומטי.");
  }

  if (!recurringTransaction.is_active) {
    return { inserted: 0 };
  }

  const startDate = new Date(recurringTransaction.start_date);

  if (Number.isNaN(startDate.getTime())) {
    throw new Error("תאריך התחלה של הפעולה הקבועה אינו תקין.");
  }

  const targetMonthDate = new Date(
    untilDate.getFullYear(),
    untilDate.getMonth(),
    1
  );
  const startMonthDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    1
  );

  if (startMonthDate > targetMonthDate) {
    return { inserted: 0 };
  }

  const itemsToInsert: {
    user_id: string;
    title: string;
    type: string;
    amount: number;
    category_id: string | null;
    transaction_date: string;
    source_recurring_id: string;
    source_recurring_period: string;
  }[] = [];

  const currentDate = new Date(startMonthDate);

  while (currentDate <= targetMonthDate) {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const period = getPeriodKey(year, month);
    const monthBounds = getMonthBounds(new Date(year, month - 1, 1));
    const monthStart = monthBounds.monthStart;
    const monthEnd = monthBounds.monthEnd;

    const isAfterStart = recurringTransaction.start_date <= monthEnd;
    const isBeforeEnd =
      !recurringTransaction.end_date ||
      recurringTransaction.end_date >= monthStart;
    const matchesFrequency =
      recurringTransaction.frequency === "monthly" ||
      month === startDate.getMonth() + 1;

    if (isAfterStart && isBeforeEnd && matchesFrequency) {
      itemsToInsert.push({
        user_id: userId,
        title: recurringTransaction.title,
        type: recurringTransaction.type,
        amount: Number(recurringTransaction.amount),
        category_id: recurringTransaction.category_id,
        transaction_date: buildTransactionDate(
          year,
          month,
          recurringTransaction.day_of_month
        ),
        source_recurring_id: recurringTransaction.id,
        source_recurring_period: period,
      });
    }

    currentDate.setMonth(currentDate.getMonth() + 1);
  }

  if (itemsToInsert.length === 0) {
    return { inserted: 0 };
  }

  const { error: insertError } = await supabase.from("transactions").upsert(
    itemsToInsert,
    {
      onConflict: "user_id,source_recurring_id,source_recurring_period",
      ignoreDuplicates: true,
    }
  );

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { inserted: itemsToInsert.length };
}

export async function cleanupOrphanedRecurringTransactions(
  supabase: SupabaseClient,
  userId: string
) {
  const { data: recurringTransactions, error: recurringTransactionsError } =
    await supabase
      .from("recurring_transactions")
      .select("id")
      .eq("user_id", userId);

  if (recurringTransactionsError) {
    throw new Error(recurringTransactionsError.message);
  }

  const activeRecurringIds = new Set(
    (recurringTransactions ?? []).map((item) => item.id)
  );

  const { data: generatedTransactions, error: generatedTransactionsError } =
    await supabase
      .from("transactions")
      .select("id, source_recurring_id")
      .eq("user_id", userId)
      .not("source_recurring_id", "is", null);

  if (generatedTransactionsError) {
    throw new Error(generatedTransactionsError.message);
  }

  const orphanTransactionIds = (generatedTransactions ?? [])
    .filter((item) => {
      return (
        typeof item.source_recurring_id === "string" &&
        !activeRecurringIds.has(item.source_recurring_id)
      );
    })
    .map((item) => item.id);

  if (orphanTransactionIds.length === 0) {
    return { deleted: 0 };
  }

  const { error: deleteError } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .in("id", orphanTransactionIds);

  if (deleteError) {
    throw new Error(deleteError.message);
  }

  return { deleted: orphanTransactionIds.length };
}

export async function pauseRecurringTransactionForCurrentMonth(
  supabase: SupabaseClient,
  userId: string,
  recurringId: string,
  targetDate = new Date()
) {
  const { data: recurringTransaction, error: recurringTransactionError } =
    await supabase
      .from("recurring_transactions")
      .select(
        "id, title, type, amount, category_id, frequency, day_of_month, start_date, end_date, is_active"
      )
      .eq("id", recurringId)
      .eq("user_id", userId)
      .single();

  if (recurringTransactionError || !recurringTransaction) {
    throw new Error("הפעולה הקבועה לא נמצאה.");
  }

  const { year, month, period } = getMonthBounds(targetDate);

  const { error: deleteGeneratedTransactionError } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("source_recurring_id", recurringId)
    .eq("source_recurring_period", period);

  if (deleteGeneratedTransactionError) {
    throw new Error(deleteGeneratedTransactionError.message);
  }

  const nextOccurrenceDate = getNextOccurrenceDate(
    recurringTransaction.frequency as "monthly" | "yearly",
    new Date(year, month - 1, recurringTransaction.day_of_month),
    recurringTransaction.day_of_month
  );

  const nextOccurrenceStartDate = buildTransactionDate(
    nextOccurrenceDate.getFullYear(),
    nextOccurrenceDate.getMonth() + 1,
    recurringTransaction.day_of_month
  );

  const { error: deactivateRecurringError } = await supabase
    .from("recurring_transactions")
    .update({
      is_active: false,
      start_date: nextOccurrenceStartDate,
    })
    .eq("id", recurringId)
    .eq("user_id", userId);

  if (deactivateRecurringError) {
    throw new Error(deactivateRecurringError.message);
  }
}

export async function activateRecurringTransaction(
  supabase: SupabaseClient,
  userId: string,
  recurringId: string,
  targetDate = new Date()
) {
  const { data: recurringTransaction, error: recurringTransactionError } =
    await supabase
      .from("recurring_transactions")
      .select(
        "id, day_of_month, end_date, is_active"
      )
      .eq("id", recurringId)
      .eq("user_id", userId)
      .single();

  if (recurringTransactionError || !recurringTransaction) {
    throw new Error("הפעולה הקבועה לא נמצאה.");
  }

  const { year, month } = getMonthBounds(targetDate);
  const restartDate = buildTransactionDate(
    year,
    month,
    recurringTransaction.day_of_month
  );

  const nextEndDate =
    recurringTransaction.end_date && recurringTransaction.end_date < restartDate
      ? null
      : recurringTransaction.end_date;

  const { error: activateRecurringError } = await supabase
    .from("recurring_transactions")
    .update({
      is_active: true,
      start_date: restartDate,
      end_date: nextEndDate,
    })
    .eq("id", recurringId)
    .eq("user_id", userId);

  if (activateRecurringError) {
    throw new Error(activateRecurringError.message);
  }
}

export async function pauseRecurringTransactionFromNextMonth(
  supabase: SupabaseClient,
  userId: string,
  recurringId: string,
  targetDate = new Date()
) {
  const { data: recurringTransaction, error: recurringTransactionError } =
    await supabase
      .from("recurring_transactions")
      .select(
        "id, title, type, amount, category_id, frequency, day_of_month, start_date, end_date, is_active"
      )
      .eq("id", recurringId)
      .eq("user_id", userId)
      .single();

  if (recurringTransactionError || !recurringTransaction) {
    throw new Error("הפעולה הקבועה לא נמצאה.");
  }

  const { year, month, period } = getMonthBounds(targetDate);

  const { error: ensureCurrentPeriodError } = await supabase
    .from("transactions")
    .upsert(
      {
        user_id: userId,
        title: recurringTransaction.title,
        type: recurringTransaction.type,
        amount: recurringTransaction.amount,
        category_id: recurringTransaction.category_id,
        transaction_date: buildTransactionDate(
          year,
          month,
          recurringTransaction.day_of_month
        ),
        source_recurring_id: recurringTransaction.id,
        source_recurring_period: period,
      },
      {
        onConflict: "user_id,source_recurring_id,source_recurring_period",
        ignoreDuplicates: true,
      }
    );

  if (ensureCurrentPeriodError) {
    throw new Error(ensureCurrentPeriodError.message);
  }

  const { error: deactivateRecurringError } = await supabase
    .from("recurring_transactions")
    .update({
      is_active: true,
      end_date: buildTransactionDate(
        year,
        month,
        recurringTransaction.day_of_month
      ),
    })
    .eq("id", recurringId)
    .eq("user_id", userId);

  if (deactivateRecurringError) {
    throw new Error(deactivateRecurringError.message);
  }
}

export async function cancelRecurringPauseFromNextMonth(
  supabase: SupabaseClient,
  userId: string,
  recurringId: string
) {
  const { data: recurringTransaction, error: recurringTransactionError } =
    await supabase
      .from("recurring_transactions")
      .select("id")
      .eq("id", recurringId)
      .eq("user_id", userId)
      .single();

  if (recurringTransactionError || !recurringTransaction) {
    throw new Error("הפעולה הקבועה לא נמצאה.");
  }

  const { error: clearPauseError } = await supabase
    .from("recurring_transactions")
    .update({
      is_active: true,
      end_date: null,
    })
    .eq("id", recurringId)
    .eq("user_id", userId);

  if (clearPauseError) {
    throw new Error(clearPauseError.message);
  }
}
