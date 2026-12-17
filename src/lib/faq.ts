// Questions shown on the start page. Also feeds the FAQPage structured data
// and /llms.txt, so search engines and AI assistants get the same answers
// visitors see.
import type { Locale } from "@/i18n/config";

export type FaqItem = { question: string; answer: string };

export const FAQ: FaqItem[] = [
  {
    question: "Ist GASTZILLA kostenlos?",
    answer:
      "Dein erstes Event ist kostenlos: Jedes Konto bekommt einmalig ein Event mit festem Termin, der höchstens drei Monate nach dem Erstellen liegt, mit Gästeliste, Einladung als Text oder Bild mit QR-Code, Passwortschutz und den Farbdesigns. Terminabstimmung, ein noch offener Termin, Termine bis zwölf Monate nach dem Erstellen, eigene Schriften und Farben, ein eigenes Logo und eine Event-Seite ohne „made with Gastzilla“-Logo sind kostenpflichtige Extras, ebenso die Premium-Designs. Weitere Events kannst du jederzeit dazukaufen.",
  },
  {
    question: "Wie lange bleibt mein Event gespeichert?",
    answer:
      "Bis 90 Tage nach dem Event. Dann löscht GASTZILLA Event, Gästeliste und Abstimmung automatisch. Maßgeblich ist der letzte Tag des Events, bei einer Terminabstimmung der späteste Vorschlag und ohne Termin sechs Monate nach dem Erstellen. Schon 30 Tage nach dem Event zeigt der Einladungslink nur noch, dass die Einladung abgelaufen ist. Etwa eine Woche vor dem Löschen erinnern wir dich per E-Mail daran.",
  },
  {
    question: "Brauchen meine Gäste ein Konto?",
    answer: "Nein, sie öffnen einfach den Einladungslink und tragen sich ein.",
  },
  {
    question: "Kann ich den Termin mit meinen Gästen abstimmen?",
    answer:
      "Ja. Steht der Termin noch nicht fest, schlägst du zwei bis vier Termine vor, mit oder ohne Uhrzeit. Deine Gäste haken über den Link an, was ihnen passt. Den Favoriten legst du mit einem Klick fest, und alle Stimmen werden automatisch zu Zu- und Absagen in der Gästeliste. Danach bekommst du einen fertigen Text, mit dem du allen den Termin per WhatsApp, E-Mail & Co. mitteilst. Die Terminabstimmung gehört zu den kostenpflichtigen Extras.",
  },
  {
    question: "Können Gäste auch absagen?",
    answer:
      "Ja. Wer nicht kommen kann, hakt beim Eintragen „Ich sage ab“ an, auf Wunsch mit einer Nachricht. In der Gästeliste steht der Gast dann als „Abgesagt“, und du bekommst eine E-Mail. So weißt du nicht nur, wer kommt, sondern auch, wer sicher nicht kommt.",
  },
  {
    question: "Kann ich meinen Gästen eigene Fragen stellen?",
    answer:
      "Ja. Beim Erstellen oder später in den Event-Einstellungen legst du bis zu fünf eigene Ja/Nein-Fragen an, ganz nach Anlass: ob jemand vegetarisch isst, einen Schlafplatz braucht, Kinder mitbringt oder seinen Anteil schon überwiesen hat. Deine Gäste haken beim Eintragen an, was zutrifft, und können es später ändern. In der Gästeliste siehst du unter „Information“ auf einen Blick, wer was angehakt hat - sichtbar für alle mit dem Einladungslink. Geld sammelt GASTZILLA nicht ein, der Haken ist nur ein Vermerk.",
  },
  {
    question: "Wer sieht die Gästeliste?",
    answer:
      "Alle, die den Einladungslink haben. Suchmaschinen finden deine Event-Seite nicht. Mit einem Passwort sieht sie außerdem nur, wer das Passwort kennt.",
  },
  {
    question: "Kann ich mein Event mit einem Passwort schützen?",
    answer:
      "Ja. Hake beim Erstellen oder später in den Event-Einstellungen „Passwortgeschützt“ an und lege ein Passwort fest. Ohne Passwort sehen Besucher nur den Titel, aber keine Gästeliste, kein Datum und keinen Ort. Das Passwort kann direkt in deiner Einladung stehen - als Text wie als Bild - oder du schickst es extra mit. Wer es nicht hat, kann es über die Event-Seite bei dir anfragen.",
  },
  {
    question: "Muss ich den Einladungstext selbst schreiben?",
    answer:
      "Nein. Tippe auf deiner Event-Seite auf „Einladung erstellen“: GASTZILLA setzt die Einladung mit Titel, Datum, Ort und Link schon zusammen. Anrede, Einleitung und Gruß änderst du nach Wunsch und schickst die Einladung dann als Nachricht - Text teilen, kopieren oder auf dem Handy direkt als SMS - oder als Bild. Nach einer Terminabstimmung gibt es ebenso einen fertigen Text, der allen den festgelegten Termin mitteilt.",
  },
  {
    question: "Kann ich die Einladung als Bild mit QR-Code verschicken?",
    answer:
      "Ja. Über „Einladung erstellen“ auf deiner Event-Seite wird deine Einladung auch zum Bild: eine Einladungskarte im Design deines Events, mit Titel, Termin, Ort und einem QR-Code statt des Links. Du teilst sie direkt per WhatsApp & Co. oder speicherst sie, zum Beispiel zum Ausdrucken. Gäste scannen den Code mit der Handykamera und landen sofort auf deiner Einladung. Den QR-Code allein gibt es für jedes Event über das QR-Symbol unten auf der Event-Seite.",
  },
  {
    question: "Kann ich die Einladung per SMS verschicken?",
    answer:
      "Ja. Tippe auf deiner Event-Seite auf „Einladung erstellen“ und dann auf „Als SMS versenden“: Deine SMS-App öffnet sich mit dem fertigen Einladungstext samt Link. Du wählst die Gäste aus deinen Kontakten und schickst die SMS von deiner eigenen Nummer - GASTZILLA verschickt selbst keine SMS und sieht die Nummern deiner Gäste nicht. Den Knopf gibt es auf Handy, Tablet und Mac; am Windows- oder Linux-PC teilst oder kopierst du den Text stattdessen. So erreichst du auch Gäste, die kein WhatsApp haben, etwa Oma und Opa.",
  },
  {
    question: "Gibt es Werbung?",
    answer: "Nein. GASTZILLA ist werbefrei und setzt keine Tracking-Cookies ein.",
  },
];

