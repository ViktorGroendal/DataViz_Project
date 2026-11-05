import { useId, useState, type CSSProperties, type ReactNode } from "react";

//One titled panel of the Overview. Every panel says what it shows in its
//title and, in one short caption, how to read it; the longer explanation is
//details on demand behind the "?" button ("overview first, zoom and
//filter, then details-on-demand", Lecture04 s6), so the screen stays a
//single page without long legends.

interface Props {
    title: ReactNode;
    caption?: ReactNode;
    //Shown when the "?" is pressed.
    help: ReactNode;
    //Right-aligned in the header (e.g. "Clear all").
    actions?: ReactNode;
    //Flex sizing plus a minimum height, set per panel in OverviewTab.
    style?: CSSProperties;
    //"fill": the body is a chart that takes all remaining height.
    //"auto": the body takes its natural height (lists, forms).
    body?: "fill" | "auto";
    children: ReactNode;
}

export function OverviewPanel({ title, caption, help, actions, style, body = "fill", children }: Props) {
    const [open, setOpen] = useState(false);
    const helpId = useId();
    return (
        <section className="ov-panel" style={style}>
            <header className="ov-panel__head">
                <h2 className="ov-panel__title">{title}</h2>
                <button
                    type="button"
                    className="ov-panel__help-button"
                    aria-label="Explain this chart"
                    aria-expanded={open}
                    aria-controls={helpId}
                    onClick={() => setOpen(current => !current)}
                >
                    ?
                </button>
                {caption && (
                    <span className="ov-panel__caption" title={typeof caption === "string" ? caption : undefined}>
                        {caption}
                    </span>
                )}
                {actions && <span className="ov-panel__actions">{actions}</span>}
            </header>
            {open && (
                <div id={helpId} className="ov-panel__help" role="note">
                    {help}
                    <button type="button" className="ov-panel__help-close" onClick={() => setOpen(false)} aria-label="Close the explanation">
                        ×
                    </button>
                </div>
            )}
            <div className={`ov-panel__body ov-panel__body--${body}`}>{children}</div>
        </section>
    );
}
