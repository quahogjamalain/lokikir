import platforms from '../core/platforms';
import {Platform} from '../platforms/platform';

/**
 * Restore the saved code template and its settings.
 * Screens are separate functions by default, because a project usually has several of them.
 */
export function restoreCodeSettings(platformId: string) {
    const platform: Platform = platforms[platformId];
    const templates = platform.getTemplates();
    if (!templates || !Object.keys(templates).length) return;
    const savedTemplate = localStorage.getItem(`lopaka_${platformId}_code_template`);
    if (savedTemplate && templates[savedTemplate]) {
        platform.setTemplate(savedTemplate);
    }
    const settings = platform.getTemplateSettings();
    const saved = {wrap: true, ...JSON.parse(localStorage.getItem(`lopaka_${platformId}_code_settings`) ?? '{}')};
    Object.keys(settings).forEach((key) => {
        settings[key] = saved[key] ?? settings[key];
    });
}
