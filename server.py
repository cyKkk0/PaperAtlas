"""Local chart collection. Run with Python 3.9+."""
import argparse
import errno
import re
from threading import Lock
from atlas import clean, analyze, FOLDERS
import json
import sys
import uuid
import webbrowser
from pathlib import Path
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parent
ITEMS = ROOT / 'collection'
HOST = '127.0.0.1'
PORT = 8741
ADDRESS = f'{HOST}:{PORT}'


def save(item):
    item = clean(item)
    folder = ITEMS / FOLDERS[item['kind']]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / (uuid.uuid4().hex + '.json')
    write_json(path, item)
    return dict(item, id=path.relative_to(ITEMS).as_posix())


def write_json(path, item):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(item, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    temp.replace(path)


metadata_lock = Lock()


def update_metadata(body):
    key = body['id']
    fields = {k: body[k] for k in ('paper', 'venue')}
    if any(not isinstance(v, str) or len(v) > 1000 or 'data:image/' in v.lower()
           for v in fields.values()):
        raise ValueError
    with metadata_lock:
        if re.fullmatch(r'builtin-[a-z-]+', key):
            path = ITEMS / 'metadata' / (key + '.json')
            path.parent.mkdir(parents=True, exist_ok=True)
            item = dict(kind='metadata', id=key)
        elif re.fullmatch(r'(?:(?:templates|works)/)?[a-zA-Z0-9_-]+[.]json', key):
            path = ITEMS / key
            if not path.is_file() or ITEMS.resolve() not in path.resolve().parents:
                raise ValueError
            item = json.loads(path.read_text(encoding='utf8'))
            if item.get('kind') not in ('template', 'chart'):
                raise ValueError
        else:
            raise ValueError
        item.update(fields)
        write_json(path, item)
    return fields


class Handler(BaseHTTPRequestHandler):
    def reply(self, data, mime='application/json'):
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get('Host') != ADDRESS:
            return self.send_error(403)
        if self.path == '/items':
            paths = sorted(ITEMS.rglob('*.json'), key=lambda p: p.stat().st_mtime, reverse=True)
            items = []
            for path in paths:
                item = json.loads(path.read_text(encoding='utf8'))
                if item.get('kind') in FOLDERS:
                    item['id'] = path.relative_to(ITEMS).as_posix()
                elif item.get('kind') != 'metadata':
                    continue
                items.append(item)
            return self.reply(json.dumps(items).encode())
        files = {'/': ('web/index.html', 'text/html; charset=utf-8'),
                 '/style.css': ('web/style.css', 'text/css'),
                 '/app.js': ('web/app.js', 'text/javascript; charset=utf-8'),
                 '/plot.js': ('web/plot.js', 'text/javascript; charset=utf-8')}
        if self.path not in files:
            return self.send_error(404)
        path, mime = files[self.path]
        if not (ROOT / path).is_file():
            return self.send_error(404)
        self.reply((ROOT / path).read_bytes(), mime)

    def do_POST(self):
        if (self.path not in ('/items','/analyze','/metadata') or self.headers.get('Host') != ADDRESS
                or self.headers.get('Origin') != 'http://' + ADDRESS
                or self.headers.get_content_type() != 'application/json'):
            return self.send_error(403)
        size = int(self.headers.get('Content-Length', 0))
        if not 0 < size <= 16000000:
            return self.send_error(413)
        try:
            body = json.loads(self.rfile.read(size))
            if self.path == '/metadata':
                result = update_metadata(body)
            elif self.path == '/analyze':
                try:
                    result = analyze(body)
                except ValueError as exc:
                    result = {'error':str(exc) if str(exc).startswith(('请','API','无法','模型')) else '请求参数有误'}
            else:
                result = save(body)
            self.reply(json.dumps(result).encode())
        except (ValueError, KeyError, TypeError, AttributeError):
            self.send_error(400)


class GalleryServer(ThreadingHTTPServer):
    def get_request(self):
        connection, address = super().get_request()
        connection.settimeout(15)
        return connection, address


def running_gallery():
    connection = HTTPConnection(HOST, PORT, timeout=2)
    try:
        connection.request('GET', '/')
        response = connection.getresponse()
        return response.status == 200 and b'<title>Paper Atlas' in response.read(1024)
    except (OSError, HTTPException):
        return False
    finally:
        connection.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('port', nargs='?', type=int, default=8741)
    parser.add_argument('--open', action='store_true')
    args = parser.parse_args()
    PORT = args.port
    if not 1 <= PORT <= 65535:
        parser.error('端口范围为 1–65535')
    ADDRESS = f'{HOST}:{PORT}'
    url = 'http://' + ADDRESS
    try:
        server = GalleryServer((HOST, PORT), Handler)
    except OSError as exc:
        if exc.errno != errno.EADDRINUSE:
            raise
        if not running_gallery():
            alternate = 8742 if PORT != 8742 else 8743
            sys.exit(f'端口 {PORT} 已占用，未检测到可用展馆。可运行 python server.py {alternate}')
        print(f'Paper Atlas 已运行，直接访问 {url}')
        if args.open:
            webbrowser.open(url)
    else:
        with server:
            print(f'Paper Atlas  {url}  （按 Ctrl+C 停止）', flush=True)
            if args.open:
                webbrowser.open(url)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                print('已停止展馆')
