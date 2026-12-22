"""Run after changing app/: stamps file addresses so browsers never mix old and new files."""
import hashlib, pathlib, re
app = pathlib.Path(__file__).parent / 'app'
page = app / 'index.html'
def stamp(m):
    return f'"{m[1]}?v={hashlib.sha256((app / m[1]).read_bytes()).hexdigest()[:8]}"'
page.write_text(re.sub(r'"((?:style|parser|insights|app)\.(?:css|js))(?:\?v=\w+)?"', stamp, page.read_text()))
