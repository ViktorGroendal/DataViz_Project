import { useEffect, useRef, useState } from "react";

//Tracks the pixel size of an element, so an SVG can be laid out at its
//panel's real size rather than a fixed viewBox that scales text with it.
//(Same approach PointsLadder uses internally.)
export function useElementSize<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    useEffect(() => {
        const element = ref.current;
        if (!element) {
            return;
        }
        const observer = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect;
            setSize({ width, height });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return [ref, size] as const;
}
