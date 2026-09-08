export interface Box {
    width: number;
    height: number;
}

export interface ContainResult {
    scale: number;
    offsetX: number;
    offsetY: number;
    renderedWidth: number;
    renderedHeight: number;
}

// Computes the largest uniform scale (same factor in both directions) that
// fits a `content` box into a `container` box without distorting it, plus
// the offset needed to centre the result -- the same idea as CSS
// `object-fit: contain`. Useful whenever a chart has to preserve real-world
// proportions (metres, etc) inside a pixel area of a different shape.
export function fitContain(content: Box, container: Box): ContainResult {
    const scale = Math.min(
        container.width / content.width,
        container.height / content.height
    );

    const renderedWidth = content.width * scale;
    const renderedHeight = content.height * scale;

    return {
        scale,
        offsetX: (container.width - renderedWidth) / 2,
        offsetY: (container.height - renderedHeight) / 2,
        renderedWidth,
        renderedHeight,
    };
}

// Restricts `value` to [min, max]. Used to pin a data point that falls
// outside a chart's chosen visible range to the nearest edge, rather than
// either letting it render off-canvas or letting a single extreme value
// stretch the whole chart's scale.
export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}