// The same questions for the English start page (/en). Keep both lists in
// step: same order, same facts.
const FAQ_EN: FaqItem[] = [
  {
    question: "Is GASTZILLA free?",
    answer:
      "Your first event is on us: every account gets one free event with a fixed date up to three months ahead, including the guest list, the invitation as a message or a picture with a QR code, password protection and the colour designs. Date polls, leaving the date open, dates up to twelve months ahead, your own fonts and colours, your own logo, removing the “made with Gastzilla” logo and the premium designs are paid extras. You can buy more events whenever you need them.",
  },
  {
    question: "How long is my event stored?",
    answer:
      "Until 90 days after the event - then GASTZILLA deletes the event, guest list and poll automatically. The clock starts on the last day of the event; with a date poll it's the latest option, and if there's no date at all, six months after you created it. From 30 days after the event, the invitation link just says the invitation has expired. We'll email you a reminder about a week before anything is deleted.",
  },
  {
    question: "Do my guests need an account?",
    answer: "No - they just open the invitation link and add themselves.",
  },
  {
    question: "Can I agree on a date with my guests?",
    answer:
      "Yes. If the date isn't set yet, suggest two to four options, with or without times. Guests tick the ones that suit them via the link. Pick the winner with one click and every vote turns into a yes or no on the guest list - plus you get a ready-made message to share the date over WhatsApp, email and the rest. Date polls are a paid extra.",
  },
  {
    question: "Can guests decline?",
    answer:
      "Yes. Anyone who can't come ticks “I can't make it” when they reply, and can add a message. They show up on the guest list as “Declined” and you get an email - so you know not just who's coming, but who definitely isn't.",
  },
  {
    question: "Can I add my own questions to the RSVP?",
    answer:
      "Yes. When you set up the event - or later in its settings - you can add up to five yes/no questions that fit the occasion: whether someone's vegetarian, needs a bed for the night, is bringing the kids or has already chipped in. Guests tick whatever applies when they RSVP and can change it later. Under “Information” on the guest list you can see at a glance who ticked what, and so can anyone with the invitation link. GASTZILLA doesn't handle money; a tick is just a note.",
  },
  {
    question: "Who can see the guest list?",
    answer:
      "Anyone with the invitation link. Search engines can't find your event page, and if you add a password, only people who know it can see the list.",
  },
  {
    question: "Can I password-protect my event?",
    answer:
      "Yes. Tick “Password-protected” when you create the event, or later in its settings, and choose a password. Without it, visitors only see the title - not the guest list, date or location. The password can go right into your invitation - message or picture - or you can send it separately. Anyone who doesn't have it can ask you for it on the event page.",
  },
  {
    question: "Do I have to write the invitation myself?",
    answer:
      "No. Tap “Create invitation” on your event page and GASTZILLA has it written for you, with the title, date, location and link already in. Change the greeting, opening line and sign-off if you like, then send it as a message - share it, copy it or, on your phone, send it straight as an SMS - or as a picture. After a date poll, there's a ready-made message announcing the chosen date too.",
  },
  {
    question: "Can I send the invitation as a picture with a QR code?",
    answer:
      "Yes. Hit “Create invitation” on your event page and you can send it as a picture too: an invitation card in your event's design, with the title, date, location and a QR code instead of the link. Share it straight to WhatsApp and the like, or save it - to print out, for example. Guests just point their phone camera at the code and they're on your invitation. Every event also has the QR code on its own - tap the QR icon at the bottom of the event page.",
  },
  {
    question: "Can I send the invitation by text message (SMS)?",
    answer:
      "Yes. Tap “Create invitation” on your event page, then “Send by SMS”: your messages app opens with the invitation already written, link included. Pick your guests from your contacts and send it from your own number - GASTZILLA doesn't send any texts itself and never sees your guests' numbers. The button shows up on phones, tablets and Macs; on a Windows or Linux computer, share or copy the text instead. Handy for anyone who isn't on WhatsApp, like grandparents.",
  },
  {
    question: "Are there any ads?",
    answer: "No. GASTZILLA is ad-free and doesn't use tracking cookies.",
  },
];

