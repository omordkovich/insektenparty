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
  /** The event is over: no toolbar, whatever `themeEdit` says. */
  readOnly?: boolean;
};

export function Header({ config, logoHref, themeEdit, readOnly = false }: HeaderProps) {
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
            className="h-auto w-64"
            preload
          />
        </Link>
        {themeEdit && !readOnly ? (
          <EventOwnerToolbar {...themeEdit} className="absolute bottom-2 left-full ml-3" />
        ) : null}
      </div>
    </header>
  );
}
