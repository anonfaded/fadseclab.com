import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, Calendar, Clock, ExternalLink, FileText, List, Maximize, Minus, Plus, RotateCcw } from 'lucide-react';
import flagImg from '../assets/images/fadseclab_flag.png';
import mermaid from 'mermaid';

// ── Mermaid ──────────────────────────────────────────────────────────────────

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  flowchart: { useMaxWidth: true },
  sequence: { useMaxWidth: true },
  themeVariables: {
    darkMode: true,
    background: '#0d0d14',
    primaryColor: '#e8334a',
    primaryBorderColor: '#e8334a',
    primaryTextColor: '#f0f0f5',
    secondaryColor: '#1a1a28',
    secondaryBorderColor: '#2a2a3e',
    secondaryTextColor: '#c2c2d2',
    tertiaryColor: '#101018',
    lineColor: '#48485c',
    textColor: '#f0f0f5',
    mainBkg: '#0d0d14',
    nodeBorder: '#2a2a3e',
    clusterBkg: '#101018',
    clusterBorder: '#2a2a3e',
    titleColor: '#f0f0f5',
    edgeLabelBackground: '#0d0d14',
    nodeTextColor: '#f0f0f5',
  },
});

function MermaidBlock({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const diagramRef = useRef<HTMLDivElement>(null);
  const [id] = useState(() => `mermaid-${Math.random().toString(36).slice(2, 9)}`);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const panRef = useRef(pan);
  panRef.current = pan;

  // ── Render mermaid ───────────────────────────────────────────────────
  // Mermaid natively handles responsive sizing via useMaxWidth:
  //   width="100%" + style="max-width: {natural}px" + viewBox
  // We inject the SVG as-is — no post-processing needed.
  useEffect(() => {
    if (!ref.current) return;
    mermaid.render(id, chart).then(({ svg }) => {
      if (!ref.current) return;
      ref.current.innerHTML = svg;
    });
  }, [chart, id]);

  // ── Fullscreen ───────────────────────────────────────────────────────
  const [isFullscreen, setIsFullscreen] = useState(false);
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // ── Zoom / Pan ───────────────────────────────────────────────────────
  const zoomIn = useCallback(() => setZoom((z) => Math.min(z + 0.25, 3)), []);
  const zoomOut = useCallback(() => setZoom((z) => Math.max(z - 0.25, 0.25)), []);
  const reset = useCallback(() => { setZoom(1); setPan({ x: 0, y: 0 }); }, []);

  // ── Scroll zoom (non-passive so preventDefault stops page scroll) ────
  useEffect(() => {
    const el = diagramRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Normalize: mouse scroll ~±120 per notch, trackpad ~±2–30 per pixel sweep
      // Multiply deltaY by -0.002 so scroll-down zooms out, capped at 30% per event
      const delta = Math.max(-0.3, Math.min(0.3, e.deltaY * -0.002));
      setZoom((z) => Math.max(0.25, Math.min(z + delta, 3)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    isDragging.current = true;
    dragStart.current = { x: e.clientX - panRef.current.x, y: e.clientY - panRef.current.y };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging.current) return;
    setPan({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y });
  }, []);

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
  }, []);

  const btnClass = 'flex items-center justify-center w-7 h-7 rounded-md bg-muted hover:bg-muted/80 text-muted-foreground transition-colors cursor-pointer';

  return (
    <div
      ref={containerRef}
      className="not-prose my-6 rounded-lg border border-border bg-card overflow-hidden"
    >
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-border select-none">
        <button type="button" onClick={zoomOut} className={btnClass} aria-label="Zoom out">
          <Minus size={13} />
        </button>
        <span className="text-xs text-muted-foreground tabular-nums w-10 text-center">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={zoomIn} className={btnClass} aria-label="Zoom in">
          <Plus size={13} />
        </button>
        <button type="button" onClick={reset} className={btnClass} aria-label="Reset zoom">
          <RotateCcw size={12} />
        </button>
        <button type="button" onClick={toggleFullscreen} className={btnClass} aria-label="Toggle fullscreen">
          <Maximize size={12} />
        </button>
        <span className="ml-auto text-[10px] text-faint">Drag to pan · Scroll to zoom</span>
      </div>
      {/* Diagram area — dot grid follows pan/zoom via dynamic position + size */}
      <div
        ref={diagramRef}
        className="relative flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing select-none"
        style={{
          minHeight: 320,
          height: isFullscreen ? 'calc(100vh - 42px)' : undefined,
          backgroundImage: `radial-gradient(circle, color-mix(in srgb, var(--muted-foreground) 8%, transparent) 1px, transparent 1px)`,
          backgroundSize: `${16 * zoom}px ${16 * zoom}px`,
          backgroundPosition: `${pan.x * zoom}px ${pan.y * zoom}px`,
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Diagram SVG */}
        <div
          ref={ref}
          className="relative [&_*]:select-none"
          style={{
            width: '100%',
            pointerEvents: 'none',
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        />
      </div>
    </div>
  );
}
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import GiscusComments from '@/components/GiscusComments/GiscusComments';
import { ShareSection } from '@/components/ShareSection/ShareSection';
import { getAllPosts, getPostBySlug, getAdjacentPosts, formatBlogDate, timeAgo, type BlogPost } from '@/lib/blog';
import { ScrollToTop } from '@/components/ScrollToTop';
import { PostNavigation } from '@/components/PostNavigation';
import { TableOfContents, type Heading } from '@/components/TableOfContents';

// ── Helpers ────────────────────────────────────────────────────────────────

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function getHeadingText(children: React.ReactNode): string {
  let text = '';
  React.Children.forEach(children, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      text += child;
    } else if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
      text += getHeadingText(child.props.children);
    }
  });
  return text.trim();
}

