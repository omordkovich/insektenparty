export type OwnerToolbarKey = "logo" | "designs" | "style" | "settings";

// Which icons the owner toolbar shows. On a finished (read-only) event only
// "delete logo" remains - deleting is always allowed, the rest is frozen.
export function ownerToolbarButtons(input: {
  logoUrl: string | null;
  logoUploadAllowed: boolean;
  readOnly: boolean;
}): OwnerToolbarKey[] {
  // An existing logo stays deletable while uploads are closed.
  const logo = input.logoUrl !== null || (input.logoUploadAllowed && !input.readOnly);
  if (input.readOnly) return logo ? ["logo"] : [];
  return [...(logo ? (["logo"] as const) : []), "designs", "style", "settings"];
}
