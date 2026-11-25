import { BlogArchivePage, blogArchiveMetadata } from "@/components/blog-archive-page";

export const metadata = blogArchiveMetadata();

export default function BlogPage() {
  return <BlogArchivePage />;
}
