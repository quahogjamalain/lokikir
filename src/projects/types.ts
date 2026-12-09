export type ProjectScreenRecord = {
    id: string;
    title: string;
    // Position on the board, in display pixels
    x: number;
    y: number;
    layers: any[];
    // PNG data URL, always reproducible from layers
    preview?: string;
};

export type ProjectImageRecord = {
    name: string;
    width: number;
    height: number;
    src: string;
    colorMode?: string;
    // Id of a pack in imagePacks, empty for "My images"
    pack?: string;
};

export type ImagePackRecord = {id: string; title: string};

export type ProjectFontRecord = {
    // Also the C identifier in generated code
    name: string;
    format: number;
    // Contents of the .h or .bdf file
    source: string;
};

/**
 * Layers on the board outside every screen. They are not part of generated code.
 */
export type ProjectLooseRecord = {
    id: string;
    title: string;
    // Board position of the top left corner, in display pixels
    x: number;
    y: number;
    // Saved layer states, moved so that together they start at 0, 0
    layers: any[];
    width?: number;
    height?: number;
    preview?: string;
};

export type ProjectRecord = {
    id: number;
    title: string;
    platform: string;
    width: number;
    height: number;
    rounded: boolean;
    colorBg: string;
    starred: boolean;
    createdAt: number;
    updatedAt: number;
    screens: ProjectScreenRecord[];
    images: ProjectImageRecord[];
    // Missing in projects saved by the first version
    imagePacks?: ImagePackRecord[];
    fonts?: ProjectFontRecord[];
    loose?: ProjectLooseRecord[];
};

export type ProjectSettings = Pick<
    ProjectRecord,
    'title' | 'platform' | 'width' | 'height' | 'rounded' | 'colorBg'
>;
