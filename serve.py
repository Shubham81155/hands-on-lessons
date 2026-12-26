"""Shows the lessons at http://localhost:8000, on this computer only. Run: python serve.py
Python's own `python -m http.server` turns connections away when a page asks for many files at once, and then slides fail to start."""
import functools, http.server, os, sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256        # the standard 5 is too few
    allow_reuse_address = False     # on Windows, two servers could otherwise share the port


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}   # Windows can have this one wrong

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')       # always show the latest version
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    here = os.path.dirname(os.path.abspath(__file__))
    try:
        server = Server(('127.0.0.1', port), functools.partial(Handler, directory=here))
    except OSError:
        sys.exit(f'Port {port} is already in use. Try: python serve.py {port + 1}')
    print(f'Open http://localhost:{port}   (Ctrl+C stops it)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
