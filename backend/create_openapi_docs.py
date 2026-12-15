import json
import sys
from pathlib import Path

from main import app

if __name__ == "__main__":
    output = Path(sys.argv[1] if len(sys.argv) > 1 else "openapi.json")
    output.write_text(json.dumps(app.openapi(), indent=2) + "\n")
