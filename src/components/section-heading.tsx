// Eyebrow + heading + optional lead: the opening of every page section (h1 when it opens the page).
export function SectionHeading({
  id,
  eyebrow,
  title,
  lead,
  as: Heading = "h2",
  titleLang,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  as?: "h1" | "h2";
  // Language of `title` when it differs from the page's (fallback text from the database).
  titleLang?: string;
}) {
  return (
    <div className="measure">
      <p className="eyebrow">{eyebrow}</p>
      <Heading id={id} lang={titleLang} className="mt-4">
        {title}
      </Heading>
      {lead && <p className="lead mt-5">{lead}</p>}
    </div>
  );
}
