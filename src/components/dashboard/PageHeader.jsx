/**
 * Big serif page title with a gold highlighted part, a line of description, optional buttons on the right,
 * and a gold line fading out underneath (copied from the reference).
 */
export default function PageHeader({ title, highlightedText, description, action }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-light tracking-wide text-foreground sm:text-4xl md:text-5xl">
            {title} {highlightedText && <span className="font-normal text-link">{highlightedText}</span>}
          </h1>
          {description && <p className="text-base font-light text-muted-foreground sm:text-lg">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="h-px bg-gradient-to-r from-primary via-primary/50 to-transparent" />
    </div>
  );
}
