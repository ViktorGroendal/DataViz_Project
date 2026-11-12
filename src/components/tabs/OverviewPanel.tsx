import { useId, useState, type CSSProperties, type ReactNode } from "react";

//One panel of the Overview.
//
//Charts carry no title or explanatory caption: what they show is read from
//their axes and a legend. Controls (filters, the bench) keep a short title.
//The longer explanation of every panel is details on demand behind the "?"
//button ("overview first, zoom and filter, then details-on-demand",
//Lecture04 s6), so the screen stays a single page without text blocks.

interface Props {
    //Only for controls; charts pass no title.
    title?: ReactNode;
    caption?: ReactNode;
    //A legend row at the top of the panel (charts).
    legend?: ReactNode;
    //Shown when the "?" is pressed (no "?" without it).
    help?: ReactNode;
    //Buttons next to the "?" (e.g. "Expand").
    actions?: ReactNode;
    //Flex sizing plus a minimum height, set per panel in OverviewTab.
    style?: CSSProperties;
    //"fill": the body is a chart that takes all remaining height.
    //"auto": the body takes its natural height (lists, forms).
    body?: "fill" | "auto";
    //Accessible name when there is no visible title.
    label?: string;
    //Title-less panel without a legend: float the buttons in the bottom-right
    //corner, so the content starts at the top instead of under an empty row.
    floatingBar?: boolean;
    children: ReactNode;
}

export function OverviewPanel({ title, caption, legend, help, actions, style, body = "fill", label, floatingBar = false, children }: Props) {
    const [open, setOpen] = useState(false);
    const helpId = useId();
    const helpButton = help && (
        <button
            type="button"
            className="ov-panel__help-button"
            aria-label="Explain this panel"
            aria-expanded={open}
            aria-controls={helpId}
            onClick={() => setOpen(current => !current)}
        >
            ?
        </button>
    );
    return (
        <section className={`ov-panel${title ? "" : " ov-panel--bare"}${floatingBar && !title ? " ov-panel--floating-bar" : ""}`} style={style} aria-label={title ? undefined : label}>
            {title ? (
                <header className="ov-panel__head">
                    <h2 className="ov-panel__title">{title}</h2>
                    {helpButton}
                    {caption && (
                        <span className="ov-panel__caption" title={typeof caption === "string" ? caption : undefined}>
                            {caption}
                        </span>
                    )}
                    {actions && <span className="ov-panel__actions">{actions}</span>}
                </header>
            ) : (
                (legend || actions || help) && (
                    //Charts: one slim row - legend on the left, buttons on the right.
                    <div className="ov-panel__bar">
                        <div className="ov-panel__legend">{legend}</div>
                        {actions}
                        {helpButton}
                    </div>
                )
            )}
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
