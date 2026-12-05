import { OutletEditor, emptyOutlet } from "@/components/admin/OutletEditor";

export default function NewOutletPage() {
  return (
    <>
      <header className="mb-8">
        <h1 className="font-display text-4xl tracking-[-0.03em] text-ink">Add an outlet</h1>
        <p className="mt-3 text-ink-soft">
          It appears on the Outlets page, the contact page and the footer as soon as you save.
          Use &ldquo;Coming soon&rdquo; for a branch that has not opened yet.
        </p>
      </header>
      <OutletEditor initial={emptyOutlet} isNew />
    </>
  );
}
