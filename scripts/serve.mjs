import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(process.cwd(), 'dist');
const PORT = Number(process.env.PORT || 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/**
 * 启动时把 dist 整棵树扫成白名单表：请求路径只用来查表，取到的永远是这里
 * 由 readdir 得到的真实文件路径。用户输入不参与拼路径，越界请求查不到就是 404。
 * （CodeQL js/path-injection 的根因就是「用户串直接拼进文件系统调用」。）
 */
const FILES = new Map();

function index(dir, prefix) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const abs = join(dir, entry.name);
    const urlPath = prefix + '/' + entry.name;
    if (entry.isDirectory()) {
      index(abs, urlPath);
      const indexFile = join(abs, 'index.html');
      if (existsSync(indexFile)) FILES.set(urlPath, indexFile);
    } else if (entry.isFile()) {
      FILES.set(urlPath, abs);
    }
  }
}

index(ROOT, '');

createServer((req, res) => {
  let urlPath = '/';
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    urlPath = '/';
  }
  // 去掉尾斜杠和重复斜杠后再查表；'..' 之类根本不在表里，查不到即 404
  urlPath = urlPath.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  if (urlPath === '/') urlPath = FILES.has('/') ? '/' : '/index.html';

  const file = FILES.get(urlPath);
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(PORT, '127.0.0.1', () => {
  console.log('preview: http://127.0.0.1:' + PORT + '/ (' + FILES.size + ' files)');
});
