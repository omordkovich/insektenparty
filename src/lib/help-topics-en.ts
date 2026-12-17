// Help topics beyond the start-page FAQ (English, British spelling). Same
// ids and order as help-topics-de.ts.
import type { HelpTopicSource } from "./help-knowledge";
import { formatPrice, paymentMethodsText, PRODUCTS } from "./products";

export const HELP_TOPICS_EN: HelpTopicSource[] = [
  {
    id: "sign-up",
    question: "How do I sign up?",
    answer:
      "Click “Sign up” at the top. You can register with your email address and a password, or with “Continue with Google”. The password needs at least 10 characters with upper- and lower-case letters, a digit and a special character. If you sign up by email, you'll get an email with a confirmation link - your account is active once you've clicked it.",
    inCatalog: false,
  },
  {
    id: "sign-in-problems",
    question: "I can't log in - what can I do?",
    answer:
      "First check that you've confirmed your email address with the link in the confirmation email. The link expires after an hour - after that, an unconfirmed sign-up is deleted automatically and you can simply sign up again. If you've forgotten your password, click “Forgot your password?” when logging in. If you signed up with Google, log in with “Continue with Google”.",
    inCatalog: true,
  },
  {
    id: "forgot-password",
    question: "I've forgotten my password.",
    answer:
      "Click “Forgot your password?” when logging in and enter your email address. If it's registered with us, you'll get an email with a link where you choose a new password. If the link has expired or was already used, just request a new one.",
    inCatalog: false,
  },
  {
    id: "confirmation-mail",
    question: "The confirmation email hasn't arrived.",
    answer:
      "Check your spam or promotions folder too. The confirmation link expires after an hour; after that, the unconfirmed sign-up is deleted automatically and you can sign up again with the same email address.",
    inCatalog: false,
  },
  {
    id: "create-event",
    question: "How do I create an event?",
    answer:
      "Log in and click “Create event” on the start page. Enter a name and choose a design, the date and the event language; if you like, protect the event with a password or limit the number of participants. Your free event needs a fixed date no more than 3 months ahead. You then land on your event page and can share the link.",
    inCatalog: true,
  },
  {
    id: "edit-event",
    question: "How do I edit my event?",
    answer:
      "Open your event page - you'll find it on the start page under “My events”. You edit the heading, welcome text, location, date and contact details right on the page with the pencil. Next to the logo you'll find several icons: the image icon uploads your own logo in an unlocked event or deletes it again (in a free event it shows you how to unlock it), the palette switches the design in one tap, “Aa” lets you pick your own fonts, text sizes and colours in an unlocked event, and the gear holds the language, password, number of participants and your questions for guests.",
    inCatalog: true,
  },
  {
    id: "delete-event",
    question: "How do I delete an event?",
    answer:
      "On the start page, under “My events”, every event has a delete button. Once you confirm, the event and its whole guest list are deleted - this can't be undone. If you delete your free event, you don't get a new free one.",
    inCatalog: false,
  },
  {
    id: "add-guests",
    question: "How do guests get onto the guest list?",
    answer:
      "Your guests add themselves: they open the invitation link and accept or decline, without an account. They add companions by name, and companions are counted. If you've added your own questions in the event settings (up to five yes/no questions, e.g. “I'm vegetarian”), guests tick whatever applies when they reply - you'll see it on the guest list under “Information”. You can also add guests yourself with “+ Add guest” in the guest list on your event page.",
    inCatalog: true,
  },
  {
    id: "remove-guest",
    question: "How do I change or remove an entry in the guest list?",
    answer:
      "In the guest list on the event page, every entry has a pencil to edit it and a bin to delete it. Your guests can also change or delete their entry via the invitation link; you'll get an email when they do.",
    inCatalog: false,
  },
  {
    id: "share-link",
    question: "How do I share the invitation?",
    answer:
      "The easiest way is “Create invitation” at the bottom of your event page: the title, date, location and link are already in, and you can change the greeting, opening line and sign-off. Then send it as a message (“Share text” or “Copy text”, plus “Send by SMS” on phones, tablets and Macs - your messages app opens with the text ready and you pick who gets it) or as a picture - an invitation card in your event's design with a QR code (“Share picture” or “Save picture”, handy for printing too). For a password-protected event, a tick box decides whether the password goes into the invitation. To share just the link, tap the share icon: on a phone your device's share menu opens, e.g. for WhatsApp, Signal or Telegram; otherwise you pick from a list or copy the link. The QR icon next to it shows a QR code for the invitation - for people to scan on the spot, or to save as an image.",
    inCatalog: true,
  },
  {
    id: "date-poll-how",
    question: "How do I start a date poll?",
    answer:
      "When creating the event, or later under “Edit date”, choose the date type “Let guests vote on the date” and enter 2 to 4 dates, time optional. Your guests vote via the link. Pick the winner with one click and the votes turn into yes and no replies. The date poll is a paid extra of an unlocked event.",
    inCatalog: false,
  },
  {
    id: "designs",
    question: "Which designs are there?",
    answer: (locale) =>
      `The colour designs are free in every event. There are also premium designs with graphics: a single premium design costs ${formatPrice(PRODUCTS.theme.priceCents, locale)} and works for all events in your account, and an unlocked event includes all designs. You'll find every design on the “Designs” page; to switch your event's design, tap the palette next to the logo - one tap is all it takes.`,
    inCatalog: false,
  },
  {
    id: "own-logo",
    question: "How do I add my own logo to my event?",
    answer:
      "Your own logo comes with an unlocked event. Open your event page and tap the image icon next to the logo. Pick a JPG or PNG (up to 10 MB), then move and zoom it until the circle shows the part you want, and confirm that you have the rights to the picture and that anyone in it agrees. We store it at 256 x 256 pixels at most and strip metadata such as location data. The logo shows as a circle on your event page and in “My events”, and anyone with the invitation link can see it. The bin icon deletes it for good and your event goes back to the design's logo; the same happens if you switch the design. Guests tap the logo and choose “Report a problem” on the event info page - we review the report and remove the picture if it is justified.",
    inCatalog: false,
  },
  {
    id: "report-content",
    question: "How do I report a problem in an event?",
    answer:
      "Tap the logo on the event page and choose “Report a problem” on the event info page. You say what is affected (the logo, if the event shows its own, the texts, the guest list or something else), the reason (unlawful or offensive, copyright, right to your own image or other), add a short explanation and your name and email address, and confirm that your details are true to the best of your knowledge. We review every report ourselves - nothing is automatic. For a logo we can remove the picture straight away; for other content we remove it ourselves and then mark the report as done, or we reject the report. You get a confirmation and the result by email. If something is removed, the host is told by email what was removed and why, can object to the decision by replying to info@gastzilla.de, and can of course also go to court. We keep the report data until the event is deleted. As the host you do not see the report option in your own event.",
    inCatalog: false,
  },
  {
    id: "buy-extras",
    question: "What do the extras cost and how do I pay?",
    answer: (locale) =>
      `An unlocked event costs ${formatPrice(PRODUCTS.paid_event.priceCents, locale)} - with all designs, date polls, leaving the date open, dates up to 12 months ahead and your own fonts and colours and your own logo for the event page. A single premium design costs ${formatPrice(PRODUCTS.theme.priceCents, locale)}, removing the “made with Gastzilla” logo from your event page ${formatPrice(PRODUCTS.no_badge.priceCents, locale)}. You can buy them right in GASTZILLA - when you create an event, in its settings or on the design pages.`,
    inCatalog: true,
  },
  {
    id: "payment-methods",
    question: "Which payment methods can I use?",
    answer: (locale) =>
      `You can pay by ${paymentMethodsText(locale)}. Which wallets you see in the payment window depends on your device, browser and country. Link is Stripe's own checkout service: if you use it, it remembers your payment details for next time. Payments are handled by our payment provider Stripe - GASTZILLA never sees your card details, and you don't need a Stripe account. After your purchase, Stripe emails you a payment confirmation; you'll find your invoices under “My account” → “My purchases”. We don't currently offer direct debit or pay-by-invoice.`,
    inCatalog: false,
  },
  {
    id: "refund",
    question: "Can I withdraw from a purchase or get a refund?",
    answer:
      "All extras are unlocked right after payment - an additional event is created immediately. Because you agreed at checkout that we unlock straight away, your right of withdrawal usually expires with that; the details are in the withdrawal policy (the “Withdrawal” page, linked at the bottom of every page). We review every withdrawal. If we refund the price, we remove the extra again: a bought event is deleted with its guest list, a premium design is replaced by a free colour design, and the “made with Gastzilla” logo appears again. You can declare a withdrawal within 14 days of the purchase under “My account” → “My purchases” → “Withdraw from contract” - where you'll also find your invoices. For questions about a purchase, email us at info@gastzilla.de.",
    inCatalog: false,
  },
  {
    id: "language",
    question: "How do I change the language?",
    answer:
      "You choose the website's language at the top under “Language”: Deutsch, English or Русский. You set your event page's language when creating the event or in the event settings under “Event language” - your guests then see the page in that language. What you write yourself isn't translated.",
    inCatalog: false,
  },
  {
    id: "delete-account",
    question: "How do I delete my account?",
    answer:
      "Open “My account” at the top and click “Delete account”, then “Delete account permanently”. This deletes your login, all your events, all guest lists and any unlocked designs and event credits. It can't be undone, and the invitation links stop working.",
    inCatalog: true,
  },
  {
    id: "privacy-data",
    question: "What happens to my data?",
    answer:
      "GASTZILLA has no ads, uses no tracking cookies and stores data on servers in the EU. One exception: free-text questions that logged-in users ask here in the help chat are answered by an AI from Cloudflare, possibly outside the EU; they aren't stored. Event pages don't appear in search engines. All the details are in the privacy policy.",
    inCatalog: false,
  },
  {
    id: "contact",
    question: "How can I reach you?",
    answer: "Email us at info@gastzilla.de - we're happy to help.",
    inCatalog: false,
  },
];
