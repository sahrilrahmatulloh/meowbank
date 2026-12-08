import { BookOpen, ExternalLink } from "lucide-react";

import { RELATED_LEARNING, type LearningContext } from "@/lib/learning-links";

/** Kartu "Materi terkait di belajarautomation" (PRD FR-11). */
export default function RelatedLearning({ context, className = "" }: { context: LearningContext; className?: string }) {
  const links = RELATED_LEARNING[context];
  return (
    <aside aria-labelledby={`related-learning-${context}`} id="related-learning" data-testid="related-learning" className={`rounded-2xl border border-border bg-card p-5 ${className}`}>
      <h2 id={`related-learning-${context}`} className="flex items-center gap-2 font-bold">
        <BookOpen aria-hidden="true" className="h-5 w-5 text-accent" /> Materi terkait di belajarautomation
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((link) => (
          <li key={link.id}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener"
              id={`related-learning-link-${link.id}`} data-testid="related-learning-link"
              data-learning-id={link.id}
              className="flex h-full flex-col rounded-xl border border-border p-3 hover:bg-muted"
            >
              <span className="flex items-center gap-1.5 font-semibold">
                {link.title}
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="sr-only">(membuka tab baru)</span>
              </span>
              <span className="text-sm text-muted-foreground">{link.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
