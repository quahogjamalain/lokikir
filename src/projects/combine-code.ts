import {toCppVariableName} from '../utils';

export type ScreenCode = {title: string; code: string};

// Top-level declarations: "static const uint8_t name[]", "int name =", "void name(", "def name("
const TYPED_DECLARATION = /^(?:[A-Za-z_]\w*\s*\*?\s+)+([A-Za-z_]\w*)\s*[[(=]/;
// Python assignment: "name = bytearray(...)"
const PLAIN_ASSIGNMENT = /^([A-Za-z_]\w*)\s*=[^=]/;
const BITMAP = /\[\]|= bytearray\(/;

function declaredName(line: string): string | null {
    return (line.match(TYPED_DECLARATION) ?? line.match(PLAIN_ASSIGNMENT))?.[1] ?? null;
}

// Rename an identifier everywhere except inside string literals
function renameIdentifier(code: string, from: string, to: string): string {
    const pattern = new RegExp(`\\b${from}\\b`, 'g');
    return code
        .split(/("(?:\\.|[^"\\\n])*")/)
        .map((part, index) => (index % 2 ? part : part.replace(pattern, to)))
        .join('');
}

/**
 * Join the code of several screens into one compilable source.
 * Identical bitmaps and includes are shared, every other repeated name gets a screen suffix.
 */
export function combineScreensCode(screens: ScreenCode[], comment = '//'): string {
    const declared = new Map<string, string>();
    const includes = new Set<string>();

    return screens
        .map(({title, code}) => {
            let block = code;
            const own = new Set<string>();
            const shared = new Set<string>();
            code.split('\n').forEach((line) => {
                const name = declaredName(line);
                if (!name) return;
                if (!declared.has(name)) {
                    own.add(name);
                    declared.set(name, line);
                    return;
                }
                if (own.has(name)) return;
                if (BITMAP.test(line) && declared.get(name) === line) {
                    shared.add(line);
                    return;
                }
                const base = `${name}_${toCppVariableName(title)}`;
                let unique = base;
                for (let n = 2; declared.has(unique); n++) unique = `${base}_${n}`;
                block = renameIdentifier(block, name, unique);
                own.add(unique);
                declared.set(unique, renameIdentifier(line, name, unique));
            });
            const body = block
                .split('\n')
                .filter((line) => {
                    if (shared.has(line)) return false;
                    if (!line.startsWith('#include')) return true;
                    if (includes.has(line)) return false;
                    includes.add(line);
                    return true;
                })
                .join('\n')
                .trim();
            return `${comment} ${title.replace(/\s+/g, ' ')}\n${body}`;
        })
        .join('\n\n');
}
