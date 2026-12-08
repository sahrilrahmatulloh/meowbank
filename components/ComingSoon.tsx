export default function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <section aria-labelledby="page-title" className="space-y-4">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        {title}
      </h1>
      <div data-testid="coming-soon" className="rounded-xl border border-dashed border-border bg-card p-6">
        <p className="font-semibold">Segera hadir</p>
        <p className="mt-1 text-muted-foreground">{description}</p>
      </div>
    </section>
  );
}
