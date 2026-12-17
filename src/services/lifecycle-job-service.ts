import { destroyLogo, isCloudinaryConfigured } from "@/lib/cloudinary-logo";
import { deletionDate, isDueForDeletion, stichtag } from "@/lib/event-lifecycle";
import { dueMail, type LifecycleMail } from "@/lib/lifecycle-mails";
import { deleteEventById, getAllLifecycleRows, markMailSent } from "@/repositories/event-repository";
import { addDays } from "@/lib/date-poll";
import { deleteExpiredUsedFreeEvents } from "@/repositories/entitlement-repository";
import { deleteHelpUsageBefore } from "@/repositories/help-usage-repository";
import { deletePendingReviewsCreatedBefore } from "@/repositories/review-repository";
import { getUsersDueForFeedbackRequest, markFeedbackRequestSent } from "@/repositories/user-repository";
import { sweepOrphanLogos } from "@/services/event-logo-service";
import { sendMissingConfirmations, sendNoEffectReminder } from "@/services/checkout-service";
import { sendFeedbackRequestMail, sendLifecycleMail } from "@/services/notification-service";

// Feedback that was never approved is deleted this many days after it came in.
export const PENDING_REVIEW_MAX_DAYS = 30;

// Daily job. Idempotent: deletions are final and every mail is marked after
// it was sent, so a second run on the same day does nothing. `<=` rules in
// dueMail / isDueForDeletion catch up on a skipped day. An error on one
// event is logged and never stops the others; its mail is retried next run.
export async function runLifecycleJob(today: string): Promise<{ mailed: number; deleted: number; logosSwept: number }> {
  const rows = await getAllLifecycleRows();
  let mailed = 0;
  let deleted = 0;

  for (const row of rows) {
    const day = stichtag(row);
    if (isDueForDeletion(day, today)) {
      try {
        await deleteEventById(row.id);
        deleted += 1;
      } catch (error) {
        console.error(`Lifecycle job: deleting event ${row.id} failed:`, error);
        continue;
      }
      if (row.ownerId && isCloudinaryConfigured()) {
        try {
          await destroyLogo(row.ownerId, row.id);
        } catch (error) {
          console.error(`Lifecycle job: destroying the logo of event ${row.id} failed:`, error);
        }
      }
      continue;
    }

    const kind = dueMail(row, today);
    if (kind) {
      try {
        if (await sendLifecycleMail(kind, row, mailDate(kind, day, row.latestPollDate))) {
          await markMailSent(row.id, kind);
          mailed += 1;
        }
      } catch (error) {
        console.error(`Lifecycle job: ${kind} mail for event ${row.id} failed:`, error);
      }
    }
  }
  mailed += await sendFeedbackRequests(today);
  // Order confirmations that failed right after payment (legally required).
  try {
    mailed += await sendMissingConfirmations(new Date());
  } catch (error) {
    console.error("Lifecycle job: sending missing order confirmations failed:", error);
  }
  // Reminds the owner every day of paid purchases without effect that still
  // wait for their refund (an owner mail, not counted in mailed).
  try {
    await sendNoEffectReminder();
  } catch (error) {
    console.error("Lifecycle job: reminder of purchases to refund failed:", error);
  }
  try {
    await deletePendingReviewsCreatedBefore(addDays(today, -PENDING_REVIEW_MAX_DAYS));
  } catch (error) {
    console.error("Lifecycle job: deleting unreviewed feedback failed:", error);
  }
  // Help-chat counters are only needed for today.
  try {
    await deleteHelpUsageBefore(today);
  } catch (error) {
    console.error("Lifecycle job: deleting help-chat counters failed:", error);
  }
  // A deleted account's used free event is remembered for one year.
  try {
    await deleteExpiredUsedFreeEvents();
  } catch (error) {
    console.error("Lifecycle job: forgetting used free events of deleted accounts failed:", error);
  }
  // Uploaded logos that no event refers to any more (a failed earlier
  // cleanup, a deleted account): the images must not outlive their event.
  let logosSwept = 0;
  if (isCloudinaryConfigured()) {
    try {
      logosSwept = await sweepOrphanLogos();
    } catch (error) {
      console.error("Lifecycle job: sweeping orphan logos failed:", error);
    }
  }
  return { mailed, deleted, logosSwept };
}

// "Wie gefällt dir GASTZILLA?" - once per account, the day after sign-up.
// Marked per account after sending; an error on one account is logged and
// that account is asked again on the next run.
async function sendFeedbackRequests(today: string): Promise<number> {
  let accounts: string[];
  try {
    accounts = await getUsersDueForFeedbackRequest(today);
  } catch (error) {
    console.error("Lifecycle job: loading accounts for the feedback mail failed:", error);
    return 0;
  }
  let mailed = 0;
  for (const userId of accounts) {
    try {
      if (await sendFeedbackRequestMail(userId, today)) {
        await markFeedbackRequestSent(userId);
        mailed += 1;
      }
    } catch (error) {
      console.error(`Lifecycle job: feedback mail for account ${userId} failed:`, error);
    }
  }
  return mailed;
}

// The date a mail talks about.
function mailDate(kind: LifecycleMail, day: string, latestPollDate: string | null): string {
  if (kind === "deletion_notice") return deletionDate(day);
  if (kind === "poll_reminder") return latestPollDate ?? day;
  return day;
}
