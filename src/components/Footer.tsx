import { BadgeRemoveButton } from "@/components/BadgeRemoveButton";
import { useTranslations } from "next-intl";
import { CopyPasswordButton } from "@/components/CopyPasswordButton";
import { EditableField } from "@/components/EditableField";
import { InvitationTextButton } from "@/components/InvitationTextButton";
import { LockIcon } from "@/components/EditIcons";
import { MadeWithBadge } from "@/components/MadeWithBadge";
import { ShareQrCode } from "@/components/ShareQrCode";
import type { EventConfig } from "@/lib/event-config";
import type { InvitationFacts } from "@/lib/invitation-text";
import type { UnlockContext } from "@/lib/products";
import { buildQrCode } from "@/lib/qr";
import { buildEventShareUrl } from "@/lib/share";
import type { EventFieldKey } from "@/lib/validation";

type FooterProps = {
  config: EventConfig;
  eventId: string;
  slug: string;
  isOwner: boolean;
  /** Owner only (null for everyone else): goes into the invitation text. */
  accessPassword: string | null;
  /** "Ohne GASTZILLA-Hinweis" bought: the badge is gone for everyone. */
  badgeHidden: boolean;
  /** Owner only, while the badge shows and the event can still change:
   *  the X at the badge that offers removing it. */
  removeBadge: UnlockContext | null;
  /** The event is over: nothing can be edited (sharing and the legal links
   *  stay). */
  readOnly?: boolean;
};

type ContactField = {
  fieldKey: EventFieldKey;
  value: string;
  placeholder: string;
  ariaLabel: string;
  link?: { href: string };
};

export function Footer({
  config,
  eventId,
  slug,
  isOwner,
  accessPassword,
  badgeHidden,
  removeBadge,
  readOnly = false,
}: FooterProps) {
  const t = useTranslations("event");
  const canEdit = isOwner && !readOnly;
  const contactFields: ContactField[] = [
    {
      fieldKey: "contactName",
      value: config.contact.name,
      placeholder: t("deinName"),
      ariaLabel: t("contactNameEdit"),
    },
    {
      fieldKey: "contactPhone",
      value: config.contact.phone,
      placeholder: t("phonePlaceholder"),
      ariaLabel: t("phoneEdit"),
    },
    {
      fieldKey: "contactEmail",
      value: config.contact.email,
      placeholder: "E-Mail-Adresse",
      ariaLabel: t("emailEdit"),
      link: { href: `mailto:${config.contact.email}` },
    },
  ];

  // Guests only see filled-in rows (no blank lines, and no "Kontakt"
  // heading at all when nothing is filled in); the owner sees every row with
  // its placeholder so empty ones can still be filled in.
  const visibleFields = canEdit
    ? contactFields
    : contactFields.filter((field) => field.value.trim() !== "");
  const shareUrl = buildEventShareUrl(slug);
  const qr = buildQrCode(shareUrl);
  const invitationFacts: InvitationFacts = {
    title: config.title,
    dateLabel: config.dateLabel,
    timeLabel: config.timeLabel,
    location: config.locationLabel,
    contactName: config.contact.name,
    url: shareUrl,
    password: accessPassword,
    dateMode: config.dateMode,
  };

  return (
    <footer className="page-shell py-6">
      <div className="rounded-[2rem] border border-leaf/20 bg-[var(--surface)] p-5 text-center shadow-(--shadow) sm:p-8">
        {visibleFields.length > 0 ? (
          <>
            <h2 className="font-display text-2xl text-leaf-dark">{t("kontakt")}</h2>
            <div className="mt-3 text-muted">
              {visibleFields.map((field) => (
                <div key={field.fieldKey}>
                  <EditableField
                    eventId={eventId}
                    fieldKey={field.fieldKey}
                    value={field.value}
                    placeholder={field.placeholder}
                    isOwner={canEdit}
                    ariaLabel={field.ariaLabel}
                    className="text-muted"
                    link={field.link}
                  />
                </div>
              ))}
            </div>
          </>
        ) : null}
        {isOwner && accessPassword ? (
          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-leaf/10 px-3 py-1 text-xs font-bold text-leaf-dark">
            <LockIcon />
            {t("passwortgeschutzt")}
          </p>
        ) : null}
        <MadeWithBadge
          share={{ url: shareUrl, title: config.title }}
          hidden={badgeHidden}
          removeButton={removeBadge ? <BadgeRemoveButton eventId={eventId} unlock={removeBadge} /> : undefined}
          extraAction={
            <>
              {/* Everyone gets the QR code (next to "share"). */}
              <ShareQrCode qr={qr} url={shareUrl} slug={slug} title={config.title} />
              {isOwner ? (
                <>
                  {accessPassword ? (
                    <CopyPasswordButton password={accessPassword} className="bg-surface" />
                  ) : null}
                  {readOnly ? null : (
                    <InvitationTextButton
                      eventId={eventId}
                      className="bg-surface"
                      facts={invitationFacts}
                      card={{
                        qr,
                        slug,
                        leftSrc: config.assets.plantsLeft,
                        rightSrc: config.assets.plantsRight,
                      }}
                    />
                  )}
                </>
              ) : null}
            </>
          }
        />
      </div>
    </footer>
  );
}
