"""Writes fictional statements in several bank layouts, with the expected answers."""
import json, sys, os
from reportlab.pdfgen import canvas
from reportlab.lib.pdfencrypt import StandardEncryption
out = sys.argv[1]; os.makedirs(out, exist_ok=True); want = {}

def pdf(name, rows, expect, password=None):
    c = canvas.Canvas(f"{out}/{name}.pdf", pagesize=(612, 792), encrypt=StandardEncryption(password) if password else None)
    y = 750
    for r in rows:
        if r == 'PAGE' or y < 50:
            c.showPage(); y = 750
            if r == 'PAGE': continue
        c.setFont('Helvetica', 9)
        for x, s in r:
            (c.drawRightString if x < 0 else c.drawString)(abs(x), y, s)
        y -= 14
    c.save(); want[name] = expect

# US: MM/DD, no year, crosses New Year, sections, long multi-page list
many = [('12/%02d' % d, 'STARBUCKS STORE %05d SEATTLE WA' % d, '6.%02d' % d) for d in range(10, 31)] * 3
spent = round(sum(float(a) for *_, a in many) + 1234.56 + 60.10 + 19.99, 2)
pdf('us', [[(50, 'Opening/Closing Date 12/10/25 - 01/09/26')], [(50, 'Previous Balance'), (-300, '$500.00')], [(50, 'Payment, Credits'), (-300, '-$520.00')],
  [(50, 'Purchases'), (-300, f'+${spent:,.2f}')], [(50, 'New Balance'), (-300, f'${500-520+spent+39+12.34:,.2f}')], [(50, 'Payment Due Date'), (200, '02/06/26')], [(50, 'Total Credit Limit $10,000.00')],
  [(50, 'Date of Transaction'), (150, 'Merchant Name or Transaction Description'), (-560, '$ Amount')], [(50, 'PAYMENTS AND OTHER CREDITS')],
  [(50, '01/02'), (150, 'Payment Thank You-Mobile'), (-560, '-500.00')], [(50, '01/03'), (150, 'AMAZON MKTPLACE PMTS'), (-560, '-20.00')], [(50, 'PURCHASE')],
  *[[(50, d), (150, m), (-560, a)] for d, m, a in many], [(50, '01/04'), (150, 'DELTA AIR LINES 800-221-1212 GA'), (-560, '1,234.56')], [(50, '01/05'), (150, 'TOTAL WINE & MORE'), (-560, '60.10')], [(50, '01/06'), (150, 'NETFLIX.COM'), (-560, '19.99')],
  [(50, 'FEES CHARGED')], [(50, '01/07'), (150, 'LATE FEE'), (-560, '39.00')], [(50, 'INTEREST CHARGED')], [(50, '01/09'), (150, 'PURCHASE INTEREST CHARGE'), (-560, '12.34')], [(50, 'TOTAL FEES FOR THIS PERIOD'), (-560, '$39.00')]],
  dict(n=70, spent=round(spent + 39 + 12.34, 2), cur='USD', ok=True, first='2025-12-10', last='2026-01-09', payments=1))

# India: password, times, Cr suffix, lakh grouping, reward points
pdf('india', [[(50, 'Statement Date: 15/12/2026')], [(50, 'Date'), (150, 'Transaction Description'), (-440, 'Reward Points'), (-560, 'Amount (in Rs.)')],
  [(50, '16/11/2026 14:22:10'), (150, 'SWIGGY BANGALORE'), (-440, '12'), (-560, '612.00')], [(50, '18/11/2026 09:12:44'), (150, 'MAKEMYTRIP INDIA PVT LTD'), (-440, '2466'), (-560, '1,23,456.78')],
  [(50, '20/11/2026'), (150, 'NEFT PAYMENT RECEIVED'), (-560, '50,000.00 Cr')], [(50, '05/12/2026 21:01:09'), (150, 'BLINKIT GURGAON'), (-440, '20'), (-560, '1,045.50')], [(50, '10/12/2026'), (150, 'IGST-CI@18%'), (-560, '90.00')], [(50, 'Total Dues'), (-560, '75,204.28')]],
  dict(n=5, spent=125204.28, cur='INR', ok=None, first='2026-11-16', last='2026-12-10', payments=1), password='test1234')

