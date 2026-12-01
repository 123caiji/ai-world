import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(process.cwd(), 'dist');
const PORT = Number(process.env.PORT || 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
};

createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  // 只接受相对路径；路径里出现 .. 段一律 404，避免读到 dist 之外的文件
  const rel = urlPath.replace(/^[/\\]+/, '');
  const segments = rel.split(/[/\\]+/);
  const unsafe = segments.some((seg) => seg === '..' || seg.includes('\0'));
  let file = unsafe ? null : resolve(ROOT, rel);
  // 再兜一次：解析结果必须仍在 ROOT 内
  if (file && file !== ROOT && !file.startsWith(ROOT + sep)) file = null;
  if (file && (urlPath === '/' || (existsSync(file) && statSync(file).isDirectory()))) file = join(file, 'index.html');
  if (!file || !existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(PORT, '127.0.0.1', () => {
  console.log('preview: http://127.0.0.1:' + PORT + '/');
});
