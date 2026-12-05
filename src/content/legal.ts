import { company, contact, serviceCallTerms } from "./company";

/**
 * Privacy Policy and Terms of Service copy.
 *
 * DRAFT prepared from facts supplied by the business owner and from what the site
 * actually does (booking form, call tracking, chat, analytics). It has not been
 * reviewed by a lawyer. Statements about what the business does must stay true;
 * change the copy here whenever the real practice changes.
 */

/** Facts shown in both documents. Unknown items stay out rather than being invented. */
export const legalFacts = {
  operatorName: "Kamronbek Ergashov Zohir Ogli",
  businessName: company.name,
  /** Update when the owner approves the final text. */
  lastUpdated: "December 5, 2026",
  /** Privacy and data-request contact supplied by the owner. */
  privacyEmail: "admin@apexhomesupport.com",
  phone: contact.phone,
  phoneHref: contact.phoneHref,
  hours: contact.hours,
  regions: "New York, New Jersey and Connecticut",
} as const;

export type LegalBlock = { type: "p"; text: string } | { type: "ul"; items: readonly string[] };
export type LegalSection = { id: string; title: string; blocks: readonly LegalBlock[] };
export type LegalDocument = {
  title: string;
  description: string;
  lead: string;
  sections: readonly LegalSection[];
};

const p = (text: string): LegalBlock => ({ type: "p", text });
const ul = (...items: string[]): LegalBlock => ({ type: "ul", items });

const who = `${legalFacts.businessName} is operated by ${legalFacts.operatorName}. In these documents, "Apex", "we" and "us" mean that business.`;

