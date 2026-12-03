import { eq, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { helpUsage } from "@/db/schema";

// Counts one more AI question for the user on `day` (YYYY-MM-DD) and returns
// the new count. One atomic upsert, so double clicks and two tabs count right.
export async function incrementHelpUsage(userId: string, day: string): Promise<number> {
  const [row] = await getDb()
    .insert(helpUsage)
    .values({ userId, day, count: 1 })
    .onConflictDoUpdate({
      target: [helpUsage.userId, helpUsage.day],
      set: { count: sql`${helpUsage.count} + 1` },
    })
    .returning({ count: helpUsage.count });
  return row.count;
}

// AI questions of every user on `day` (global daily limit). Each user counts
// at most `perUserCap`: questions refused by the per-user limit still raise
// that user's counter, and must not use up the global limit for everyone.
export async function totalHelpUsage(day: string, perUserCap: number): Promise<number> {
  const [row] = await getDb()
    .select({ total: sql<number>`coalesce(sum(least(${helpUsage.count}, ${perUserCap})), 0)::int` })
    .from(helpUsage)
    .where(eq(helpUsage.day, day));
  return Number(row?.total ?? 0);
}

// Daily cron: counters of earlier days are no longer needed.
export async function deleteHelpUsageBefore(day: string): Promise<void> {
  await getDb().delete(helpUsage).where(lt(helpUsage.day, day));
}
