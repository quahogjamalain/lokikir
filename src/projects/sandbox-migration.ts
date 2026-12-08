import platforms from '../core/platforms';
import {createProjectRecord} from './project-record';
import {ProjectRecord} from './types';

const DONE_KEY = 'lopaka_sandbox_migrated';

/**
 * Before projects existed, one drawing per library was kept in localStorage.
 * The original entries are left untouched.
 */
export function readSandboxDrawings(storage: Storage = localStorage): ProjectRecord[] {
    if (storage.getItem(DONE_KEY)) return [];
    const [width, height] = (storage.getItem('lopaka_display') ?? '128×64').split('×').map(Number);
    return Object.keys(platforms).flatMap((platform) => {
        let layers: any;
        try {
            layers = JSON.parse(storage.getItem(`${platform}_lopaka_layers`));
        } catch {
            return [];
        }
        if (!Array.isArray(layers) || !layers.length) return [];
        return createProjectRecord(
            {
                title: `${platforms[platform].getName()} sandbox`,
                platform,
                width: width || 128,
                height: height || 64,
                rounded: false,
                colorBg:
                    storage.getItem(`lopaka_${platform}_color_bg`) ?? platforms[platform].features.screenBgColor,
            },
            [{title: 'Screen 1', layers}]
        );
    });
}

export function markSandboxMigrated(storage: Storage = localStorage) {
    storage.setItem(DONE_KEY, '1');
}