export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  description: "How Apex Home Services collects, uses, shares and protects information from service requests, phone calls, reviews and website visits.",
  lead: "This policy explains what information Apex Home Services collects when you visit this website, request service or call us, why we collect it, and the choices you have.",
  sections: [
    {
      id: "who-we-are",
      title: "Who we are",
      blocks: [
        p(who),
        p(`Apex connects homeowners and businesses with independent appliance, heating, cooling and water-heater professionals in select areas of ${legalFacts.regions}. We coordinate your request and our technicians or independent professionals carry out the work.`),
        p(`You can reach us about privacy by email at ${legalFacts.privacyEmail} or by phone at ${legalFacts.phone} (${legalFacts.hours}).`),
      ],
    },
    {
      id: "information-we-collect",
      title: "Information we collect",
      blocks: [
        p("We collect only what we need to handle your request and run the website."),
        ul(
          "Service requests: your name, phone number, ZIP code, a description of the problem, the service you chose, your email address if you give it, and whether you agreed to service-related text messages.",
          "Phone calls: when you call us, the call is recorded. We also keep call details such as your phone number, the time and length of the call, whether it was answered, and any voicemail you leave.",
          "Reviews: your name, the review you write, any photos you add, and your permission to publish them.",
          "Chat assistant: the messages you type into the chat on this website.",
          "Website use: pages viewed, the device and browser used, and similar usage data collected by analytics tools.",
          "Ad information: if you arrive from an advertisement, the campaign tags and ad click identifier in the link (for example utm_source or gclid). We save them with your request so we know which ad led to it, and we delete them automatically 180 days after the request is made.",
          "Spam protection: to limit abuse of the request form, we store a scrambled (hashed) form of your IP address and phone number. The original IP address is not stored for this purpose.",
        ),
      ],
    },
    {
      id: "how-we-use-it",
      title: "How we use information",
      blocks: [
        ul(
          "To respond to your request, check coverage in your ZIP code and arrange service with an independent professional.",
          "To call, text or email you about your request, including appointment details and follow-up.",
          "To keep records of calls and requests and to resolve disputes.",
          "To publish reviews you have given permission to share.",
          "To understand how the website is used and which advertising brings service requests. We may tell Google Ads that a request from an ad click led to a booking; that report uses the ad click identifier and the time, and does not include your name, phone number or email address.",
          "To prevent spam, fraud and misuse, and to meet legal obligations.",
        ),
      ],
    },
    {
      id: "call-recording",
      title: "Call recording",
      blocks: [
        p("Telephone calls with Apex are recorded and may be reviewed and kept as described in this policy. You will be told at the start of a call that it is being recorded. If you do not want a call recorded, tell us at the start of the call or use the online request form instead."),
        p("Online requests are stored as the information you typed into the form. We do not record your screen or your activity while you fill it in."),
      ],
    },
    {
      id: "sharing",
      title: "Who we share information with",
      blocks: [
        p("We share information only as described here."),
        ul(
          "Independent service professionals and technicians: your name, phone number, service address or ZIP code and a description of the problem, so they can contact you and perform the work.",
          "Service providers that help us run the business: website hosting, our database, internal request notifications, email delivery, our phone system, the AI model behind the chat assistant, and analytics tools. They may use the information only to provide their service to us.",
          "Authorities and advisers: when the law requires it, to protect our rights or safety, or in connection with a business transfer.",
        ),
        p("The main providers we use are Vercel (hosting), Supabase (database), Telegram and email (internal notifications and confirmations), Quo (business phone and call recording), Google (chat assistant, Tag Manager and Analytics)."),
      ],
    },
    {
      id: "text-messages",
      title: "Text messages",
      blocks: [
        p("If you check the box on the request form, you agree that your phone number may be used for text messages about your service request. This is not consent to marketing messages. Message and data rates may apply. You can tell us to stop texting you at any time by replying STOP or calling us."),
      ],
    },
    {
      id: "analytics-and-cookies",
      title: "Analytics, advertising and cookies",
      blocks: [
        p("We use Google Tag Manager and Google Analytics 4 to measure how the website is used. They receive the page address (without anything after a question mark, except advertising tags such as utm_source and gclid when you arrive from an advertisement), a general page title and a short list of actions, such as tapping a call button or starting the request form. They do not receive your name, phone number, email address or what you type into forms. Analytics may set cookies in your browser, such as _ga. We have turned off Google signals and ad personalization in our Analytics setup, we do not use remarketing or personalized advertising, and analytics are not run on private or administrative pages."),
        p("The website also uses your browser's session storage for short-lived items, such as remembering a campaign tag for your request or that you have closed a pop-up. Staff sign-in pages use cookies to keep staff logged in."),
        p("You can block or delete cookies in your browser settings, or use a browser extension that blocks analytics. The website will still work, and you can always request service by phone."),
      ],
    },
    {
      id: "retention",
      title: "How long we keep information",
      blocks: [
        p("We keep information only as long as we need it, and no longer than these periods:"),
        ul(
          "Ad click identifiers and campaign tags saved with a service request: 180 days, deleted automatically.",
          "Service requests: 180 days.",
          "Call records and call recordings: 180 days.",
          "Customer reviews: 180 days.",
          "Customer emails and correspondence: 180 days.",
          "Internal notices about requests, such as Telegram and email notifications: 180 days.",
          "Website analytics data in Google Analytics: 14 months.",
          "Spam-protection keys: kept only briefly, then deleted automatically.",
        ),
        p("After these periods we delete the information or remove the details that identify you. We may keep records that the law requires us to keep, such as tax and accounting records, for longer. You can ask us to delete your information at any time, as described below."),
      ],
    },
    {
      id: "your-choices",
      title: "Your choices and rights",
      blocks: [
        p("You can ask us to tell you what information we hold about you, correct it, or delete it. Depending on the state where you live, you may have additional rights under state privacy laws, such as the right to opt out of certain uses of personal information. To make a request, email us at the address above or call us at the number above. We may need to confirm who you are before we act, and we will respond within the time the law requires."),
        p("You will not be treated differently for using these rights."),
      ],
    },
    {
      id: "security",
      title: "Security",
      blocks: [
        p("We use reasonable technical and organizational measures to protect information, including access limits, encrypted connections and restricted database access. No method of transmission or storage is completely secure, so we cannot guarantee absolute security."),
      ],
    },
    {
      id: "children",
      title: "Children",
      blocks: [p("This website is for adults arranging home services. It is not directed to children under 13, and we do not knowingly collect their information.")],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      blocks: [p(`We may update this policy as our practices change. The date at the top shows when it was last updated (${legalFacts.lastUpdated}).`)],
    },
  ],
};

