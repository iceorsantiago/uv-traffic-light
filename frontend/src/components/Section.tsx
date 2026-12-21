import type { ReactNode } from "react";
import { useReveal } from "../hooks";

/** Section with the reference's "— LABEL —" heading; content fades up when it scrolls into view. */
export default function Section({ id, label, title, lead, tone = "light", children }: {
  id: string; label: string; title: string; lead?: string; tone?: "light" | "white"; children: ReactNode;
}) {
  const head = useReveal<HTMLDivElement>();
  const body = useReveal<HTMLDivElement>();
  return (
    <section id={id} className={`section ${tone}`}>
      <div className="wrap">
        <div ref={head} className="section-head reveal">
          <div className="section-label"><i /><span>{label}</span><i /></div>
          <h2>{title}</h2>
          {lead && <p className="section-lead">{lead}</p>}
        </div>
        <div ref={body} className="reveal delay">{children}</div>
      </div>
    </section>
  );
}
