// Occasion icons: monoline SVGs in public/icons/occasions/<occasion id>.svg,
// traced with potrace from the 256x256 PNGs in Insektenparty_gfx/icons/
// occasions. One black shape on a transparent background - OccasionIcon
// uses it as a mask, so the colour comes from CSS.

export function occasionIconUrl(id: string): string {
  return `/icons/occasions/${id}.svg`;
}
