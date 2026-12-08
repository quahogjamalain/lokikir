import {toCppVariableName} from '../utils';
import {serializeProject} from './project-record';
import {ProjectRecord} from './types';

export function downloadUrl(url: string, filename: string) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
}

export function downloadProject(project: ProjectRecord) {
    const url = URL.createObjectURL(new Blob([serializeProject(project)], {type: 'application/json'}));
    downloadUrl(url, `${toCppVariableName(project.title)}.lokikir.json`);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}