# UK: two DD Mon dates, CR suffix, description wrapped above its amount
pdf('uk', [[(50, 'Statement date 14 December 2026')], [(50, 'Previous balance'), (-300, '£200.00')], [(50, 'Date'), (110, 'Posted'), (170, 'Details'), (-560, 'Amount (£)')],
  [(50, '16 Nov'), (110, '17 Nov'), (170, 'TESCO STORES 2934 LONDON'), (-560, '45.20')], [(50, '19 Nov'), (110, '20 Nov'), (170, 'TRAINLINE.COM')], [(170, 'EDINBURGH'), (-560, '88.40')],
  [(50, '22 Nov'), (110, '22 Nov'), (170, 'PAYMENT RECEIVED - THANK YOU'), (-560, '200.00CR')], [(50, '01 Dec'), (110, '02 Dec'), (170, 'ARGOS REFUND'), (-560, '15.00CR')], [(50, 'New balance'), (-300, '£118.60')]],
  dict(n=4, spent=133.60, cur='GBP', ok=True, first='2026-11-16', last='2026-12-01', payments=1))

# Germany: dots, decimal commas, trailing minus
pdf('euro', [[(50, 'Abrechnung vom 12.12.2026 in EUR')], [(50, '03.12.26'), (110, '04.12.26'), (170, 'REWE SAGT DANKE BERLIN'), (-560, '1.054,30')], [(50, '05.12.26'), (110, '06.12.26'), (170, 'LUFTHANSA AG'), (-560, '210,00')], [(50, '07.12.26'), (110, '08.12.26'), (170, 'ZALANDO GUTSCHRIFT'), (-560, '30,00-')]],
  dict(n=3, spent=1264.30, cur='EUR', ok=None, first='2026-12-03', last='2026-12-07', payments=0))

# Debit / credit / running balance columns
pdf('columns', [[(50, 'Date'), (130, 'Description'), (-380, 'Debit'), (-470, 'Credit'), (-560, 'Balance')], [(50, '2026-12-01'), (130, 'SHELL OIL 57442'), (-380, '40.00'), (-560, '$140.00')], [(50, '2026-12-02'), (130, 'ONLINE PAYMENT'), (-470, '100.00'), (-560, '$40.00')], [(50, '2026-12-03'), (130, 'WALMART SUPERCENTER'), (-380, '75.25'), (-560, '$115.25')]],
  dict(n=3, spent=115.25, cur='USD', ok=None, first='2026-12-01', last='2026-12-03', payments=1))

# Side panel to the right of the list, foreign amount in the row, purchases negative
pdf('panel', [[(50, 'Dec 1, 2026'), (130, 'HOTEL PARIS EUR 100.00'), (-400, '-$108.20'), (430, 'New balance'), (-590, '$900.00')], [(50, 'Dec 2, 2026'), (130, 'SPOTIFY USA'), (-400, '-$11.99'), (430, 'Minimum due'), (-590, '$35.00')], [(50, 'Dec 3, 2026'), (130, 'TARGET 0012'), (-400, '-$50.00')], [(50, 'Dec 4, 2026'), (130, 'AUTOPAY PAYMENT'), (-400, '$300.00')]],
  dict(n=4, spent=170.19, cur='USD', ok=None, first='2026-12-01', last='2026-12-04', payments=1))

pdf('mismatch', [[(50, 'Total purchases $99.00')], [(50, '12/01/2026'), (130, 'TARGET 0012'), (-400, '$50.00')]], dict(n=1, spent=50, cur='USD', ok=False, first='2026-12-01', last='2026-12-01', payments=0))
pdf('letter', [[(50, 'Dear customer, thank you for banking with us. This letter has no transactions in it, only words that go on for a while.')]], None)
pdf('scan', [[(50, ' ')]], None)
json.dump(want, open(f'{out}/want.json', 'w'))
