// Angaben zum Anbieter für Impressum, Datenschutzerklärung, AGB und
// Widerrufsbelehrung. Eine ladungsfähige Anschrift (kein Postfach) ist
// Pflicht (§ 5 DDG).
export const LEGAL_INFO = {
  // Inhaber des Einzelunternehmens (Pflichtangabe: voller Vor- und Nachname).
  name: "Oleg Mordkovich",
  // Geschäftsbezeichnung des angemeldeten Gewerbes - nur als Zusatz zum
  // Namen, ohne Rechtsformzusatz (kein Handelsregistereintrag).
  businessName: "BALODEC",
  // Website des Unternehmens - der Firmenname ist überall dorthin verlinkt
  // (BusinessNameLink): die deutsche Seite für Deutsch, sonst die
  // internationale.
  businessUrlDe: "https://balodec.de",
  businessUrl: "https://balodec.com",
  street: "Am Mutzbach 24",
  city: "51069 Köln",
  country: "Deutschland",
  email: "info@gastzilla.de",
  // Umsatzsteuer-Identifikationsnummer nach § 27a UStG - nur eintragen, wenn
  // vorhanden; bei null verschwindet die Zeile aus dem Impressum.
  vatId: null as string | null,
  // Wirtschafts-Identifikationsnummer nach § 139c AO (vom BZSt zugeteilt) -
  // ebenfalls nur eintragen, wenn vorhanden. Die Steuernummer gehört NICHT
  // ins Impressum.
  businessId: "DE434983435-00001" as string | null,
  // true, wenn du Kleinunternehmer nach § 19 UStG bist (keine Umsatzsteuer
  // auf Rechnungen). Steuert den Preishinweis in den AGB.
  smallBusiness: false,
};

// Mindestalter für die Registrierung (bestätigt per Checkbox). Käufe durch
// Minderjährige sind nur mit Zustimmung der Erziehungsberechtigten wirksam
// (§§ 107, 108 BGB) - siehe AGB § 3.
export const MIN_REGISTRATION_AGE = 16;

// Stand der AGB bzw. Datenschutzerklärung, wie er bei der Registrierung im
// Konto gespeichert wird (Nachweis, welcher Fassung zugestimmt wurde), und
// der Widerrufsbelehrung. Bei inhaltlichen Änderungen hochsetzen - die
// Änderung selbst immer in allen Sprachen gleichzeitig (src/components/legal,
// geprüft von legal-parity.test.ts).
export const TERMS_VERSION = "2026-12-09";
export const PRIVACY_VERSION = "2026-12-09";
export const WITHDRAWAL_VERSION = "2026-12-09";
