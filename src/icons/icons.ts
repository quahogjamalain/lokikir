// Modified by quahogjamalain (2026) - Removed the Flipper Zero icon pack.
// Original work: Lopaka, licensed under the Apache License, Version 2.0.
import gaaiPack from './gaai.icons.pack';

interface IIconsList {
    [key: string]: {
        title: string;
        icons: TPackImage[];
    };
}

export const iconsList: IIconsList = {
    gaai: {
        title: 'Gaai',
        icons: gaaiPack
    }
};
