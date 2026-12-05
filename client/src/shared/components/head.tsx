type HeadProps = {
  title?: string;
  description?: string;
  keywords?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: string;
  twitterCard?: string;
  noIndex?: boolean;
};

const DEFAULT_HEAD = {
  title: "EZ Shop | Everyday Apparel, Footwear & Accessories",
  description:
    "Shop everyday apparel, footwear, and accessories at EZ Shop. Discover new arrivals, best sellers, and exclusive offers with fast delivery.",
  keywords: "EZ Shop, clothing, footwear, accessories, online store",
  ogImage: "/og.png",
  ogType: "website",
  twitterCard: "summary_large_image",
  noIndex: false,
};

const absoluteUrl = (url: string, origin: string) => {
  if (/^https?:\/\//i.test(url)) return url;

  return `${origin}${url.startsWith("/") ? "" : "/"}${url}`;
};

export function Head(props: HeadProps) {
  const {
    title,
    description,
    keywords,
    canonicalUrl,
    ogTitle,
    ogDescription,
    ogImage,
    ogType,
    twitterCard,
    noIndex,
  } = { ...DEFAULT_HEAD, ...props };

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const currentUrl =
    canonicalUrl ||
    (typeof window === "undefined"
      ? ""
      : `${window.location.origin}${window.location.pathname}`);
  const socialTitle = ogTitle || title;
  const socialDescription = ogDescription || description;
  const socialImage = absoluteUrl(ogImage, origin);

  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta
        name="robots"
        content={noIndex ? "noindex, nofollow" : "index, follow"}
      />
      {currentUrl && <link rel="canonical" href={currentUrl} />}

      <meta property="og:site_name" content="EZ Shop" />
      <meta property="og:title" content={socialTitle} />
      <meta property="og:description" content={socialDescription} />
      <meta property="og:image" content={socialImage} />
      {currentUrl && <meta property="og:url" content={currentUrl} />}
      <meta property="og:type" content={ogType} />

      <meta name="twitter:card" content={twitterCard} />
      <meta name="twitter:title" content={socialTitle} />
      <meta name="twitter:description" content={socialDescription} />
      <meta name="twitter:image" content={socialImage} />
    </>
  );
}
