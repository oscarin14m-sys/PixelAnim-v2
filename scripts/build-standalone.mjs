import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
const publicDir = path.join(rootDir, 'public');
const outputFileName = 'PixelAnim_0.79.html';

function readCompiledCss() {
  if (!fs.existsSync(distAssetsDir)) {
    throw new Error('dist/assets no existe. Ejecuta "vite build" primero.');
  }
  const cssFiles = fs
    .readdirSync(distAssetsDir)
    .filter((f) => f.endsWith('.css'))
    .sort();
  if (cssFiles.length === 0) {
    throw new Error('No se encontró ningún archivo CSS compilado en dist/assets.');
  }
  return cssFiles
    .map((f) => fs.readFileSync(path.join(distAssetsDir, f), 'utf8'))
    .join('\n');
}

async function bundleProductionIife() {
  const result = await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020', 'chrome88', 'firefox88', 'safari14'],
    minify: true,
    jsx: 'automatic',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    alias: {
      '@': rootDir,
    },
    loader: {
      '.png': 'dataurl',
    },
    plugins: [
      {
        name: 'ignore-css-imports',
        setup(build) {
          build.onLoad({ filter: /\.css$/ }, () => ({
            contents: '',
            loader: 'js',
          }));
        },
      },
    ],
  });

  if (!result.outputFiles || result.outputFiles.length === 0) {
    throw new Error('esbuild no generó código JavaScript.');
  }
  return result.outputFiles[0].text;
}

function escapeInlineTag(content, tagName) {
  const re = new RegExp(`</${tagName}`, 'gi');
  return content.replace(re, `<\\/${tagName}`);
}

async function main() {
  const css = readCompiledCss();
  const js = await bundleProductionIife();
  const templateHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

  // Remove module entry script and any local stylesheet links
  let html = templateHtml.replace(
    /<script\s+type="module"[^>]*src="\/src\/main\.tsx"[^>]*><\/script>\s*/gi,
    ''
  );
  html = html.replace(
    /<link[^>]+rel="stylesheet"[^>]+href="\.?\/assets\/[^"]+\.css"[^>]*>\s*/gi,
    ''
  );
  // Inline app icon for offline file:// standalone usage
  const appLogoPath = path.join(rootDir, 'src', 'assets', 'app-logo.png');
  if (fs.existsSync(appLogoPath)) {
    const iconDataUrl = `data:image/png;base64,${fs.readFileSync(appLogoPath).toString('base64')}`;
    html = html.replace(
      /<link\s+rel="icon"[^>]*href="\/icon\.png"[^>]*\/?>/i,
      `<link rel="icon" type="image/png" href="${iconDataUrl}" />`
    );
  }

  // Also remove external font preconnect tags if offline? No, keep fonts safely:
  // Browsers load them when online and fall back silently when offline on file://.
  const safeCss = escapeInlineTag(css, 'style');
  const safeJs = escapeInlineTag(js, 'script');

  // Inject compiled Tailwind CSS right before </head>
  html = html.replace('</head>', () => `    <style>${safeCss}</style>\n  </head>`);

  // Inject classic IIFE script right before </body> (after <div id="root"></div>)
  // Using a plain classic <script> guarantees execution under file:// with zero CORS errors.
  html = html.replace('</body>', () => `    <script>${safeJs}</script>\n  </body>`);

  // Safety checks
  if (/<script[^>]+type="module"/i.test(html)) {
    throw new Error('Error: quedó un script type="module" en el HTML independiente.');
  }
  if (/src="\/src\//i.test(html)) {
    throw new Error('Error: quedó una ruta /src/ en el HTML independiente.');
  }

  fs.mkdirSync(distDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  // Remove any older PixelAnim_*.html builds so only the newest file remains
  for (const dir of [rootDir, publicDir, distDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      if (/^PixelAnim_.*\.html$/i.test(entry) && entry !== outputFileName) {
        fs.unlinkSync(path.join(dir, entry));
      }
    }
  }

  const targets = [
    path.join(rootDir, outputFileName),
    path.join(publicDir, outputFileName),
    path.join(distDir, outputFileName),
    path.join(distDir, 'index.html'),
  ];

  for (const target of targets) {
    fs.writeFileSync(target, html, 'utf8');
  }

  const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`Standalone HTML generated: ${outputFileName} (${sizeKb} KB)`);
  console.log(`Written to: ${targets.map((t) => path.relative(rootDir, t)).join(', ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
