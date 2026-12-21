/**
 * Agent Connect facts: ONE copy, read by two things.
 *
 *  - src/app/pages/AgentConnect.tsx draws them on /agent-connect.
 *  - netlify/edge-functions/prerender.ts writes the FAQ into that page's HTML as
 *    FAQPage structured data (and the capability lists into the crawlable body),
 *    so search engines and AI assistants read exactly what visitors read.
 *
 * Plain data only: the edge function runs in Deno and cannot load anything React
 * or Vite specific from here.
 *
 * Wording rules (same as shared/faq.ts): City Bucket List is a private membership
 * software platform, drivers are independent drivers, and riders book THEIR chosen
 * driver. Nothing here may describe CBL as a transportation provider or a rideshare
 * company. Keep to what Agent Connect does today; keep the lists current. No em-dashes or en-dashes.
 */

export const AGENT_CONNECT_URL = 'https://app.citybucketlist.com/mcp';

export const RIDER_CAPABILITIES: string[] = [
  'Check your upcoming and past rides, and their status',
  'See the drivers you are connected to',
  'Get the exact price from your driver for a trip, priced by CityBucketList’s servers',
  'Book a ride with your preferred driver, paying in person, after you confirm',
  'Cancel a ride that has no card payment on it',
  'Check reward points, credits and receipts',
  'Price return trips, reschedule eligible rides or build an itinerary',
  'Review a saved-card hold and choose your card in CityBucketList',
];

export const DRIVER_CAPABILITIES: string[] = [
  'See today’s schedule and your upcoming rides',
  'See pending ride requests',
  'Check earnings, ratings and referral rewards',
  'Review an acceptance, decline, transfer or status update',
  'Set availability and review an instant payout',
];

export const TEAM_TOOLS: string[] = [
  'Concierges can check guest bookings, approved drivers, residents and commissions.',
  'Request a trip for an existing guest or plan an itinerary for a linked guest.',
  'Partners can review orders, menu changes, delivery requests and audience totals.',
  'Transportation partners can review dispatch requests and assign drivers.',
];

export const SAFETY_POINTS: { title: string; text: string }[] = [
  {
    title: 'You approve every connection',
    text: 'Connecting happens on CityBucketList’s own sign-in screen, not inside the AI app.',
  },
  {
    title: 'Only your own account',
    text: 'An agent can see your account and nothing else. It cannot look at anyone else’s rides, drivers or riders.',
  },
  {
    title: 'Bookings need your yes',
    text: 'Your assistant is instructed to ask before booking and must send a confirmation with each request.',
  },
  {
    title: 'You control payments',
    text: 'Choose per-ride and daily limits. Only you can select a saved card or approve a payout. Your assistant cannot add cards or change bank details.',
  },
  {
    title: 'Disconnect any time',
    text: 'Open Settings, then Agent Connect in the CityBucketList app, select Disconnect and confirm.',
  },
  {
    title: 'Every action is logged',
    text: 'What an agent does on your account is recorded.',
  },
];

export const AGENT_CONNECT_FAQ: { question: string; answer: string }[] = [
  {
    question: 'What is Agent Connect?',
    answer:
      'Agent Connect lets members connect their own AI assistant to their CityBucketList account, so they can use City Bucket List by just asking. It works with Claude, ChatGPT, or other compatible apps.',
  },
  {
    question: 'How do I connect my AI assistant?',
    answer:
      'Choose your assistant at https://app.citybucketlist.com/agent-connect or in Settings under Agent Connect. Sign in to CityBucketList and select Allow. For expanded access, select additional tools before approval. Reconnect to change permissions. You can disconnect in Settings at any time.',
  },
  {
    question: 'What can an agent do for a rider today?',
    answer:
      'An agent can check your upcoming and past rides and their status, show the drivers you are connected to, get the exact price from your driver for a trip (priced by CityBucketList’s servers), book a ride with your preferred driver paying in person (only after you confirm), cancel a ride that has no card payment on it, and check your reward points.',
  },
  {
    question: 'What can an agent do for a driver today?',
    answer:
      'An agent can show today’s schedule and upcoming rides, show pending ride requests, and give an earnings summary. With additional tools enabled, your assistant can prepare ride decisions for you to review in CityBucketList.',
  },
  {
    question: 'Can an agent book a ride without asking me?',
    answer:
      'For in-person payment, your assistant must confirm you agreed. For a saved card, you must also choose the card and approve the exact hold in CityBucketList. Card requests start disabled. Set both limits when connecting to enable them.',
  },
  {
    question: 'Can an agent see my card or change my account?',
    answer:
      'Your assistant cannot see card details or change bank accounts or passwords. Review requests expire in five minutes.',
  },
  {
    question: 'Can I try Agent Connect before I sign in?',
    answer: 'Yes. Add https://app.citybucketlist.com/mcp/public to a compatible assistant without authentication to estimate a fare from miles and minutes or find public listings by city. Sign in through the member connector for private trips and booking.',
  },
  {
    question: 'How do I disconnect an agent?',
    answer:
      'Open Settings, then Agent Connect in the CityBucketList app, and disconnect. You can do it at any time.',
  },
  {
    question: 'Does Agent Connect make City Bucket List a rideshare company?',
    answer:
      'No. City Bucket List is a private membership software platform, not a rideshare company or a transportation provider. Agent Connect is another way to use the software: riders book rides with their own chosen independent driver, and drivers are independent contractors, not CBL employees.',
  },
];
