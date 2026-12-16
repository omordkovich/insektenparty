import type { Comparison } from "@/lib/comparison";

// English /en/vergleich - British spelling. FAQ from English Google
// suggestions ("how to do date poll on whatsapp", "what is a free doodle
// alternative", "how to rsvp via whatsapp", "can you edit whatsapp poll"),
// answered for GASTZILLA only - never with claims about other services.
export const COMPARISON_EN: Comparison = {
  name: "Comparison",
  breadcrumbHome: "Home",
  title: "WhatsApp poll, Doodle or GASTZILLA - which suits your invitation?",
  metaTitle: "WhatsApp poll or Doodle? The comparison - GASTZILLA",
  description:
    "WhatsApp poll, Doodle or an invitation page? When each one fits - and how to collect the date, RSVPs, plus-ones and who brings what in one place.",
  teaser:
    "When a WhatsApp poll is enough, when Doodle fits and when an invitation page with a guest list is the better choice.",
  intro: [
    "In short: a WhatsApp poll is fine for a quick question in a group that already exists, and Doodle is built for finding a date. GASTZILLA does both and adds a guest list - agree on the date first, then everyone RSVPs through the same link, with plus-ones, arrival times and what they're bringing. And unlike a poll or a scheduling tool, your invitation actually looks the part.",
    "Here's when each one makes sense - and where GASTZILLA deliberately draws the line.",
  ],
  optionsTitle: "Which one fits when?",
  options: [
    {
      name: "WhatsApp poll",
      heading: "A WhatsApp poll is enough if …",
      points: [
        "all your guests are already in the same WhatsApp group",
        "you only want to settle one quick question, such as “Friday or Saturday?”",
        "one answer per person is enough - without plus-ones, arrival time or things to bring",
      ],
      note: "Everything that follows - who's bringing someone, who's bringing what, who drops out - ends up in individual messages again, and the poll gets buried further up the chat.",
    },
    {
      name: "Doodle",
      heading: "Doodle fits if …",
      points: [
        "it's mainly about the date, for example for a meeting or a club committee",
        "you want to offer more than four possible dates",
        "you don't need a guest list with yeses and nos once the date is found",
      ],
      note: "Doodle is built for finding a date. It doesn't give you a guest list with plus-ones, arrival times and who's bringing what.",
    },
    {
      name: "GASTZILLA",
      heading: "GASTZILLA fits if …",
      points: [
        "you're inviting people to a party or get-together and want to know who's really coming",
        "your invitation should look the part, not like a poll - with its own invitation page in a matching design: colour designs are free, premium designs are a paid extra",
        "guests should add plus-ones, their arrival time or what they're bringing",
        "you want to ask your own questions that fit the occasion - dietary needs, somewhere to stay, kids coming along (up to five yes/no questions; guests tick them themselves)",
        "some guests aren't in your group chat - the invitation goes out just as easily by SMS or email, and they only need the link, no account and no app",
        "you want to agree on the date first (two to four suggestions) and have the votes turn straight into the guest list",
        "you'd rather not write the invitation yourself - title, date, place and link are filled in, you just tweak the greeting and sign-off",
        "you'd like to send the invitation as a picture or print it - an invitation card in a matching design, with a QR code instead of the link",
        "you'd like an email for every yes or no instead of counting replies in the chat",
        "privacy matters to you - no ads, no tracking cookies, data stored in the EU, with a password if you like",
      ],
      note: "As the host, you create a free account. Your first event with a fixed date is free; date polls are a paid extra.",
    },
  ],
  pollLink: "How the date poll works on GASTZILLA →",
  limitsTitle: "What GASTZILLA can't do",
  limitations: [
    "No tickets, no payments and no cost-splitting - GASTZILLA only collects yeses and nos",
    "No table or seat reservations and no seating plan",
    "No automatic reminders to guests - you share news yourself via the link",
    "No recurring dates - every get-together is an event of its own",
    "No team accounts - an event is managed by whoever created it",
  ],
  faq: [
    {
      question: "How do you do a date poll on WhatsApp?",
      answer:
        "There are two ways: as a WhatsApp poll right in the group, or as a link to a date poll that you send to the chat. With GASTZILLA, guests who aren't in the group can vote through the link too - and once the date is fixed, they reply yes or no through the same link.",
    },
    {
      question: "What is a free alternative to Doodle?",
      answer:
        "For a quick date question, a WhatsApp poll costs nothing - on GASTZILLA the date poll is a paid extra. What's free there is your first event with a fixed date, with a guest list and a ready-made invitation text. Premium designs are paid too, and you can buy more events.",
    },
    {
      question: "How do guests RSVP via WhatsApp?",
      answer:
        "Send them the link to your invitation page on WhatsApp: guests open it and reply yes or no themselves - without signing up and without an app. Only you as the host need a free account.",
    },
    {
      question: "Can you edit a date poll after sending it?",
      answer:
        "On GASTZILLA, yes: if a date is missing, you add it later (up to four in total), and the votes so far are kept. Your guests can change or delete their vote until you fix the date.",
    },
    {
      question: "When is GASTZILLA not the right choice?",
      answer:
        "When you want to sell tickets, collect money, reserve seats or make a seating plan. GASTZILLA collects yeses and nos - for payments and reservations you need a different tool.",
    },
  ],
  disclaimer:
    "As of October 2026. WhatsApp is a trademark of WhatsApp LLC, Doodle a trademark of Doodle AG. Information about other services without guarantee - their features may change.",
  updated: "2026-12-16",
};