// The same questions for the Russian start page (/ru).
const FAQ_RU: FaqItem[] = [
  {
    question: "GASTZILLA - это бесплатно?",
    answer:
      "Первое мероприятие - за наш счёт: каждый аккаунт один раз получает бесплатное мероприятие с точной датой не дальше чем через три месяца, со списком гостей, приглашением текстом или картинкой с QR-кодом, защитой паролем и цветными дизайнами. Голосование за дату, открытая дата, дата на срок до двенадцати месяцев, свои шрифты и цвета, собственный логотип, страница без логотипа «made with Gastzilla» и премиум-дизайны - платные опции. Дополнительные мероприятия можно докупить в любой момент.",
  },
  {
    question: "Как долго хранится моё мероприятие?",
    answer:
      "90 дней после мероприятия - потом GASTZILLA автоматически удаляет само мероприятие, список гостей и голосование. Отсчёт идёт от последнего дня мероприятия; при голосовании - от самой поздней даты, а если даты нет вовсе - через шесть месяцев после создания. Через 30 дней после мероприятия ссылка показывает только, что приглашение больше не действует. Примерно за неделю до удаления мы напомним об этом по e-mail.",
  },
  {
    question: "Нужно ли гостям регистрироваться?",
    answer: "Нет - они просто открывают ссылку-приглашение и отвечают.",
  },
  {
    question: "Можно ли выбрать дату вместе с гостями?",
    answer:
      "Да. Если дата ещё не решена, предложите от двух до четырёх вариантов - со временем или без. Гости по ссылке отмечают, что им подходит. Победивший вариант вы выбираете одним кликом, и все голоса сами превращаются в ответы «приду» и «не приду» в списке гостей. А ещё вы получаете готовое сообщение, чтобы разослать дату через WhatsApp, e-mail и другие сервисы. Голосование за дату - платная опция.",
  },
  {
    question: "Можно ли отказаться от приглашения?",
    answer:
      "Да. Кто не сможет прийти, отмечает «Не смогу прийти» и при желании пишет пару слов. В списке гостей он появится как «Не придёт», а вам придёт письмо - так вы знаете не только, кто придёт, но и кто точно не сможет.",
  },
  {
    question: "Можно ли задать гостям свои вопросы?",
    answer:
      "Да. При создании мероприятия или позже в настройках можно добавить до пяти вопросов с ответом «да/нет» - под ваш повод: кто не ест мясо, кому нужен ночлег, кто придёт с детьми или уже скинулся на подарок. Гости отмечают нужное, когда отвечают, и могут потом это поменять. В списке гостей, в колонке «Информация», сразу видно, кто что отметил, - это видят все, у кого есть ссылка. Деньги GASTZILLA не собирает: галочка - просто пометка.",
  },
  {
    question: "Кто видит список гостей?",
    answer:
      "Все, у кого есть ссылка-приглашение. Поисковики вашу страницу не найдут, а если поставить пароль, список увидят только те, кто его знает.",
  },
  {
    question: "Можно ли защитить мероприятие паролем?",
    answer:
      "Да. Отметьте «Защитить паролем» при создании мероприятия или позже в настройках и придумайте пароль. Без него посетители видят только название - ни списка гостей, ни даты, ни места. Пароль можно указать прямо в приглашении - и в тексте, и на картинке - или отправить отдельно. Кто его не знает, может попросить его у вас прямо на странице мероприятия.",
  },
  {
    question: "Нужно ли самому писать текст приглашения?",
    answer:
      "Нет. Нажмите «Создать приглашение» на странице мероприятия - GASTZILLA уже подставит название, дату, место и ссылку. Приветствие, вступление и подпись можно поменять, а потом отправить приглашение сообщением (текст можно сразу отправить, скопировать или с телефона отправить по SMS) или картинкой. После голосования за дату тоже есть готовое сообщение с выбранной датой.",
  },
  {
    question: "Можно ли отправить приглашение картинкой с QR-кодом?",
    answer:
      "Да. Нажмите «Создать приглашение» на странице мероприятия - и приглашение можно отправить картинкой: открытка в дизайне вашего мероприятия с названием, датой, местом и QR-кодом вместо ссылки. Её можно сразу отправить в WhatsApp и другие мессенджеры или сохранить, например чтобы распечатать. Гостю достаточно навести камеру телефона на код - и приглашение откроется. Сам QR-код есть у каждого мероприятия: значок QR внизу страницы мероприятия.",
  },
  {
    question: "Можно ли отправить приглашение по SMS?",
    answer:
      "Да. Нажмите «Создать приглашение» на странице мероприятия, а затем «Отправить по SMS»: откроется приложение для сообщений с готовым текстом и ссылкой. Выберите гостей в контактах и отправьте SMS со своего номера - сам GASTZILLA сообщений не рассылает и номеров ваших гостей не видит. Кнопка есть на телефоне, планшете и Mac; на компьютере с Windows или Linux текст можно отправить другим способом или скопировать. Удобно для тех, у кого нет мессенджеров, - например, для бабушек и дедушек.",
  },
  {
    question: "Есть ли реклама?",
    answer: "Нет. В GASTZILLA нет рекламы и отслеживающих cookie.",
  },
];

const FAQ_BY_LOCALE: Record<Locale, FaqItem[]> = { de: FAQ, en: FAQ_EN, ru: FAQ_RU };

// Stable ids of the questions above, in the same order - the help chat
// (src/lib/help-knowledge.ts) uses them as topic ids.
export const FAQ_IDS = [
  "free",
  "retention",
  "guest-account",
  "date-poll",
  "decline",
  "guest-checkboxes",
  "who-sees-list",
  "password",
  "invitation-text",
  "invitation-card",
  "invitation-sms",
  "ads",
] as const;

export function faqEntries(locale: Locale): FaqItem[] {
  return FAQ_BY_LOCALE[locale];
}
