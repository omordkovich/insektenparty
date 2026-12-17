import { MIN_REGISTRATION_AGE, PRIVACY_VERSION } from "@/lib/legal-info";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import {
  EmailLink,
  ExternalLink,
  LastUpdated,
  LegalBody,
  List,
  PostalAddress,
  Section,
  SubHeading,
} from "../LegalText";

export function PrivacyDe() {
  return (
    <LegalBody>
      <Section title="1. Verantwortlicher">
        <p>Verantwortlich für die Datenverarbeitung auf dieser Website ist:</p>
        <p>
          <PostalAddress locale="de" />
          <br />
          E-Mail: <EmailLink />
        </p>
        <p>
          Bei Fragen zum Datenschutz und zur Ausübung deiner Rechte kannst du
          dich jederzeit an diese Adresse wenden.
        </p>
      </Section>

      <Section title="2. Überblick">
        <p>
          GASTZILLA ermöglicht es, digitale Einladungen für Events zu erstellen
          und Gästelisten zu führen. Wir verarbeiten personenbezogene Daten nur,
          soweit dies für den Betrieb der Website und die Bereitstellung
          unserer Leistungen erforderlich ist, eine gesetzliche Pflicht besteht
          oder du eingewilligt hast.
        </p>
        <p>Wir stützen uns dabei auf folgende Rechtsgrundlagen der DSGVO:</p>
        <List>
          <li>Art. 6 Abs. 1 lit. a - Einwilligung</li>
          <li>Art. 6 Abs. 1 lit. b - Vertrag bzw. vorvertragliche Maßnahmen (Nutzung von GASTZILLA)</li>
          <li>Art. 6 Abs. 1 lit. c - rechtliche Verpflichtung (z. B. steuerliche Aufbewahrungspflichten)</li>
          <li>Art. 6 Abs. 1 lit. f - berechtigte Interessen (z. B. sicherer und stabiler Betrieb)</li>
        </List>
        <p>
          Das Speichern von Informationen auf deinem Endgerät bzw. der Zugriff
          darauf richtet sich zusätzlich nach § 25 TDDDG.
        </p>
      </Section>

      <Section title="3. Hosting und Server-Logfiles">
        <p>
          Diese Website wird bei Vercel Inc., 440 N Barranca Ave #4133, Covina,
          CA 91723, USA gehostet. Die Serverfunktionen laufen in einem
          Rechenzentrum in Frankfurt am Main. Statische Inhalte werden über das
          weltweite Netzwerk von Vercel ausgeliefert, damit die Seite schnell
          lädt.
        </p>
        <p>Beim Aufruf der Website werden automatisch folgende Daten verarbeitet:</p>
        <List>
          <li>IP-Adresse</li>
          <li>Datum und Uhrzeit des Zugriffs</li>
          <li>aufgerufene Seite bzw. Datei</li>
          <li>Referrer-URL (zuvor besuchte Seite)</li>
          <li>Browser, Betriebssystem und Gerätetyp (User-Agent)</li>
        </List>
        <p>
          Die Verarbeitung ist technisch erforderlich, um die Website
          auszuliefern und ihre Sicherheit zu gewährleisten (Art. 6 Abs. 1
          lit. f DSGVO). Die Logdaten werden nur kurzfristig gespeichert und
          anschließend automatisch gelöscht.
        </p>
        <p>
          Mit Vercel besteht ein Vertrag zur Auftragsverarbeitung (Art. 28
          DSGVO). Soweit Daten in die USA übermittelt werden, erfolgt dies auf
          Grundlage des EU-US Data Privacy Framework, unter dem Vercel
          zertifiziert ist, sowie ergänzend der Standardvertragsklauseln der
          EU-Kommission. Weitere Informationen:{" "}
          <ExternalLink href="https://vercel.com/legal/privacy-policy" />
        </p>
      </Section>

      <Section title="4. SSL-/TLS-Verschlüsselung">
        <p>
          Diese Website nutzt aus Sicherheitsgründen eine SSL- bzw.
          TLS-Verschlüsselung. Eine verschlüsselte Verbindung erkennst du an
          „https://“ und dem Schloss-Symbol in der Adresszeile deines Browsers.
        </p>
      </Section>

      <Section title="5. Cookies und lokale Speicherung">
        <p>
          Wir verwenden ausschließlich Cookies und lokale Speichertechniken, die
          für den Betrieb erforderlich sind, sowie - nur mit deiner Einwilligung
          - Google reCAPTCHA. Analyse-, Tracking- oder Werbe-Cookies setzen wir
          nicht ein.
        </p>
        <SubHeading>Technisch notwendig</SubHeading>
        <List>
          <li>
            <strong>Anmelde-Cookies (Supabase):</strong> halten deine Sitzung
            aufrecht, solange du eingeloggt bist. Sie werden beim Logout bzw.
            nach Ablauf der Sitzung gelöscht.
          </li>
          <li>
            <strong>Freischalt-Cookie (passwortgeschützte Events):</strong> merkt
            sich für bis zu 180 Tage, dass du das Passwort eines Events richtig
            eingegeben hast, damit du es nicht bei jedem Besuch erneut eingeben
            musst. Es enthält kein Passwort, nur eine Prüfsumme.
          </li>
          <li>
            <strong>Sprach-Cookie (NEXT_LOCALE):</strong> merkt sich für bis zu
            ein Jahr die Sprache, die du für die Seite gewählt hast (Deutsch,
            Englisch oder Russisch), damit sie beim nächsten Besuch gleich bleibt. Es enthält
            nur das Sprachkürzel.
          </li>
          <li>
            <strong>Cookie-Auswahl (Local Storage):</strong> speichert deine
            Entscheidung im Cookie-Banner, damit wir nicht bei jedem Besuch
            erneut fragen müssen. Der Eintrag bleibt, bis du ihn in deinem
            Browser löschst.
          </li>
        </List>
        <p>
          Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG sowie Art. 6 Abs. 1 lit. b
          bzw. lit. f DSGVO.
        </p>
        <SubHeading>Nur mit Einwilligung</SubHeading>
        <List>
          <li>
            <strong>Google reCAPTCHA</strong> - siehe Abschnitt 12.
          </li>
        </List>
        <p>
          Deine Auswahl kannst du jederzeit über den Link „Cookies“ unten auf
          der Seite ändern und eine erteilte Einwilligung mit Wirkung für die
          Zukunft widerrufen.
        </p>
      </Section>

      <Section title="6. Benutzerkonto">
        <p>
          Um Events anzulegen, benötigst du ein Benutzerkonto. Dabei verarbeiten
          wir deinen Namen, deine E-Mail-Adresse und dein Passwort (nur als
          verschlüsselter Hash gespeichert) sowie technische Anmeldedaten wie
          Zeitpunkt und IP-Adresse von Login-Vorgängen zur Absicherung deines
          Kontos. Zur Bestätigung der Registrierung und für das Zurücksetzen
          des Passworts senden wir dir E-Mails. An diese Adresse schicken wir
          dir außerdem Hinweise zu deinen Events: eine Erinnerung, wenn ein
          Event noch keinen Termin hat oder deine Terminabstimmung bald endet,
          und etwa sieben Tage vor der automatischen Löschung eines Events eine
          Erinnerung daran (siehe Abschnitt 17). Außerdem speichern wir in
          deinem Konto die Sprache, die du für die Seite gewählt hast (nur das
          Sprachkürzel), damit sie auf all deinen Geräten gilt und wir dir
          E-Mails in dieser Sprache schicken.
        </p>
        <p>
          Alternativ kannst du dich mit deinem Google-Konto registrieren und
          anmelden („Mit Google fortfahren“). Dann leitet dich unser
          Auth-Dienstleister Supabase zu Google weiter (Google Ireland Limited,
          Gordon House, Barrow Street, Dublin 4, Irland). Google übermittelt
          nach deiner Bestätigung Angaben zu deinem Google-Konto (u. a. Name,
          E-Mail-Adresse und Profilbild) an unseren Auth-Dienstleister
          Supabase. Wir verwenden davon deinen Namen (als Anzeigenamen), deine
          E-Mail-Adresse und die Kennung deines Google-Kontos für die
          Anmeldung. Den Namen übernehmen wir bei jeder Anmeldung neu aus
          deinem Google-Konto. Ein Passwort wird dann nicht bei uns
          gespeichert. Welche Daten Google dabei selbst verarbeitet, regelt
          Googles Datenschutzerklärung:{" "}
          <ExternalLink href="https://policies.google.com/privacy" />. Die
          Rechtsgrundlage für unsere Verarbeitung ist Art. 6 Abs. 1 lit. b
          DSGVO.
        </p>
        <p>
          Bei der Registrierung bestätigst du, dass du die AGB akzeptierst,
          diese Datenschutzerklärung zur Kenntnis genommen hast und mindestens{" "}
          {MIN_REGISTRATION_AGE} Jahre alt bist. Dazu speichern wir in deinem
          Konto den Zeitpunkt, die jeweils gültige Fassung von AGB und
          Datenschutzerklärung sowie die Altersbestätigung, um den
          Vertragsschluss nachweisen zu können. Ein Geburtsdatum oder
          Ausweisdokument erheben wir nicht. Die Bestätigung ist keine Einwilligung in die
          Datenverarbeitung - die Verarbeitung deiner Kontodaten beruht auf
          dem Nutzungsvertrag.
        </p>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung des
          Kontos) sowie für die Absicherung des Kontos und den Nachweis des
          Vertragsschlusses Art. 6 Abs. 1 lit. f DSGVO.
        </p>
        <p>
          Für die Benutzerverwaltung und die Datenbank nutzen wir Supabase
          (Supabase Inc., USA). Die Daten werden in einem Rechenzentrum in
          Irland (EU) gespeichert. Mit Supabase besteht ein Vertrag zur
          Auftragsverarbeitung; für einen möglichen Zugriff aus den USA gelten
          die Standardvertragsklauseln der EU-Kommission. Weitere
          Informationen: <ExternalLink href="https://supabase.com/privacy" />
        </p>
      </Section>

      <Section title="7. Events erstellen">
        <p>
          Wenn du ein Event anlegst, speichern wir die von dir eingegebenen
          Inhalte, z. B. Titel, Begrüßungstext, Datum, Uhrzeit, Ort sowie die
          Kontaktangaben (Name, Telefonnummer, E-Mail-Adresse).
        </p>
        <p>
          <strong>Wichtig:</strong> Die Event-Seite ist für alle Personen
          abrufbar, die den Einladungslink kennen. Die dort angezeigten
          Kontaktangaben sind damit für alle Eingeladenen sichtbar - und für
          jeden, an den der Link weitergegeben wird. Bitte gib nur Daten an, die
          du auf diese Weise teilen möchtest.
        </p>
        <p>
          Optional kannst du dein Event mit einem Passwort schützen. Dann sehen
          Besucher ohne Passwort nur den Titel des Events; Inhalte, Kontaktangaben
          und Gästeliste werden erst nach Eingabe des Passworts angezeigt. Das
          Passwort speichern wir, damit wir es dir in deinem Einladungstext
          anzeigen können; Gästen zeigen wir es nicht an.
        </p>
        <p>
          Events werden nach einer festen Frist automatisch gelöscht (siehe
          Abschnitt 17).
        </p>
        <p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.</p>
      </Section>

      <Section title="8. Anmeldung als Gast">
        <p>
          Wenn du dich über eine Event-Seite als Gast einträgst, verarbeiten wir
          die Angaben aus dem Formular:
        </p>
        <List>
          <li>Name</li>
          <li>ob du zusagst oder absagst</li>
          <li>bei einer Zusage: Anzahl und Namen weiterer Gäste bzw. Begleitpersonen</li>
          <li>bei einer Zusage: voraussichtliche Ankunftszeit</li>
          <li>optional bei einer Zusage: bis wann du bleibst</li>
          <li>optional bei einer Zusage: was du mitbringst</li>
          <li>optional: eine Nachricht an den Veranstalter</li>
          <li>optional: Haken bei Checkboxen, die der Veranstalter festgelegt hat (z. B. „Bereits bezahlt“)</li>
        </List>
        <p>
          <strong>Wichtig:</strong> Die Gästeliste ist auf der Event-Seite für
          alle sichtbar, die den Einladungslink kennen - bei einem
          passwortgeschützten Event für alle, die zusätzlich das Passwort
          kennen. Bitte gib keine
          sensiblen Informationen an (z. B. Gesundheitsdaten wie Allergien in
          der Nachricht) und beschränke dich bei Kindern möglichst auf den
          Vornamen. Wenn du Begleitpersonen einträgst, stelle bitte sicher,
          dass diese damit einverstanden sind.
        </p>
        <p>
          Der Veranstalter wird per E-Mail benachrichtigt, wenn sich jemand
          einträgt, absagt, einen Eintrag ändert oder entfernt; die Benachrichtigung
          enthält den Namen des Gastes.
        </p>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Teilnahme an der
          Gästeliste). Du kannst deinen Eintrag selbst ändern oder löschen,
          bis das Event vorbei ist (ab dem Tag nach dem Stichtag, siehe
          Abschnitt 17). Danach wende dich dafür an uns (Abschnitt 18); der
          Veranstalter kann dann nur noch das ganze Event löschen. Spätestens 90 Tage nach dem Stichtag wird dein
          Eintrag mit dem Event automatisch gelöscht.
        </p>
        <SubHeading>Terminabstimmung</SubHeading>
        <p>
          Lässt der Veranstalter über den Termin abstimmen, verarbeiten wir
          deinen Namen und die Termine, die dir passen (oder dass keiner
          passt). Deine Auswahl ist wie die Gästeliste für alle sichtbar, die
          die Event-Seite öffnen können. Legt der Veranstalter einen Termin
          fest, übernehmen wir deinen Namen als Zu- oder Absage in die
          Gästeliste und löschen die Abstimmung.
        </p>
        <SubHeading>Passwort-Anfrage</SubHeading>
        <p>
          Ist ein Event passwortgeschützt, kannst du das Passwort beim
          Veranstalter anfragen. Dafür verarbeiten wir deinen Namen, je nach
          Wahl deine E-Mail-Adresse oder deine Telefonnummer samt gewünschtem
          Weg (z. B. SMS oder WhatsApp) sowie eine optionale Nachricht.
        </p>
        <p>
          Diese Angaben schicken wir einmalig per E-Mail an den Veranstalter
          und speichern sie nicht in unserer Datenbank. Bei einer Anfrage per
          E-Mail kann der Veranstalter direkt auf deine Adresse antworten.
        </p>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Teilnahme an der
          Veranstaltung) bzw. lit. f DSGVO (berechtigtes Interesse an der
          Kontaktaufnahme).
        </p>
      </Section>

      <Section title="9. E-Mail-Versand und Kontakt">
        <p>
          Systemnachrichten (Registrierungsbestätigung, Passwort zurücksetzen,
          Benachrichtigungen über Änderungen an der Gästeliste, Erinnerungen
          und Löschhinweise zu deinen Events) versenden wir
          über den E-Mail-Server der STRATO GmbH, Otto-Ostrowski-Straße 7,
          10249 Berlin. Mit STRATO besteht ein Vertrag zur
          Auftragsverarbeitung. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.
        </p>
        <p>
          Wenn du uns per E-Mail kontaktierst, verarbeiten wir deine Angaben,
          um deine Anfrage zu beantworten (Art. 6 Abs. 1 lit. b bzw. lit. f
          DSGVO). Die Daten werden gelöscht, sobald die Anfrage erledigt ist und
          keine gesetzlichen Aufbewahrungspflichten entgegenstehen.
        </p>
      </Section>

      <Section title="10. Feedback und Bewertungen">
        <p>
          Am Tag nach deiner Registrierung bitten wir dich einmal per E-Mail um
          eine kurze Bewertung von GASTZILLA. Rechtsgrundlage ist unser berechtigtes Interesse,
          unseren Dienst zu verbessern und mit echten Stimmen vorzustellen
          (Art. 6 Abs. 1 lit. f DSGVO; § 7 Abs. 3 UWG). Du kannst dem jederzeit
          widersprechen - über den Link „Keine Feedback-Mails mehr“ in jeder
          dieser E-Mails oder per E-Mail an <EmailLink />. Dafür entstehen dir
          keine anderen als die Übermittlungskosten nach den Basistarifen.
        </p>
        <p>Wenn du das Feedback-Formular abschickst, speichern wir:</p>
        <List>
          <li>deine Sterne-Bewertung (1 bis 5) und deinen Text,</li>
          <li>deinen Vornamen - nur, wenn du ihn ausdrücklich angibst,</li>
          <li>die Sprache des Formulars und die Zeitpunkte von Eingang und Freigabe.</li>
        </List>
        <p>
          Die Bewertung wird weder mit deinem Konto noch mit deinem Event
          verknüpft. In deinem Konto vermerken wir nur, dass wir dich um eine
          Bewertung gebeten haben und ob schon ein Feedback abgeschickt wurde;
          diese Vermerke werden mit deinem Konto gelöscht.
        </p>
        <p>
          Jede Bewertung lesen wir, bevor sie erscheint. Freigegebene
          Bewertungen zeigen wir auf gastzilla.de - auf der Startseite und auf
          der Seite „Bewertungen“, in allen Sprachversionen der Website und
          immer in der Sprache, in der du sie geschrieben hast -, mit deinem
          Vornamen oder ohne Namen. Rechtsgrundlage für die Veröffentlichung ist
          deine Einwilligung im Formular (Art. 6 Abs. 1 lit. a DSGVO). Du kannst
          sie jederzeit per E-Mail an <EmailLink /> widerrufen; nenn uns dazu den
          Text deiner Bewertung, da wir sie keinem Konto zuordnen können. Dann
          löschen wir sie. Bewertungen, die wir nicht veröffentlichen, löschen
          wir nach der Prüfung, spätestens 30 Tage nach Eingang.
        </p>
      </Section>

      <Section title="11. Hilfe-Chat">
        <p>
          Der Hilfe-Chat (schwebender Button für angemeldete Nutzer und Seite
          „Hilfe“) zeigt zuerst häufige Fragen mit fest hinterlegten Antworten.
          Dafür werden keine Daten übertragen. Unter „Sonstiges“ kannst du dein
          Anliegen frei beschreiben:
        </p>
        <List>
          <li>
            Ohne Anmeldung öffnet „Per E-Mail senden“ dein eigenes
            E-Mail-Programm mit einer vorbereiteten E-Mail an uns. Erst wenn du
            sie abschickst, erhalten wir sie (siehe Abschnitt 9).
          </li>
          <li>
            Bist du angemeldet, schicken wir deine Frage zusammen mit unseren
            Hilfetexten an Cloudflare Workers AI (Cloudflare, Inc., 101 Townsend
            St, San Francisco, CA 94107, USA), damit ein KI-Sprachmodell eine
            Antwort formuliert. Die Verarbeitung kann auch außerhalb der EU
            stattfinden.
          </li>
          <li>
            Wir speichern weder deine Frage noch die Antwort. Gespeichert wird
            nur, wie viele Fragen dein Konto an diesem Tag gestellt hat (für ein
            Tageslimit); dieser Zähler wird am nächsten Tag gelöscht.
          </li>
        </List>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Nutzung von GASTZILLA,
          von dir angefragte Hilfe). Bitte gib im Chat keine persönlichen Daten
          wie Passwörter ein. Antworten der KI können Fehler enthalten;
          verbindlich sind die Angaben auf unserer Website.
        </p>
        <p>
          Cloudflare verwendet die Inhalte nach eigenen Angaben nicht zum
          Training von KI-Modellen und verarbeitet sie nur, solange es für die
          Antwort nötig ist. Mit Cloudflare besteht ein Vertrag zur
          Auftragsverarbeitung (Art. 28 DSGVO). Soweit Daten in die USA oder
          andere Drittländer übermittelt werden, erfolgt dies auf Grundlage des
          EU-US Data Privacy Framework, unter dem Cloudflare zertifiziert ist,
          sowie ergänzend der Standardvertragsklauseln der EU-Kommission.
          Weitere Informationen:{" "}
          <ExternalLink href="https://www.cloudflare.com/privacypolicy/" />
        </p>
      </Section>

      <Section title="12. Google reCAPTCHA">
        <p>
          Zum Schutz unserer Formulare (Registrierung, Login, Gästeliste) vor
          Spam und Missbrauch nutzen wir - nur nach deiner Einwilligung - Google
          reCAPTCHA. Anbieter ist die Google Ireland Limited, Gordon House,
          Barrow Street, Dublin 4, Irland.
        </p>
        <p>
          reCAPTCHA prüft, ob eine Eingabe von einem Menschen oder einem
          automatisierten Programm stammt. Dazu werden u. a. IP-Adresse,
          Browser- und Geräteinformationen, Verweildauer sowie Maus- bzw.
          Touch-Interaktionen an Google übermittelt; Google setzt dabei eigene
          Cookies. Eine Übermittlung in die USA an die Google LLC ist möglich;
          Google ist unter dem EU-US Data Privacy Framework zertifiziert.
        </p>
        <p>
          Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO,
          § 25 Abs. 1 TDDDG). Ohne Einwilligung wird reCAPTCHA nicht geladen;
          die geschützten Formulare können dann allerdings nicht genutzt
          werden. Du kannst deine Einwilligung jederzeit über den Link
          „Cookies“ widerrufen.
        </p>
        <p>
          Weitere Informationen:{" "}
          <ExternalLink href="https://policies.google.com/privacy" />
        </p>
      </Section>

      <Section title="13. Bilder über Cloudinary">
        <p>
          Einige Grafiken (z. B. Logos) laden wir vom Bilddienst Cloudinary
          (Cloudinary Ltd., 3400 Central Expressway, Suite 110, Santa Clara, CA
          95051, USA). Dabei wird deine IP-Adresse an Cloudinary übertragen,
          damit die Bilder an deinen Browser ausgeliefert werden können.
          Cookies werden dabei nicht gesetzt.
        </p>
        <p>
          Rechtsgrundlage ist unser berechtigtes Interesse an einer schnellen
          und zuverlässigen Auslieferung der Grafiken (Art. 6 Abs. 1 lit. f
          DSGVO). Für eine Übermittlung in die USA gelten die
          Standardvertragsklauseln der EU-Kommission. Weitere Informationen:{" "}
          <ExternalLink href="https://cloudinary.com/privacy" />
        </p>
        <p>
          <strong>Eigene Logos:</strong> Bei kostenpflichtigen Events kannst du
          ein eigenes Logo (JPG oder PNG) hochladen. Wir verkleinern es auf
          höchstens 256 x 256 Pixel, wandeln es in WebP um und entfernen dabei
          Metadaten wie EXIF- und Standortangaben. Das Bild speichern wir bei
          Cloudinary in einem eigenen Cloudinary-Konto, das nur für hochgeladene
          Logos genutzt wird; Cloudinary handelt dabei als unser
          Auftragsverarbeiter (Art. 28 DSGVO). Zweck ist die Anzeige des Logos
          auf deiner Event-Seite und in „Meine Events“. Das Logo ist für alle
          sichtbar, die den Einladungslink kennen. Rechtsgrundlage ist die
          Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Beim Hochladen
          bestätigst du, dass du die Rechte am Bild hast und abgebildete
          Personen einverstanden sind; den Zeitpunkt dieser Bestätigung
          speichern wir als Nachweis (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <p>
          <strong>Meldungen:</strong> Gäste können über „Verstoß melden“ Inhalte eines Events melden (Logo, Texte, Gästeliste, Sonstiges). Dafür erfassen wir den betroffenen Bereich, den Grund (rechtswidrig oder beleidigend, Urheberrecht, Recht am eigenen Bild, Sonstiges), die Erläuterung, den Namen und die
          E-Mail-Adresse der meldenden Person sowie die Bestätigung, dass die
          Angaben nach bestem Wissen gemacht werden. Wir nutzen diese Daten, um
          die Meldung zu prüfen, der meldenden Person eine Bestätigung und das
          Ergebnis zu schicken und dem Veranstalter den betroffenen Bereich und den Grund mitzuteilen. Er
          kann der Entscheidung per E-Mail an <EmailLink /> widersprechen.
          Rechtsgrundlage ist unser berechtigtes Interesse, rechtswidrige
          Inhalte zu erkennen und zu entfernen (Art. 6 Abs. 1 lit. f DSGVO).
          Die Meldung wird mit dem Event gelöscht.
        </p>
      </Section>

      <Section title="14. Schriftarten">
        <p>
          Die verwendeten Schriftarten (Nunito, M PLUS Rounded 1c, Comfortaa, Montserrat, Oswald, Playfair Display, Cormorant Garamond, Oranienbaum, Caveat, Pacifico, Lobster, Great Vibes, Amatic SC, Rubik Wet Paint) sind lokal auf unserem
          Server eingebunden. Beim Aufruf der Seite wird keine Verbindung zu
          Servern von Google oder anderen Schriftanbietern hergestellt.
        </p>
      </Section>

      <Section title="15. Unser Auftritt auf Instagram">
        <p>
          Wir betreiben ein Profil auf Instagram ({INSTAGRAM_HANDLE}). Anbieter
          ist die Meta Platforms Ireland Limited, Merrion Road, Dublin 4, D04
          X2K5, Irland („Meta“).
        </p>
        <p>
          Auf GASTZILLA verlinken wir dieses Profil nur mit einem einfachen
          Link. Beim Aufruf unserer Seiten werden dadurch keine Daten an
          Instagram übertragen und keine Inhalte von Instagram geladen. Erst
          wenn du den Link anklickst, wirst du zu Instagram weitergeleitet; dort
          gelten die Datenschutzbestimmungen von Meta.
        </p>
        <p>
          Wenn du unser Profil besuchst oder mit uns interagierst (z. B.
          folgen, liken, kommentieren, Direktnachrichten), verarbeitet Meta
          personenbezogene Daten - u. a. IP-Adresse, Geräte- und
          Browserinformationen sowie dein Nutzungsverhalten - und setzt dazu
          Cookies oder ähnliche Technologien ein, teilweise auch dann, wenn du
          kein Instagram-Konto hast oder nicht eingeloggt bist. Eine
          Übermittlung in die USA an die Meta Platforms, Inc. ist möglich; Meta
          ist unter dem EU-US Data Privacy Framework zertifiziert.
        </p>
        <SubHeading>Gemeinsame Verantwortlichkeit</SubHeading>
        <p>
          Meta erstellt aus diesen Daten Statistiken über die Nutzung unseres
          Profils („Insights“), die wir in anonymisierter Form einsehen
          können. Für diese Verarbeitung sind wir und Meta gemeinsam
          verantwortlich (Art. 26 DSGVO). Meta hat sich in einer Vereinbarung
          verpflichtet, die Hauptverantwortung dafür zu übernehmen, dich über
          die Verarbeitung zu informieren und deine Rechte zu erfüllen:{" "}
          <ExternalLink href="https://www.facebook.com/legal/terms/page_controller_addendum" />
          . Auf einzelne Nutzerprofile oder die Rohdaten haben wir keinen
          Zugriff.
        </p>
        <p>
          Inhalte, die du uns selbst schickst - etwa Kommentare oder
          Direktnachrichten -, verarbeiten wir, um dir zu antworten.
        </p>
        <p>
          Rechtsgrundlage ist unser berechtigtes Interesse, GASTZILLA bekannt
          zu machen und mit Interessierten zu kommunizieren (Art. 6 Abs. 1 lit.
          f DSGVO); geht es in deiner Nachricht um die Nutzung von GASTZILLA,
          auch Art. 6 Abs. 1 lit. b DSGVO. Deine Rechte (Abschnitt 18) kannst
          du sowohl bei uns als auch bei Meta geltend machen; Anfragen, die nur
          Meta erfüllen kann, leiten wir an Meta weiter.
        </p>
        <p>
          Unser Profil:{" "}
          <ExternalLink href={INSTAGRAM_URL} />
          <br />
          Datenschutzrichtlinie von Instagram:{" "}
          <ExternalLink href="https://privacycenter.instagram.com/policy" />
        </p>
      </Section>

      <Section title="16. Zahlungen über Stripe">
        <p>
          Für kostenpflichtige Erweiterungen wickeln wir Zahlungen über Stripe
          ab. Anbieter ist die Stripe Payments Europe, Ltd., 1 Grand Canal
          Street Lower, Grand Canal Dock, Dublin, D02 H210, Irland.
        </p>
        <p>
          Beim Bezahlvorgang wirst du auf eine Zahlungsseite von Stripe
          weitergeleitet bzw. gibst deine Zahlungsdaten direkt bei Stripe ein.
          Stripe verarbeitet dabei insbesondere Name, E-Mail-Adresse,
          Zahlungsdaten (z. B. Kartendaten), Rechnungsanschrift, IP-Adresse
          und Transaktionsdaten. Vollständige Zahlungsdaten wie Kartennummern
          erhalten wir nicht; wir bekommen von Stripe lediglich die
          Informationen, die für die Zuordnung der Zahlung und die Buchhaltung
          erforderlich sind (z. B. Betrag, Zeitpunkt, gekaufte Erweiterung).
        </p>
        <p>
          Je nach Gerät und Browser kannst du statt mit Karte auch mit PayPal,
          Apple Pay, Google Pay, Amazon Pay oder Link bezahlen. Dann verarbeitet
          zusätzlich der jeweilige Anbieter deine Daten in eigener Verantwortung
          nach seinen Datenschutzbestimmungen: PayPal (Europe) S.à r.l. et Cie,
          S.C.A. (Luxemburg) für PayPal, Apple Distribution International Ltd.
          (Irland) für Apple Pay, Google Ireland Limited (Irland) für Google Pay
          und Amazon Payments Europe S.C.A. (Luxemburg) für Amazon Pay. Bei
          PayPal meldest du dich dazu in deinem PayPal-Konto an. Link ist ein
          Dienst von Stripe, mit dem du deine Zahlungsdaten für spätere Käufe
          speichern kannst. Wir erhalten dabei keine anderen Daten als bei einer
          Kartenzahlung.
        </p>
        <p>
          Zu jedem Kauf speichern wir Produkt, Betrag, die Zeitpunkte von Bestellung
          und Zahlung, deine Bestätigungen vor dem Kauf (sofortige Freischaltung,
          Volljährigkeit) und gegebenenfalls deinen Widerruf.
        </p>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung)
          sowie Art. 6 Abs. 1 lit. c DSGVO für die gesetzlichen
          Aufbewahrungspflichten. Stripe verarbeitet Daten zur Betrugsprävention
          und zur Erfüllung eigener gesetzlicher Pflichten teilweise in eigener
          Verantwortung. Eine Übermittlung in die USA an die Stripe, Inc. ist
          möglich; Stripe ist unter dem EU-US Data Privacy Framework
          zertifiziert. Weitere Informationen:{" "}
          <ExternalLink href="https://stripe.com/de/privacy" />
        </p>
      </Section>

      <Section title="17. Speicherdauer">
        <List>
          <li>
            <strong>Benutzerkonto:</strong> bis zur Löschung deines Kontos.
          </li>
          <li>
            <strong>Freischaltungen und Nutzung des kostenlosen Events:</strong>{" "}
            bis zur Löschung deines Kontos, auch wenn das zugehörige Event
            vorher gelöscht wurde. Hast du dein kostenloses Event genutzt,
            behalten wir beim Löschen deines Kontos einen Hash-Wert (SHA-256)
            deiner E-Mail-Adresse und den Zeitpunkt der Löschung - nicht die
            Adresse selbst. So bekommt ein neues Konto mit derselben Adresse
            kein weiteres kostenloses Event (Art. 6 Abs. 1 lit. f DSGVO; unser
            berechtigtes Interesse ist, das kostenlose Angebot vor mehrfacher
            Nutzung zu schützen). Diesen Vermerk löschen wir ein Jahr nach der
            Löschung deines Kontos.
          </li>
          <li>
            <strong>Events, Gästeeinträge und Terminabstimmungen:</strong> bis
            der Veranstalter das Event bzw. einzelne Einträge löscht oder sein
            Konto löscht, spätestens aber automatisch 90 Tage nach dem
            Stichtag des Events. Stichtag ist der letzte Tag des Events, bei
            einer laufenden Terminabstimmung der späteste vorgeschlagene Termin
            und bei einem Event ohne Datum der Tag sechs Monate nach dem
            Erstellen. Schon ab 30 Tagen nach dem Stichtag zeigt der
            Einladungslink das Event nicht mehr an. Etwa sieben Tage
            vor der Löschung erinnern wir den Veranstalter per E-Mail daran.
          </li>
          <li>
            <strong>Eigener Gasteintrag:</strong> bis du ihn selbst löschst
            (möglich, bis das Event vorbei ist; danach auf Anfrage bei uns,
            siehe Abschnitt 18) oder das Event gelöscht wird,
            spätestens automatisch 90 Tage nach dem Stichtag.
          </li>
          <li>
            <strong>Zahlungs- und Rechnungsdaten:</strong> gemäß den
            gesetzlichen Aufbewahrungsfristen (bis zu 10 Jahre, § 147 AO, § 257
            HGB).
          </li>
          <li>
            <strong>Eigene Logos:</strong> bis du sie löschst, das Design des
            Events wechselst oder das Event gelöscht wird (auch automatisch nach
            Ablauf, bei Erstattung des Events oder mit deinem Konto). Ein
            täglicher Lauf entfernt übrig gebliebene Logos.
          </li>
          <li>
            <strong>Meldungen:</strong> bis das Event gelöscht wird.
          </li>
          <li>
            <strong>Zähler des Hilfe-Chats:</strong> bis zum Folgetag.
          </li>
          <li>
            <strong>Server-Logfiles:</strong> nur kurzfristig, anschließend
            automatische Löschung.
          </li>
          <li>
            <strong>Bewertungen:</strong> veröffentlichte bis zum Widerruf
            deiner Einwilligung; nicht veröffentlichte nach der Prüfung,
            spätestens 30 Tage nach Eingang.
          </li>
        </List>
        <p>
          Dein Konto kannst du jederzeit selbst unter „Mein Konto“ → „Konto
          löschen“ endgültig löschen; dabei werden auch deine Events und
          Gästelisten gelöscht. Alternativ kannst du die Löschung formlos per
          E-Mail an <EmailLink /> beantragen.
        </p>
      </Section>

      <Section title="18. Deine Rechte">
        <p>Du hast gegenüber uns folgende Rechte hinsichtlich deiner Daten:</p>
        <List>
          <li>Auskunft (Art. 15 DSGVO)</li>
          <li>Berichtigung (Art. 16 DSGVO)</li>
          <li>Löschung (Art. 17 DSGVO)</li>
          <li>Einschränkung der Verarbeitung (Art. 18 DSGVO)</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO)</li>
          <li>
            Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7
            Abs. 3 DSGVO)
          </li>
        </List>
        <SubHeading>Widerspruchsrecht (Art. 21 DSGVO)</SubHeading>
        <p>
          Soweit wir Daten auf Grundlage berechtigter Interessen (Art. 6 Abs. 1
          lit. f DSGVO) verarbeiten, kannst du aus Gründen, die sich aus deiner
          besonderen Situation ergeben, jederzeit Widerspruch gegen diese
          Verarbeitung einlegen. Wir verarbeiten die Daten dann nicht mehr, es
          sei denn, wir können zwingende schutzwürdige Gründe nachweisen, die
          deine Interessen überwiegen, oder die Verarbeitung dient der
          Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen.
        </p>
        <SubHeading>Beschwerderecht</SubHeading>
        <p>
          Du hast das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu
          beschweren, insbesondere in dem Mitgliedstaat deines Aufenthaltsorts,
          deines Arbeitsplatzes oder des Orts des mutmaßlichen Verstoßes
          (Art. 77 DSGVO).
        </p>
      </Section>

      <Section title="19. Pflicht zur Bereitstellung, automatisierte Entscheidungen">
        <p>
          Die Bereitstellung deiner Daten ist weder gesetzlich noch vertraglich
          vorgeschrieben. Ohne die als Pflichtfelder gekennzeichneten Angaben
          können wir dir die jeweilige Funktion (z. B. Konto, Gasteintrag)
          jedoch nicht bereitstellen. Eine automatisierte Entscheidungsfindung
          einschließlich Profiling (Art. 22 DSGVO) findet nicht statt.
        </p>
      </Section>

      <Section title="20. Änderungen">
        <p>
          Wir passen diese Datenschutzerklärung an, wenn sich unsere Leistungen
          oder die Rechtslage ändern. Es gilt die jeweils hier veröffentlichte
          Fassung.
        </p>
      </Section>
      <LastUpdated date={PRIVACY_VERSION} locale="de" />
    </LegalBody>
  );
}
