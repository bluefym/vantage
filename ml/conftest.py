# Makes `import ml.service...` work when pytest runs from ml/.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
