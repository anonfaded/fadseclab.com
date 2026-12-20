import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { BlogPost } from '@/lib/blog';

interface PostNavigationProps {
  prev: BlogPost | null;
  next: BlogPost | null;
  onNavigate: (slug: string) => void;
}

export function PostNavigation({ prev, next, onNavigate }: PostNavigationProps) {
  if (!prev && !next) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {prev ? (
        <button
          type="button"
          onClick={() => onNavigate(prev.slug)}
          className="text-left group"
        >
          <Card className="p-4 h-full cursor-pointer hover:bg-muted/30 transition-colors">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2 group-hover:text-foreground transition-colors">
              <ArrowLeft size={14} />
              Newer post
            </span>
            <p className="text-sm font-medium leading-snug line-clamp-2 mb-1 group-hover:text-foreground transition-colors">
              {prev.title}
            </p>
            <p className="text-xs text-muted-foreground line-clamp-1">
              {prev.description}
            </p>
          </Card>
        </button>
      ) : (
        <div />
      )}

      {next ? (
        <button
          type="button"
          onClick={() => onNavigate(next.slug)}
          className="text-left group"
        >
          <Card className="p-4 h-full cursor-pointer hover:bg-muted/30 transition-colors">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2 group-hover:text-foreground transition-colors">
              <ArrowRight size={14} />
              Older post
            </span>
            <p className="text-sm font-medium leading-snug line-clamp-2 mb-1 group-hover:text-foreground transition-colors">
              {next.title}
            </p>
            <p className="text-xs text-muted-foreground line-clamp-1">
              {next.description}
            </p>
          </Card>
        </button>
      ) : (
        <div />
      )}
    </div>
  );
}
