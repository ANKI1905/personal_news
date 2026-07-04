import http.server
import socketserver
import json
import subprocess
import os

PORT = 8081
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class AgentHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = http.server.SimpleHTTPRequestHandler.extensions_map.copy()
    extensions_map.update({
        '.css': 'text/css',
        '.js': 'application/javascript',
        '.json': 'application/json',
        '.html': 'text/html'
    })

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_POST(self):
        if self.path == '/api/refresh_news':
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            
            includes = ""
            try:
                data = json.loads(post_data.decode('utf-8'))
                includes = data.get('includes', '')
            except:
                pass
                
            print(f"Triggering background agent... Includes: {includes}")
            
            # Run the agent script
            agent_path = os.path.join(DIRECTORY, "agent.py")
            try:
                result = subprocess.run(
                    ["python", agent_path, includes], 
                    capture_output=True, text=True, check=True
                )
                print(result.stdout)
                response = {"status": "success", "message": "Agent finished"}
                status_code = 200
            except subprocess.CalledProcessError as e:
                print("Error running agent:", e.stderr)
                response = {"status": "error", "message": e.stderr}
                status_code = 500
                
            self.send_response(status_code)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())
        else:
            self.send_response(404)
            self.end_headers()
            
    def do_OPTIONS(self):
        if self.path == '/api/refresh_news':
            self.send_response(200)
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.end_headers()
        else:
            super().do_OPTIONS()

if __name__ == '__main__':
    # Initial run of agent to populate JSON on startup if it doesn't exist
    if not os.path.exists(os.path.join(DIRECTORY, "news_data.json")):
        print("Initial agent run to populate news data...")
        subprocess.run(["python", os.path.join(DIRECTORY, "agent.py")])

    with socketserver.TCPServer(("", PORT), AgentHandler) as httpd:
        print(f"Serving at http://localhost:{PORT}")
        print("Backend agent ready.")
        httpd.serve_forever()