export const termsOfService: LegalDocument = {
  title: "Terms of Service",
  description: "The terms for using the Apex Home Services website and requesting service through Apex.",
  lead: "These terms apply when you use this website or ask Apex Home Services to arrange a service for you. By using the website or submitting a request, you agree to them.",
  sections: [
    {
      id: "who-we-are",
      title: "Who we are and what Apex does",
      blocks: [
        p(who),
        p("Apex receives and coordinates service requests. Our technicians and independent professionals perform the repair or maintenance work. Each professional is responsible for the work they carry out."),
      ],
    },
    {
      id: "requests-and-availability",
      title: "Requests and availability",
      blocks: [
        p(`We serve listed ZIP codes in select counties of ${legalFacts.regions}. Checking your ZIP code on the website shows geographic coverage only.`),
        p("Sending a request does not confirm an appointment. Availability, scheduling and the professional assigned to you are confirmed by Apex after we review your request."),
      ],
    },
    {
      id: "service-call-fee",
      title: "Service call fee and pricing",
      blocks: [
        p(`Service calls start at ${serviceCallTerms.startingPrice}, ${serviceCallTerms.locationNote}. ${serviceCallTerms.credit}`),
        p("The price of any repair depends on the equipment, the problem and the parts needed. It is given to you by the professional who inspects the equipment, and you decide whether to go ahead before work begins."),
      ],
    },
    {
      id: "payment-cancellation-warranty",
      title: "Payment, cancellation and warranty",
      blocks: [
        p("We will confirm payment, cancellation and refund terms, and any warranty that applies to the work or parts, with you when your appointment is scheduled."),
      ],
    },
    {
      id: "safety",
      title: "Safety and emergencies",
      blocks: [
        p("This website and the chat assistant are not for emergencies. If you smell gas, your carbon monoxide alarm sounds, or there is smoke, fire or immediate danger, leave the building and call 911 or your gas utility from outside."),
      ],
    },
    {
      id: "your-responsibilities",
      title: "Your responsibilities",
      blocks: [
        ul(
          "Give accurate contact details and a truthful description of the problem.",
          "Make sure someone aged 18 or older with authority over the property is present for the appointment, and that the equipment can be reached safely.",
          "Do not misuse the website, including submitting false or automated requests or trying to interfere with its operation.",
        ),
      ],
    },
    {
      id: "communications",
      title: "Calls, recordings and messages",
      blocks: [
        p("Calls with Apex are recorded, and you will be told at the start of the call. If you tick the box on the request form, we may text you about your request. This is not marketing consent. How we handle this information is described in our Privacy Policy."),
      ],
    },
    {
      id: "website-content",
      title: "Website content and reviews",
      blocks: [
        p("Articles and guides on this website are general information. They are not professional advice for your specific equipment, and following them is at your own risk."),
        p("Reviews are published only with the author's permission. You may not copy or reuse the website's text, images or design without our written permission."),
      ],
    },
    {
      id: "disclaimers",
      title: "Disclaimers and limits of liability",
      blocks: [
        p("The website is provided \"as is\" and \"as available\", and we do not promise it will be uninterrupted or error-free. To the fullest extent the law allows, Apex is not liable for indirect or consequential losses arising from your use of the website, and its total liability for any claim relating to the website or a request made through it is limited to the amount you paid Apex for the service concerned."),
        p("Nothing in these terms limits any right you have under the law that cannot be limited."),
      ],
    },
    {
      id: "changes",
      title: "Changes and contact",
      blocks: [
        p(`We may update these terms from time to time. The date at the top shows when they were last updated (${legalFacts.lastUpdated}). Questions can be sent to ${legalFacts.phone} (${legalFacts.hours}).`),
      ],
    },
  ],
};

export const legalDocuments = { privacy: privacyPolicy, terms: termsOfService } as const;
