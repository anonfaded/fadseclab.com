import { useEffect, useRef, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

export interface Heading {
  id: string;
  text: string;
  level: number;
}

interface TreeNode extends Heading {
  children: TreeNode[];
}

interface Props {
  headings: Heading[];
  onItemClick?: () => void;
}

const HEADER_OFFSET = 90;

// ── Build a tree from a flat heading list ────────────────────────────────

function buildTree(headings: Heading[]): TreeNode[] {
  const tree: TreeNode[] = [];
  let currentParent: TreeNode | null = null;
  for (const h of headings) {
    const node: TreeNode = { ...h, children: [] };
    if (h.level === 2) {
      currentParent = node;
      tree.push(node);
    } else if (h.level === 3 && currentParent) {
      currentParent.children.push(node);
    }
  }
  return tree;
}

// ── Tree-line connector ─────────────────────────────────────────────────
//
//  Rendered as absolute-span elements inside each <li>.
//
//  L‑shape span (all items):
//    top:0  h-4 (1rem = button text center),  w-[18px]
//    border-left + border-bottom + rounded-bl-md  →  curved ├/└ junction
//    vertical segment runs from top to button centre; horizontal connector
//    at button-centre height extends 18px right toward the text.
//
//  Continuation span (non‑last items only):
//    top:4  bottom:0,  border-left
//    extends the vertical line below the junction to the bottom of <li>.
//
//  Why this fixes the old `top:1/2` bug:
//    When a parent <li> contains nested children, its total height =
//    button + children.  `top:50%` would land in the middle of the
//    children, NOT at the button text centre.  By fixing the L‑shape
//    height to 1rem we always align the connector with the button text,
//    regardless of children.
//
//  ──────────────────────────────────────
//    │     ← L‑shape border-left (0–1rem)
//    ├──── ← L‑shape border-bottom + rounded corner (1rem)
//    │     ← continuation border-left (1rem–bottom)  [non‑last only]

// ── Recursive tree renderer ──────────────────────────────────────────────

function TreeList({
  items,
  depth,
  activeId,
  onItemClick,
}: {
  items: TreeNode[];
  depth: number;
  activeId: string;
  onItemClick: (id: string) => void;
}) {
  return (
    <ul className={depth > 0 ? 'ml-[18px]' : ''}>
      {items.map((node, i) => {
        const isLast = i === items.length - 1;
        const isActive = activeId === node.id;
        return (
          <li key={node.id} className="relative">
            {/* ── L‑shaped connector with curved corner ── */}
            <span
              className="absolute left-0 top-0 w-[18px] h-4 pointer-events-none
                         border-l border-b border-border rounded-bl-md"
              aria-hidden="true"
            />

            {/* ── Vertical continuation below connector (non‑last) ── */}
            {!isLast && (
              <span
                className="absolute left-0 top-4 bottom-0
                           border-l border-border pointer-events-none"
                aria-hidden="true"
              />
            )}

            <button
              type="button"
              onClick={() => onItemClick(node.id)}
              data-heading-id={node.id}
              className={cn(
                'relative block w-full text-left text-sm py-1.5 pl-[18px] pr-2 leading-snug cursor-pointer transition-colors',
                isActive
                  ? 'text-primary font-medium'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {node.text}
            </button>

            {node.children.length > 0 && (
              <TreeList
                items={node.children}
                depth={depth + 1}
                activeId={activeId}
                onItemClick={onItemClick}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ── Main component ──────────────────────────────────────────────────────

export function TableOfContents({ headings, onItemClick }: Props) {
  const [activeId, setActiveId] = useState('');
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter(Boolean) as HTMLElement[];
    if (!elements.length) return;

    observer.current = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: `-${HEADER_OFFSET}px 0px -65% 0px`, threshold: 0 },
    );

    elements.forEach((el) => observer.current?.observe(el));
    return () => observer.current?.disconnect();
  }, [headings]);

  // ── Auto-scroll active item into view ────────────────────────────
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!activeId || !navRef.current) return;
    const btn = navRef.current.querySelector(
      `[data-heading-id="${activeId}"]`,
    ) as HTMLElement | null;
    btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeId]);

  const handleClick = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
        window.scrollTo({ top, behavior: 'smooth' });
        history.replaceState(null, '', `#${id}`);
      }
      onItemClick?.();
    },
    [onItemClick],
  );

  if (!headings.length) return null;

  const tree = buildTree(headings);

  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        On this page
      </h4>
      <nav ref={navRef} className="max-h-[calc(100vh-180px)] overflow-y-auto">
        <TreeList items={tree} depth={0} activeId={activeId} onItemClick={handleClick} />
      </nav>
    </div>
  );
}
