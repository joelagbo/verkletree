export const SITE = {
  name: "VerkleTree",
  legalOwner: "Candescence Studios",
  domain: "verkletree.com",
  url: "https://verkletree.com",
  tagline: "Provable Web3 Marketing",
  description:
    "VerkleTree publishes crypto and Web3 guides and protocol news, and offers content marketing for Web3 teams. Start with beginner guides and case studies.",
  brandDescription:
    "VerkleTree is a Web3 marketing agency by Candescence Studios, working under the tagline Provable Web3 Marketing. It turns complex Web3 products into clear narratives, technical content, and go-to-market campaigns.",
  email: "hello@verkletree.com",
  telegram: "https://t.me/Cryptoscriptstg",
  telegramHandle: "@Cryptoscriptstg",
  bookingUrl: "https://getcorrespond.com/s/verkletree-biz-consultation",
  socials: [
    { name: "LinkedIn", url: "https://www.linkedin.com/company/verkletree/" },
    { name: "X", url: "https://x.com/theverkletree" },
    { name: "Facebook", url: "https://www.facebook.com/verkletree/" },
    { name: "YouTube", url: "https://www.youtube.com/@VerkleTree" },
  ],
  formAction: "https://formsubmit.co/hello@verkletree.com",
};

export const CATEGORIES = [
  {
    slug: "roots",
    name: "Roots",
    description: "Evergreen explainers and educational guides.",
  },
  {
    slug: "branches",
    name: "Branches",
    description: "Ecosystem coverage and project announcements.",
  },
  {
    slug: "proofs",
    name: "Proofs",
    description: "Case studies from our client work.",
  },
  {
    slug: "witness",
    name: "Witness",
    description: "Opinion and market commentary.",
  },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}

export const CLIENTS = [
  { name: "CoinGecko", logo: "/logos/coingecko.png", tileClass: "" },
  { name: "Movement Labs", logo: "/logos/movement.png", tileClass: "yellow" },
  { name: "CoinGape", logo: "/logos/coingape.png", tileClass: "" },
  { name: "DexCheck AI", logo: "/logos/dexcheck.jpeg", tileClass: "dark" },
  { name: "Nervos", logo: "/logos/nervos-1.png", tileClass: "" },
  { name: "Naoris Protocol", logo: "/logos/naoris.png", tileClass: "" },
  { name: "Tectum", logo: "/logos/tectum.jpeg", tileClass: "fill" },
  { name: "MEXC", logo: "/logos/MEXC.jpg", tileClass: "mexc" },
  { name: "Verus", logo: "/logos/verus.png", tileClass: "verus" },
  { name: "DailyForex", logo: "/logos/dailyforex.jpeg", tileClass: "" },
  { name: "Aigo", logo: "/logos/aigo.jpeg", tileClass: "fill" },
  { name: "Koi", logo: "/logos/koi.png", tileClass: "lime" },
] as const;

export const STATS = [
  { num: "1,000,000+", label: "Blog readers" },
  { num: "20+", label: "Past clients" },
  { num: "8", label: "Years experience" },
] as const;

export const TESTIMONIALS = [
  {
    initials: "DL",
    name: "Dan L",
    role: "Seoul, Korea",
    quote:
      "This team demonstrates exceptional attention to detail, consistently reliable, and maintains a high level of professionalism in every task.",
  },
  {
    initials: "VL",
    name: "Vera L",
    role: "CoinGecko",
    quote: "Hey, great work on this! I learnt quite a lot from this article.",
  },
  {
    initials: "M",
    name: "Max",
    role: "CoinLore, UAE",
    quote: "Thank you for your work! Incredible team! Humble and honest",
  },
] as const;
