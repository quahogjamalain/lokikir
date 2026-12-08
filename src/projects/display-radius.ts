/**
 * CSS radius of a display: round for square panels, rounded corners for the others.
 */
export function displayRadius({rounded, width, height}: {rounded: boolean; width: number; height: number}): string {
    if (!rounded) return '0';
    if (width === height) return '50%';
    const radius = Math.min(width, height) * 0.14;
    return `${(radius / width) * 100}% / ${(radius / height) * 100}%`;
}
