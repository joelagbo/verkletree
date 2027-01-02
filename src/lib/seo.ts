import { SITE } from "./site";
import { postPath, type Post } from "./content";
import { blogOgImagePath, imageJsonLd } from "./og";

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE.url}/#organization`,
    name: SITE.name,
    url: SITE.url,
    alternateName: "VerkleTree Marketing",
    logo: {
      "@type": "ImageObject",
      url: `${SITE.url}/logo.png`,
      width: 512,
      height: 512,
    },
    description: SITE.brandDescription,
    slogan: SITE.tagline,
    sameAs: SITE.socials.map((social) => social.url),
    parentOrganization: {
      "@type": "Organization",
      name: SITE.legalOwner,
    },
    contactPoint: {
      "@type": "ContactPoint",
      email: SITE.email,
      contactType: "customer service",
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE.url}/#website`,
    name: SITE.name,
    url: SITE.url,
    publisher: { "@id": `${SITE.url}/#organization` },
  };
}

export function blogPostingJsonLd(post: Post) {
  const url = `${SITE.url}${postPath(post.slug)}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    dateModified: post.modified || post.date,
    mainEntityOfPage: url,
    author: post.author
      ? { "@type": "Person", name: post.author }
      : {
          "@type": "Organization",
          name: SITE.name,
          url: SITE.url,
        },
    publisher: { "@id": `${SITE.url}/#organization` },
    image: imageJsonLd(blogOgImagePath(post.slug), post.title),
  };
}

export function faqPageJsonLd(post: Post) {
  const url = `${SITE.url}${postPath(post.slug)}`;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: (post.faq || []).map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function verkleTreeVideoJsonLd(post: Post) {
  const url = SITE.url + postPath(post);
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": url + "#video",
    name: "What is a verkle tree? How Verkle Trees reduce blockchain proof size.",
    description: "How do you prove one account out of millions without downloading the entire blockchain? A Verkle tree replaces the hash functions inside a Merkle tree with algebraic vector commitments, reducing proof sizes by about 23x for a 1,000-leaf block witness.",
    thumbnailUrl: ["https://i.ytimg.com/vi/OY5irnQjDLQ/hqdefault.jpg"],
    uploadDate: "2027-01-01T05:35:36-08:00",
    duration: "PT4M48S",
    contentUrl: "https://www.youtube.com/watch?v=OY5irnQjDLQ",
    embedUrl: "https://www.youtube-nocookie.com/embed/OY5irnQjDLQ",
    publisher: { "@id": SITE.url + "#organization" },
  };
}
