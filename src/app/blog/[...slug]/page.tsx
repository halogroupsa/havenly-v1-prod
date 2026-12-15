import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogArchivePage, blogArchiveMetadata } from "@/components/blog-archive-page";
import { archivePages, archivePageFromPath } from "@/lib/archive-pagination";
import { PageHead } from "@/components/blocks";
import { BLOG_AUTHOR, blogPosts, modifiedDate, relatedPosts } from "@/lib/blog-posts";
import { JsonLd, businessId, pageMetadata } from "@/lib/seo";
import { serviceHref } from "@/lib/services";
import { site } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return [
    ...blogPosts.map(({ slug }) => ({ slug: [slug] })),
    ...archivePages(blogPosts.length).map((page) => ({ slug: ["page", String(page)] })),
  ];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const { slug: segments } = await params;
  const archivePage = archivePageFromPath(`/blog/${segments.join("/")}`, blogPosts.length);
  if (archivePage) return blogArchiveMetadata(archivePage);
  if (segments.length !== 1) notFound();
  const [slug] = segments;
  const post = blogPosts.find((entry) => entry.slug === slug);
  if (!post) notFound();
  const meta = pageMetadata({ ...post, path: `/blog/${post.slug}/` });
  return meta.openGraph
    ? { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: post.publishedAt } }
    : meta;
}

export default async function BlogPost({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug: segments } = await params;
  const archivePage = archivePageFromPath(`/blog/${segments.join("/")}`, blogPosts.length);
  if (archivePage) return <BlogArchivePage page={archivePage} />;
  if (segments.length !== 1) notFound();
  const [slug] = segments;
  const post = blogPosts.find((entry) => entry.slug === slug);
  if (!post) notFound();
  const path = `/blog/${post.slug}/`;
  const modifiedAt = modifiedDate(post);
  const dateLabel = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso));
  const words = post.sections.reduce((total, section) => total + [section.heading, ...section.paragraphs, ...("bullets" in section ? section.bullets : [])].join(" ").split(/\s+/).length, 0);
  const minutes = Math.max(2, Math.round(words / 220));
  const related = relatedPosts(post.slug);
  return (
    <main id="main">
      {site.url && <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title,
        description: post.description,
        datePublished: post.publishedAt,
        dateModified: modifiedAt,
        inLanguage: "en-AE",
        wordCount: words,
        image: new URL(post.image, site.url).href,
        mainEntityOfPage: new URL(path, site.url).href,
        author: { "@type": "Person", name: BLOG_AUTHOR },
        publisher: { "@id": businessId() },
      }} />}
      <PageHead
        eyebrow={post.eyebrow}
        title={post.title}
        lead={<p>{post.description}</p>}
        image={post.image}
        imageAlt={post.imageAlt}
        crumbs={[{ href: "/", label: "Home" }, { href: "/blog/", label: "Blog" }, { label: post.title }]}
      />
      <div className="container">
        <article className="prose">
          <p className="post-meta">
            By {BLOG_AUTHOR} · <time dateTime={post.publishedAt}>{dateLabel(post.publishedAt)}</time>
            {modifiedAt !== post.publishedAt && <> · Updated <time dateTime={modifiedAt}>{dateLabel(modifiedAt)}</time></>}
            {" "}· {minutes} min read
          </p>
          {post.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {"bullets" in section && (
                <ul>
                  {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                </ul>
              )}
            </section>
          ))}
          <p>{post.closingCopy} <Link href={"servicePath" in post ? post.servicePath : serviceHref(post.service)} className="text-link">{post.serviceLabel}</Link>{post.closingEnd}</p>
          {"relatedLink" in post && (
            <p>{post.relatedLink.intro} <a href={post.relatedLink.href} className="text-link">{post.relatedLink.label}</a>.</p>
          )}
          {"conceptLink" in post && (
            <p>{post.conceptLink.intro} <Link href={post.conceptLink.href} className="text-link">{post.conceptLink.label}</Link>.</p>
          )}
          {related.length > 0 && (
            <aside className="related-guides" aria-labelledby="related-guides-heading">
              <h2 id="related-guides-heading">More guides from the studio</h2>
              <ul>
                {related.map((entry) => (
                  <li key={entry.slug}>
                    <Link href={`/blog/${entry.slug}/`} className="text-link">{entry.title}</Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </article>
      </div>
    </main>
  );
}
