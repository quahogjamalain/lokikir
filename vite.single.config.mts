import {readFileSync} from 'fs';
import {defineConfig, mergeConfig, Plugin} from 'vite';
import baseConfig from './vite.config.mts';

/**
 * Put the whole app into one HTML file that opens with a double click, without a server.
 */
const singleFile: Plugin = {
    name: 'single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
        const embed = (file: string) =>
            `data:image/png;base64,${readFileSync(`public/assets/${file}`).toString('base64')}`;
        const logo = embed('lokikir-logo.png');
        const html = bundle['index.html'] as any;
        for (const [name, file] of Object.entries(bundle)) {
            if (file === html) continue;
            if (file.type === 'chunk') {
                const code = file.code
                    // Nothing to preload, every dynamic import is already inside
                    .replaceAll('__VITE_PRELOAD__', 'void 0')
                    .replaceAll('/assets/lokikir-logo.png', logo)
                    .replace(/<\/script/gi, '<\\/script');
                html.source = html.source
                    .replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/, '')
                    .replace('</body>', () => `<script type="module">${code}</script></body>`);
            } else if (name.endsWith('.css')) {
                html.source = html.source.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${file.source}</style>`);
            }
            delete bundle[name];
        }
        html.source = html.source.replace(/<link\s+rel="(apple-touch-icon|icon|manifest)"[^>]*>/g, '');
        html.source = html.source.replace(
            '</head>',
            `<link rel="icon" type="image/png" href="${embed('favicon-32x32.png')}" /></head>`
        );
        // The file is shared on its own, so it carries the licenses with it
        const licenses = ['NOTICE', 'LICENSE', 'src/icons/pixelarticons.LICENSE'].map((file) => readFileSync(file, 'utf8'));
        html.source = html.source.replace('<head>', () => `<!--\n${licenses.join('\n\n')}\n-->\n<head>`);
        html.fileName = 'lokikir.html';
    },
};

const config = mergeConfig(
    baseConfig,
    defineConfig({
        base: '/',
        plugins: [singleFile],
        build: {
            outDir: 'dist-single',
            copyPublicDir: false,
            sourcemap: false,
            assetsInlineLimit: () => true,
            cssCodeSplit: false,
            rollupOptions: {output: {inlineDynamicImports: true}},
        },
    })
);
// Only one entry can be inlined
config.build.rollupOptions.input = 'index.html';

export default config;
