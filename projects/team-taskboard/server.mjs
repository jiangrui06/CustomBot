/**
 * 本地静态服务器：只监听 127.0.0.1:4179，仅提供当前目录内的文件。
 * 启动：node server.mjs
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const PORT = 4179;
const ROOT = fileURLToPath(new URL('.', import.meta.url));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendText(response, statusCode, message) {
  const body = Buffer.from(message, 'utf8');
  response.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.byteLength,
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

/**
 * 把请求路径解析为磁盘路径，拒绝越出站点根目录或含空字节的路径。
 * @returns {{filePath?: string, error?: number}}
 */
function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, `http://${HOST}:${PORT}`).pathname);
  } catch {
    return { error: 400 };
  }
  if (pathname.includes('\0')) return { error: 400 };
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  const filePath = resolve(ROOT, `.${pathname}`);
  const rootPrefix = ROOT.endsWith(sep) ? ROOT : `${ROOT}${sep}`;
  if (filePath !== ROOT && !filePath.startsWith(rootPrefix)) {
    return { error: 403 };
  }
  return { filePath };
}

async function resolveFile(filePath) {
  let info;
  try {
    info = await stat(filePath);
  } catch {
    return null;
  }
  if (info.isDirectory()) {
    const indexPath = resolve(filePath, 'index.html');
    try {
      const indexInfo = await stat(indexPath);
      return indexInfo.isFile() ? indexPath : null;
    } catch {
      return null;
    }
  }
  return info.isFile() ? filePath : null;
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  const target = resolveRequestPath(request.url ?? '/');
  if (target.error === 400) {
    sendText(response, 400, 'Bad Request');
    return;
  }
  if (target.error === 403) {
    sendText(response, 403, 'Forbidden');
    return;
  }

  const filePath = await resolveFile(target.filePath);
  if (!filePath) {
    sendText(response, 404, 'Not Found');
    return;
  }

  try {
    const data = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': data.byteLength,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch {
    sendText(response, 500, 'Internal Server Error');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请先关闭占用该端口的进程。`);
    process.exit(1);
  }
  throw error;
});

server.listen(PORT, HOST, () => {
  console.log(`任务看板已启动：http://${HOST}:${PORT}`);
  console.log('按 Ctrl+C 停止服务。');
});
