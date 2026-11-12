import { useEffect, useId, useRef, type ReactNode } from "react";
import "./PopupWindow.css";

//A pop-up window for drilling down: Overview -> match -> player.
//
//Drilling is a one-directional action (Sedig & Parsons' unipolar action
//patterns), so every window needs an obvious way back: the × button, Esc,
//clicking outside the window, and a breadcrumb in the title bar whose
//earlier steps are clickable.
//
//Windows nest: a PopupWindow rendered with `nested` inside another window
//opens on top of that window only (e.g. the player window inside the match
//window), and Esc always closes just the topmost one.

//Open windows, innermost last, so Esc only closes the top one.
const openStack: string[] = [];

export interface Crumb {
    label: ReactNode;
    //Clicking an earlier step closes the windows above it.
    onSelect?: () => void;
}

interface Props {
    //Breadcrumb shown in the title bar, outermost first; the last entry is
    //this window.
    crumbs: Crumb[];
    //Accessible name of the window.
    label: string;
    onClose: () => void;
    //Open inside the parent window instead of over the whole page.
    nested?: boolean;
    //Buttons for the title bar, left of the close button (e.g. "Put on bench").
    actions?: ReactNode;
    //Size the window to its content (up to the usual maximum) instead of the
    //fixed size, for content that is smaller than the window.
    fit?: boolean;
    children: ReactNode;
}

export function PopupWindow({ crumbs, label, onClose, nested = false, actions, fit = false, children }: Props) {
    const id = useId();
    const windowRef = useRef<HTMLDivElement>(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    });

    useEffect(() => {
        openStack.push(id);
        const previouslyFocused = document.activeElement as HTMLElement | null;
        windowRef.current?.focus();

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && openStack[openStack.length - 1] === id) {
                event.stopPropagation();
                onCloseRef.current();
            }
        }
        window.addEventListener("keydown", onKeyDown);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
            const at = openStack.lastIndexOf(id);
            if (at >= 0) {
                openStack.splice(at, 1);
            }
            previouslyFocused?.focus?.();
        };
    }, [id]);

    return (
        <div
            className={`popup-window__backdrop${nested ? " popup-window__backdrop--nested" : ""}`}
            onMouseDown={event => {
                //Only a press that starts on the backdrop itself closes.
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                ref={windowRef}
                className={`popup-window${nested ? " popup-window--nested" : ""}${fit ? " popup-window--fit" : ""}`}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                tabIndex={-1}
            >
                <div className="popup-window__titlebar">
                    <nav className="popup-window__crumbs" aria-label="Breadcrumb">
                        {crumbs.map((crumb, index) => {
                            const isLast = index === crumbs.length - 1;
                            return (
                                <span key={index} className="popup-window__crumb">
                                    {isLast || !crumb.onSelect ? (
                                        <span className={isLast ? "popup-window__crumb-current" : undefined}>{crumb.label}</span>
                                    ) : (
                                        <button type="button" className="popup-window__crumb-link" onClick={crumb.onSelect}>
                                            {crumb.label}
                                        </button>
                                    )}
                                    {!isLast && <span className="popup-window__crumb-sep" aria-hidden="true">›</span>}
                                </span>
                            );
                        })}
                    </nav>
                    {actions && <div className="popup-window__actions">{actions}</div>}
                    <button type="button" className="popup-window__close" onClick={onClose} aria-label="Close" title="Close (Esc)">
                        ×
                    </button>
                </div>
                <div className="popup-window__body">{children}</div>
            </div>
        </div>
    );
}