function extractHeadings(markdown: string): Heading[] {
  const regex = /^(#{2,3})\s+(.+)$/gm;
  const headings: Heading[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    const level = match[1].length as 2 | 3;
    const text = match[2].trim().replace(/[`*_~[\]()]/g, '').trim();
    if (!text) continue;
    headings.push({ id: slugify(text), text, level });
  }
  return headings;
}

// ── Types ──────────────────────────────────────────────────────────────────

// ── Dynamic SEO helper ─────────────────────────────────────────────────────

function useBlogSEO(post?: BlogPost) {
  useEffect(() => {
    if (post) {
      document.title = `${post.title} — FadSec Lab Blog`;
      setMeta('description', post.description);
      setMeta('og:title', post.title);
      setMeta('og:description', post.description);
      setMeta('og:url', `https://fadseclab.com/blog/${post.slug}`);
      setMeta('og:type', 'article');
      const ogImg = post.ogImage || `/og/${post.slug}.png`;
      setMeta('og:image', `https://fadseclab.com${ogImg}`);
      setMeta('twitter:image', `https://fadseclab.com${ogImg}`);
      setMeta('twitter:title', post.title);
      setMeta('twitter:description', post.description);
    } else {
      document.title = 'Blog — FadSec Lab';
      setMeta('description', 'Release notes and product updates from FadSec Lab.');
      setMeta('og:title', 'Blog — FadSec Lab');
      setMeta('og:description', 'Release notes and product updates from FadSec Lab.');
      setMeta('og:url', 'https://fadseclab.com/blog');
      setMeta('og:type', 'website');
      setMeta('og:image', 'https://fadseclab.com/og-image.png');
      setMeta('twitter:image', 'https://fadseclab.com/og-image.png');
      setMeta('twitter:title', 'Blog — FadSec Lab');
      setMeta('twitter:description', 'Release notes and product updates from FadSec Lab.');
    }
  }, [post]);
}

function setMeta(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    if (name.startsWith('og:')) el.setAttribute('property', name);
    else el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

// ── Markdown components ────────────────────────────────────────────────────

function createMarkdownComponents(onImageClick?: (src: string) => void) {
  return {
    h2: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => {
      const text = getHeadingText(children);
      const id = slugify(text);
      return (
        <h2 id={id} className="blog-post-h2 group relative" {...props}>
          <a
            href={`#${id}`}
            className="absolute -left-5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary no-underline select-none text-lg"
            aria-label={`Link to ${text}`}
          >
            #
          </a>
          {children}
        </h2>
      );
    },
    h3: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => {
      const text = getHeadingText(children);
      const id = slugify(text);
      return (
        <h3 id={id} className="blog-post-h3 group relative" {...props}>
          <a
            href={`#${id}`}
            className="absolute -left-5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary no-underline select-none text-base"
            aria-label={`Link to ${text}`}
          >
            #
          </a>
          {children}
        </h3>
      );
    },
    p: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
      <p className="blog-post-p" {...props}>{children}</p>
    ),
    ul: ({ children, ...props }: React.HTMLAttributes<HTMLUListElement>) => (
      <ul className="pl-5 list-disc space-y-2" {...props}>{children}</ul>
    ),
    li: ({ children, ...props }: React.HTMLAttributes<HTMLLIElement>) => (
      <li className="text-muted-foreground text-[15px] leading-relaxed marker:text-primary" {...props}>{children}</li>
    ),
    a: ({ href, children, node, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { node?: unknown }) => {
      const isExternal = href && (href.startsWith('http://') || href.startsWith('https://'));
      // Check HAST node (react-markdown passes this) for image descendants.
      // react-markdown children are HAST objects, not React elements,
      // so React.isValidElement checks fail on them.
      function hastHasImage(n: unknown): boolean {
        if (!n || typeof n !== 'object') return false;
        const obj = n as Record<string, unknown>;
        if (obj.type === 'image' || obj.tagName === 'img') return true;
        const kids = obj.children;
        if (Array.isArray(kids)) return kids.some(hastHasImage);
        return false;
      }
      const hasImageChild = Array.isArray(children)
        ? children.some(hastHasImage)
        : hastHasImage(node);
      return (
        <a
          href={href}
          {...isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {}}
          className={cn('blog-post-a', hasImageChild && 'blog-post-a--img')}
          {...props}
        >
          {children}
          {isExternal && !hasImageChild && <ExternalLink size={13} className="blog-post-ext-icon" />}
        </a>
      );
    },
    strong: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => (
      <strong className="blog-post-strong" {...props}>{children}</strong>
    ),
    code: ({ className, children, ...props }: React.HTMLAttributes<HTMLElement>) => {
      const isInline = !className;
      if (isInline) {
        return <code className="blog-post-code-inline" {...props}>{children}</code>;
      }
      const lang = className?.replace('language-', '') || '';
      if (lang === 'mermaid') {
        return <MermaidBlock chart={String(children)} />;
      }
      return (
        <pre className="blog-post-pre">
          <code className={cn('blog-post-code-block', className)} {...props}>{children}</code>
        </pre>
      );
    },
    img: ({ src, alt, ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => {
      // SVG icons/buttons don't need lightbox — render directly
      if (src?.endsWith('.svg')) {
        return (
          <img
            src={src}
            alt={alt || 'Blog post image'}
            loading="lazy"
            className="blog-post-img blog-post-img--svg"
            width="180"
            height="54"
            {...props}
          />
        );
      }
      return (
        <button
          type="button"
          className="blog-post-img-btn"
          onClick={() => src && onImageClick?.(src)}
          aria-label={alt || 'View image full size'}
        >
          <img
            src={src}
            alt={alt || 'Blog post image'}
            loading="lazy"
            className="blog-post-img"
            width="1200"
            height="675"
            {...props}
          />
        </button>
      );
    },
  };
}

// ── Sub-components ─────────────────────────────────────────────────────────

function BlogCardPlaceholder({ title, badgeTitle }: { title: string; badgeTitle?: string }) {
  const label = badgeTitle || title.split(/[:—–-]/)[0]?.trim() || title;
  const labelShort = label.length > 40 ? label.slice(0, 40) + '…' : label;

  return (
    <div className="relative w-full h-full overflow-hidden bg-card" aria-hidden="true">
      {/* Zebra-stripe texture — neutral gray visible on both light & dark */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: `repeating-linear-gradient(-45deg, transparent, transparent 4px, hsl(0 0% 60%) 4px, hsl(0 0% 60%) 6px)`,
        }}
      />

      {/* Soft dark gradient fading in from bottom */}
      <div className="absolute inset-0 bg-gradient-to-t from-neutral-900/30 via-neutral-900/10 to-transparent" />

      {/* Flag at bottom-right */}
      <img
        src={flagImg}
        alt=""
        className="absolute bottom-0 right-0 w-auto h-4/5 object-contain select-none pointer-events-none"
      />

      {/* Label pill — frosted glass using theme-aware bg-card */}
      <div className="absolute bottom-3 left-3 right-3 z-10">
        <span className="inline-block text-[11px] font-medium tracking-wider uppercase px-2.5 py-1 rounded-[4px] truncate max-w-full text-muted-foreground bg-card/80 backdrop-blur-sm">
          {labelShort}
        </span>
      </div>
    </div>
  );
}

function BlogPostCard({ post, onClick }: { post: BlogPost; onClick: () => void }) {
  return (
    <a href={`/blog/${post.slug}`} className="blog-card group cursor-pointer" onClick={(e) => { e.preventDefault(); onClick(); }}>
      <div className="blog-card-thumb-wrap">
        {post.ogImage ? (
          <img
            src={post.ogImage}
            alt=""
            className="blog-card-thumb"
            loading="lazy"
            width="600"
            height="338"
          />
        ) : (
          <BlogCardPlaceholder title={post.title} badgeTitle={post.badgeTitle} />
        )}
      </div>
      {post.featured && (
        <Badge variant="outline" className="blog-card-featured">Featured</Badge>
      )}
      <h2 className="blog-card-title">{post.title}</h2>
      <p className="blog-card-desc">{post.description}</p>
      <div className="blog-card-footer">
        <div className="blog-card-footer-left">
          <span className="blog-card-author">{timeAgo(post.date)}</span>
          <span className="blog-card-date">{formatBlogDate(post.date)}</span>
        </div>
        <span className="blog-card-read">
          Read post
          <span className="blog-card-arrow">→</span>
        </span>
      </div>
    </a>
  );
}

function BlogListView({ posts, onNavigate }: { posts: BlogPost[]; onNavigate: (slug: string) => void }) {
  useBlogSEO();

  return (
    <div className="page-shell">
      <div className="page-content">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Blog</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="page-header">
          <h1 className="page-title">Blog</h1>
          <p className="page-subtitle">Release notes and product updates from FadSec Lab.</p>
        </div>

        {posts.length === 0 ? (
          <div className="page-body">
            <div className="blog-empty">
              <FileText size={32} />
              <p>No posts yet. Check back soon.</p>
            </div>
          </div>
        ) : (
          <div className="blog-grid">
            {posts.map((post) => (
              <BlogPostCard
                key={post.slug}
                post={post}
                onClick={() => onNavigate(post.slug)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BlogPostView({ post, onBack, onNavigate }: { post: BlogPost; onBack: () => void; onNavigate: (slug: string) => void }) {
  useBlogSEO(post);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [tocOpen, setTocOpen] = useState(false);

  const readingTime = useMemo(() => {
    const words = post.content.split(/\s+/).length;
    return Math.max(1, Math.ceil(words / 200));
  }, [post.content]);

  const headings = useMemo(() => extractHeadings(post.content), [post.content]);
  const adjacent = useMemo(() => getAdjacentPosts(post.slug), [post.slug]);
  const components = useMemo(() => createMarkdownComponents(setLightboxSrc), []);

  // ── Scroll to hash on mount / refresh ──────────────────────────────
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    const id = hash.slice(1);
    const scrollToHash = () => {
      const el = document.getElementById(id);
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    };
    // Try immediately (SRL might have already rendered), then retry after render
    scrollToHash();
    const timer = setTimeout(scrollToHash, 150);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="page-shell">
      {/* ── Flex wrapper: content + TOC sidebar ─────────────────────── */}
      {/*
        Content is dynamically centered within (100vw − 260px − 48px) so
        it doesn't sit slammed against the left gutter.  TOC uses ml-auto
        to push itself to the right edge of the viewport.

        Sticky on the TOC keeps it in-bounds: when the content ends the
        wrapper ends and the TOC scrolls away before the footer.
      */}
      <div className="flex flex-col lg:flex-row w-full px-4">
        {/* ── Main content ──────────────────────────────────────────── */}
        <div
          className="min-w-0 max-w-[720px]"
          style={{
            marginLeft: 'max(16px, calc((100vw - 1028px) / 2 + 16px))',
          }}
        >
          <article>
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink href="/">Home</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink href="/blog">Blog</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{post.slug}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            <header className="blog-post-header">
              <div className="blog-post-meta">
                <Badge variant="outline" className="blog-post-meta-badge">
                  <Calendar size={11} />
                  {formatBlogDate(post.date)}
                </Badge>
                <Badge variant="outline" className="blog-post-meta-badge">
                  <Clock size={11} />
                  {readingTime} min read
                </Badge>
                {post.featured && (
                  <Badge variant="outline" className="blog-post-featured-badge">
                    Featured
                  </Badge>
                )}
                <ShareSection title={post.title} slug={post.slug} compact />
              </div>
              <h1 className="blog-post-title">{post.title}</h1>
              <p className="blog-post-subtitle">{post.description}</p>
              <p className="blog-post-author">By {post.author}</p>
            </header>

            <div className="blog-post-body">
              <Markdown
                remarkPlugins={[remarkGfm]}
                components={components}
              >
                {post.content}
              </Markdown>
            </div>

            <ShareSection title={post.title} slug={post.slug} />

            <footer className="blog-post-footer">
              <div className="blog-post-footer-divider" />
              <a
                href="/blog"
                onClick={(e) => { e.preventDefault(); onBack(); }}
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft size={14} />
                Back to blog
              </a>

              <PostNavigation
                prev={adjacent.prev}
                next={adjacent.next}
                onNavigate={onNavigate}
              />
            </footer>

            <GiscusComments />
          </article>
        </div>

        {/* ── Desktop TOC — sticky in the wrapper ──────────────────── */}
        {headings.length > 0 && (
          <aside className="hidden lg:block w-[260px] shrink-0 ml-auto">
            <div className="sticky top-[100px]">
              <TableOfContents headings={headings} />
            </div>
          </aside>
        )}
      </div>

      {/* ── Lightbox ─────────────────────────────────────────────────── */}
      {lightboxSrc && (
        <div className="lightbox-overlay" onClick={() => setLightboxSrc(null)}>
          <button type="button" className="lightbox-close" aria-label="Close">✕</button>
          <img src={lightboxSrc} alt="" className="lightbox-img" width="1200" height="900" onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      {/* ── Mobile TOC floating button ──────────────────────────────── */}
      {headings.length > 0 && (
        <>
          {/* Trigger button — bottom-right on mobile, above ScrollToTop */}
          <button
            type="button"
            onClick={() => setTocOpen(true)}
            className="fixed bottom-20 right-6 z-50 flex items-center justify-center w-10 h-10 rounded-full bg-card border border-border shadow-lg lg:hidden hover:border-primary/50 transition-colors"
            aria-label="Open table of contents"
          >
            <List size={18} className="text-muted-foreground" />
          </button>

          {/* Drawer overlay */}
          {tocOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              {/* Backdrop */}
              <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={() => setTocOpen(false)}
              />
              {/* Drawer panel — slides in from right */}
              <aside className="absolute right-0 top-0 h-full w-[280px] bg-card border-l border-border shadow-xl overflow-y-auto">
                <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                  <h4 className="text-sm font-semibold">On this page</h4>
                  <button
                    type="button"
                    onClick={() => setTocOpen(false)}
                    className="p-1 text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition-colors"
                    aria-label="Close table of contents"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                  </button>
                </div>
                <div className="px-5 py-4">
                  <TableOfContents headings={headings} onItemClick={() => setTocOpen(false)} />
                </div>
              </aside>
            </div>
          )}
        </>
      )}

      {/* ── Floating controls ────────────────────────────────────────── */}
      <ScrollToTop />
    </div>
  );
}

function BlogNotFound({ onBack }: { onBack: () => void }) {
  useBlogSEO();
  return (
    <div className="page-shell">
      <div className="page-content">
        <a href="/blog" className="page-back" onClick={(e) => { e.preventDefault(); onBack(); }}>
          <ArrowLeft size={16} />
          Back to blog
        </a>
        <div className="page-header">
          <h1 className="page-title">Post not found</h1>
        </div>
        <div className="page-body">
          <div className="blog-empty">
            <FileText size={32} />
            <p>The post you're looking for doesn't exist or has been moved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function BlogPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  // Post view
  if (slug) {
    const post = getPostBySlug(slug);
    if (!post) {
      return <BlogNotFound onBack={() => navigate('/blog')} />;
    }
    return <BlogPostView post={post} onBack={() => navigate('/blog')} onNavigate={(slug) => navigate(`/blog/${slug}`)} />;
  }

  // List view
  const posts = getAllPosts();
  return <BlogListView posts={posts} onNavigate={(s) => navigate(`/blog/${s}`)} />;
}
