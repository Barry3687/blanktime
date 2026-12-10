"""Local-only preview with external resources blocked for offline regression QA."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import io
from functools import partial

class OfflineHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir(): path = path / 'index.html'
        if path.is_file() and path.suffix == '.html':
            body = path.read_bytes().replace(b'<head>', b'<head><script>window.BlanktimeOfflinePreview=true;</script>', 1)
            self.send_response(200)
            self.send_header('Content-type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            return io.BytesIO(body)
        return super().send_head()

    def end_headers(self):
        self.send_header('Content-Security-Policy', "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'; object-src 'self' blob:; frame-src 'self' blob:")
        super().end_headers()

if __name__ == '__main__':
    # Windows refuses connections past the listen backlog (default 5); a page loading dozens of assets at once then loses random files.
    ThreadingHTTPServer.request_queue_size = 128
    root = Path(__file__).resolve().parents[1]
    print('Offline-resource QA: http://127.0.0.1:8766/ (external resources blocked)', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8766), partial(OfflineHandler, directory=str(root))).serve_forever()
