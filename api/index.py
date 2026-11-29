# Entrada da função Python na Vercel: todo pedido que não é arquivo estático cai aqui (vercel.json)
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config.wsgi import application as app  # noqa: E402
