import { PageHead } from "@/components/blocks";
import { srcAtWidth, srcSetFor } from "@/components/image";
import { ArticleArchive } from "@/components/article-archive";
import { archivePath } from "@/lib/archive-pagination";
import { blogPosts } from "@/lib/blog-posts";
import { pageMetadata } from "@/lib/seo";

const title = "Furnishing and Styling Guides";
const description = "Practical advice on furnishing, styling and organising Dubai homes around the way you live.";

export function blogArchiveMetadata(page = 1) {
  return pageMetadata({
    title: page === 1 ? title : `${title} | Page ${page}`,
    description: page === 1 ? description : `Page ${page} of Havenly’s furnishing, styling and organising guides for Dubai homes.`,
    path: archivePath(page),
  });
}

export function BlogArchivePage({ page = 1 }: { page?: number }) {
  const articles = blogPosts.map((post) => ({
    href: `/blog/${post.slug}/`,
    title: post.title,
    description: post.description,
    date: post.publishedAt,
    image: { src: srcAtWidth(post.image, 768), srcSet: srcSetFor(post.image), alt: post.imageAlt },
  })).sort((left, right) => right.date.localeCompare(left.date));
  return (
    <main id="main">
      <PageHead
        eyebrow="From the studio"
        title={title}
        lead={<p>{description}</p>}
        crumbs={[{ href: "/", label: "Home" }, { label: "Blog" }]}
      />
      <div className="container">
        <ArticleArchive articles={articles} archivePage={page} />
      </div>
    </main>
  );
}
