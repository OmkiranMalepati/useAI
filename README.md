# useAI

## Card spending breakdown (`app/`)

Choose a credit card statement PDF and get an interactive pie chart by category, an editable list of every charge, and a summary of where to cut.

- `parser.js` reads the PDF's text into transactions and checks them against the statement's printed totals.
- `insights.js` holds the category rules and the cut suggestions.
- `app.js`, `index.html`, `style.css` are the page. There is no build step; serve `app/` as static files.

The PDF is read in the browser and never uploaded. pdf.js loads from cdnjs. When the page runs on claude.ai, two optional buttons send data to Claude, only when pressed: one sends the names of unsorted shops, the other sends the statement's text with card numbers masked.

Scanned statements (pictures without text) are not supported.

After changing anything in `app/`, run `python3 stamp.py` so returning visitors get matching files.

### Tests

    pip install reportlab
    python3 tests/make_pdfs.py /tmp/pdfs
    node tests/e2e.js /tmp/pdfs        # needs playwright

The test statements are fictional layouts. No real bank statement has been tested.
