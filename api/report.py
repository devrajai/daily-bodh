"""Personal report endpoint.

Takes birth details, computes the chart, and writes the reading from those computed
facts. The Gemini key stays in the Vercel environment; it never reaches the browser.

Deployed as a Vercel Python function at /api/report.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
os.chdir(ROOT)          # the tool modules read docs/data/... relative to the repo root

from gen_report import facts_for, call, PROMPT, SECTIONS   # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _send(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        if not os.environ.get("GEMINI_API_KEY", "").strip():
            self._send(503, {"error": "no_key",
                             "message": "Report generation is not configured on this deployment."})
            return

        try:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            self._send(400, {"error": "bad_json"})
            return

        date = str(body.get("date", "")).strip()
        time = str(body.get("time", "")).strip()
        try:
            lat = float(body.get("lat"))
            lon = float(body.get("lon"))
            tz = int(body.get("tz", 330))
        except (TypeError, ValueError):
            self._send(400, {"error": "bad_coords"})
            return

        # Guard the inputs: a malformed date would otherwise raise deep inside the engine.
        if len(date) != 10 or date[4] != "-" or len(time) < 4:
            self._send(400, {"error": "bad_date",
                             "message": "Send date as YYYY-MM-DD and time as HH:MM."})
            return
        if not (-90 <= lat <= 90) or not (-180 <= lon <= 180):
            self._send(400, {"error": "bad_coords"})
            return

        try:
            facts, chart, rules, dasha = facts_for(date, time, lat, lon, tz)
        except SystemExit:
            self._send(400, {"error": "out_of_range",
                             "message": "That date is outside the ephemeris range (1930-2036)."})
            return
        except Exception as e:
            self._send(500, {"error": "chart_failed", "detail": str(e)[:200]})
            return

        sections = []
        for key, brief in SECTIONS:
            s = call(PROMPT.format(facts=facts, key=key, brief=brief))
            if isinstance(s, dict) and s.get("body") and len(s["body"]) >= 200:
                sections.append(s)

        if not sections:
            self._send(502, {"error": "generation_failed",
                             "message": "The model did not return a usable reading. Try again."})
            return

        self._send(200, {
            "birth": {"date": date, "time": time, "lat": lat, "lon": lon},
            "chart": {
                "ascendant": chart["ascendant"]["sign"],
                "ascendantNakshatra": chart["ascendant"]["nakshatra"],
                "moon": chart["planets"]["Moon"]["sign"],
                "moonNakshatra": chart["planets"]["Moon"]["nakshatra"],
                "moonPada": chart["planets"]["Moon"]["pada"],
                "yogakaraka": rules["yogakaraka"],
                "badhaka": rules["badhaka"]["planet"],
            },
            "facts": facts,
            "sections": sections,
        })
