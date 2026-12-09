import subprocess, os
try:
    from PIL import Image
    print("PIL OK")
except ImportError:
    print("NO PIL")
