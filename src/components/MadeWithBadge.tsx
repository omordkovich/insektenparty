import { Link } from "@/i18n/navigation";
import { MADE_WITH_PATH, MADE_WITH_VIEWBOX } from "@/lib/made-with-logo";
import type { ReactNode } from "react";
import { LegalLinks } from "./LegalLinks";
import { ShareButtons } from "./ShareButtons";

type MadeWithBadgeProps = {
  /** Event pages pass their share URL/title to get share + copy buttons
   *  next to the badge. */
  share?: { url: string; title: string };
  /** Extra icon button placed right of the share/copy buttons. */
  extraAction?: ReactNode;
  /** "Ohne GASTZILLA-Hinweis": only the badge goes - the share buttons and
   *  the legal links always stay. */
  hidden?: boolean;
  /** Owner only: a small button at the badge's top right corner that
   *  offers removing it (a client component - see BadgeRemoveButton). */
  removeButton?: ReactNode;
};

// Event pages only (event footer): "Made with GASTZILLA" never appears on
// the site's own pages - those show the logo in the header and end with
// plain LegalLinks.
export function MadeWithBadge({ share, extraAction, hidden = false, removeButton }: MadeWithBadgeProps) {
  return (
    <div className="mt-6 text-center">
      {/* Wraps on narrow phones: the owner gets up to four icon buttons. */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {hidden ? null : (
          <div className="relative">
            <Link href="/" className="block">
              {/* Inline SVG in currentColor: no download, sharp at every size,
                  coloured per theme - see .made-with-badge. */}
              <svg
                viewBox={MADE_WITH_VIEWBOX}
                role="img"
                aria-label="Made with GASTZILLA ©"
                focusable="false"
                className="made-with-badge mx-auto block h-auto w-32"
              >
                <path fill="currentColor" fillRule="evenodd" d={MADE_WITH_PATH} />
              </svg>
            </Link>
            {removeButton}
          </div>
        )}
        {share ? (
          <ShareButtons url={share.url} title={share.title} className="bg-surface">
            {extraAction}
          </ShareButtons>
        ) : null}
      </div>
      {/* Only event pages pass `share` - their visitors are guests, so no
          "Hilfe" link there (the help is for hosts) and no BALODEC logo. */}
      <LegalLinks className="mt-2" showHelp={share === undefined} showMaker={share === undefined} />
    </div>
  );
}
