import Image from "next/image";
import Link from "next/link";
import type { EventConfig } from "@/lib/event-config";
import { FloatingAccents } from "./FloatingAccents";
import { EventOwnerToolbar, type EventOwnerToolbarProps } from "./EventOwnerToolbar";

type HeaderProps = {
  config: EventConfig;
  logoHref: string;
  /** Owner only: the toolbar (Designs, Schriften & Farben, Einstellungen)
   *  at the logo's corner. */
  themeEdit?: Omit<EventOwnerToolbarProps, "className">;
  /** The event is over: only "Logo löschen" stays in the toolbar (and only
   *  with a logo), whatever else `themeEdit` says. */
  readOnly?: boolean;
  /** The host's own logo (paid event): round, always 256 px. Guests report
   *  it on the event info page the logo links to. */
  customLogo?: boolean;
};

export function Header({ config, logoHref, themeEdit, readOnly = false, customLogo = false }: HeaderProps) {
  return (
    <header className="relative flex items-center justify-center overflow-hidden pt-6 pb-4">
      <FloatingAccents accentOne={config.assets.accentOne} accentTwo={config.assets.accentTwo} />

      <div className="relative">
        <Link
          href={logoHref}
          className="relative inline-block rounded-full transition-all duration-500 ease-in-out hover:scale-[1.03] hover:drop-shadow-lg hover:brightness-105 active:scale-[0.97] active:brightness-90 active:duration-150"
        >
          <Image
            src={config.assets.logo}
            alt={`${config.title} Logo`}
            width={256}
            height={256}
            className={customLogo ? "h-64 w-64 rounded-full object-cover" : "h-auto w-64"}
            preload
          />
        </Link>
        {themeEdit && (!readOnly || themeEdit.logoUrl !== null) ? (
          <EventOwnerToolbar {...themeEdit} readOnly={readOnly} className="absolute bottom-2 left-full ml-3" />
        ) : null}
      </div>
    </header>
  );
}
