import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogArchivePage, blogArchiveMetadata } from "@/components/blog-archive-page";
import { archivePages, archivePageFromPath } from "@/lib/archive-pagination";
import { PageHead } from "@/components/blocks";
import { blogPosts } from "@/lib/blog-posts";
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
  return (
    <main id="main">
      {site.url && <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title,
        description: post.description,
        datePublished: post.publishedAt,
        image: new URL(post.image, site.url).href,
        mainEntityOfPage: new URL(path, site.url).href,
        author: { "@type": "Organization", name: site.name, url: new URL("/about/", site.url).href },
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
          <p>{site.name} · <time dateTime={post.publishedAt}>{new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(post.publishedAt))}</time></p>
          {post.sections.map(({ heading, paragraphs }) => (
            <section key={heading}>
              <h2>{heading}</h2>
              {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
          <p>{post.closingCopy} <Link href={"servicePath" in post ? post.servicePath : serviceHref(post.service)} className="text-link">{post.serviceLabel}</Link>{post.closingEnd}</p>
          {"relatedLink" in post && (
            <p>{post.relatedLink.intro} <a href={post.relatedLink.href} className="text-link">{post.relatedLink.label}</a>.</p>
          )}
        </article>
      </div>
    </main>
  );
}
