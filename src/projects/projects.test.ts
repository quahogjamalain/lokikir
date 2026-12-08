import {describe, expect, it} from 'vitest';
import {combineScreensCode} from './combine-code';
import {
    clampSize,
    createProjectRecord,
    nextScreenPosition,
    nextScreenTitle,
    parseProject,
    rearrangeScreens,
    serializeProject,
    uniqueTitle,
} from './project-record';

const settings = {title: 'Demo', platform: 'u8g2', width: 128, height: 64, rounded: false, colorBg: '#000000'};

describe('project record', () => {
    it('lays screens out in a row', () => {
        const project = createProjectRecord(settings, [
            {title: 'A', layers: []},
            {title: 'B', layers: []},
        ]);
        expect(project.screens.map((s) => s.x)).toEqual([0, 152]);
        expect(nextScreenPosition(project, 10)).toEqual({x: 304, y: 10});
    });

    it('keeps the arrangement when the display is resized', () => {
        const project = createProjectRecord(settings, [
            {title: 'A', layers: []},
            {title: 'B', layers: []},
        ]);
        rearrangeScreens(project.screens, [128, 64], [320, 240]);
        expect(project.screens[1].x).toBe(344);
    });

    it('generates unique screen titles', () => {
        expect(nextScreenTitle(['Screen 1', 'Screen 3'])).toBe('Screen 4');
        expect(uniqueTitle('Menu', ['Menu', 'Menu 2'])).toBe('Menu 3');
    });

    it('limits custom sizes', () => {
        expect(clampSize('99999', 64)).toBe(2048);
        expect(clampSize('', 64)).toBe(64);
        expect(clampSize(3, 64)).toBe(8);
    });

    it('round-trips through an exported file as a new project', () => {
        const project = createProjectRecord(settings, [{title: 'A', layers: [{t: 'rect', p: [1, 2]}]}]);
        const copy = parseProject(serializeProject(project), ['u8g2']);
        expect(copy.id).not.toBe(project.id);
        expect(copy.screens[0].layers).toEqual([{t: 'rect', p: [1, 2]}]);
        expect(copy.title).toBe('Demo');
    });

    it('rejects foreign files and drops remote images', () => {
        expect(() => parseProject('nope', ['u8g2'])).toThrow('JSON');
        expect(() => parseProject('{}', ['u8g2'])).toThrow('not a Lokikir project');
        const file = JSON.parse(serializeProject(createProjectRecord(settings)));
        file.project.images = [{name: 'x', src: 'https://example.com/x.png'}];
        expect(parseProject(JSON.stringify(file), ['u8g2']).images).toEqual([]);
        expect(() => parseProject(JSON.stringify(file), ['lvgl'])).toThrow('Unknown library');
    });
});

describe('combineScreensCode', () => {
    it('shares identical bitmaps and includes', () => {
        const code = '#include "a.h"\nstatic const uint8_t image_x[] = {1};\nvoid drawA(void) {\n    use(image_x);\n}';
        const result = combineScreensCode([
            {title: 'A', code},
            {title: 'B', code: code.replace('drawA', 'drawB')},
        ]);
        expect(result.match(/image_x\[\]/g)).toHaveLength(1);
        expect(result.match(/#include/g)).toHaveLength(1);
        expect(result.match(/use\(image_x\)/g)).toHaveLength(2);
    });

    it('renames conflicting bitmaps, variables and functions but not text', () => {
        const a = 'static const uint8_t image_x[] = {1};\nconst char* label = "label";\nvoid drawA(void) {\n}';
        const b =
            'static const uint8_t image_x[] = {2};\nconst char* label = "label";\nvoid drawA(void) {\n    use(image_x, label, "label");\n}';
        const result = combineScreensCode([
            {title: 'A', code: a},
            {title: 'B 1', code: b},
        ]);
        expect(result).toContain('static const uint8_t image_x_B_1[] = {2};');
        expect(result).toContain('const char* label_B_1 = "label";');
        expect(result).toContain('void drawA_B_1(void)');
        expect(result).toContain('use(image_x_B_1, label_B_1, "label");');
    });

    it('supports python declarations', () => {
        const result = combineScreensCode(
            [
                {title: 'A', code: 'img = bytearray(b"1")\ndef drawA():\n    blit(img)'},
                {title: 'B', code: 'img = bytearray(b"2")\ndef drawB():\n    blit(img)'},
            ],
            '#'
        );
        expect(result).toContain('img_B = bytearray(b"2")');
        expect(result).toContain('blit(img_B)');
    });
});
