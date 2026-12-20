import hashlib
import json
import unittest

from patrimoine_sec import check_form, check_quote, review, latest


FORM = b'''<ownershipDocument><documentType>4</documentType>
<issuer><issuerTradingSymbol>TEST</issuerTradingSymbol></issuer>
<reportingOwner><rptOwnerName>FICTIF</rptOwnerName><rptOwnerCik>1</rptOwnerCik></reportingOwner>
<nonDerivativeTable><nonDerivativeTransaction>
<securityTitle><value>Common Stock</value></securityTitle>
<transactionDate><value>2025-08-01</value></transactionDate>
<transactionShares><value>45</value></transactionShares>
<sharesOwnedFollowingTransaction><value>3</value></sharesOwnedFollowingTransaction>
<directOrIndirectOwnership><value>D</value></directOrIndirectOwnership>
</nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>'''
QUOTE = b'<html>Morgan Stanley The closing level of the TEST Stock on August 1, 2025 was $1,158.60.</html>'
ENTRY = dict(id='TEST', date='2025-08-01', quantity=3, priceCents=115860, currency='USD',
             form=dict(url='form', owner='FICTIF', cik='1', row=1, volume=45, balance=3, direction='D',
                       sha256=hashlib.sha256(FORM).hexdigest()),
             quote=dict(url='quote', sha256=hashlib.sha256(QUOTE).hexdigest()))


class Sec(unittest.TestCase):
    def test_transaction_not_balance(self):
        self.assertTrue(check_form(ENTRY, FORM))
        self.assertFalse(check_form({**ENTRY, 'quantity':45}, FORM))
        self.assertFalse(check_form(ENTRY, FORM.replace(b'>45<', b'>3<')))

    def test_index(self):
        entry = {'form':{'cik':'0000000001','published':'2025-08-03'}}
        row = dict(form=['4','4','4/A'],filingDate=['2025-09-10']*3,
                   accessionNumber=['0000000001-25-000001']*3)
        data = dict(cik=1,filings={'recent':row})
        def fetch(_):
            return b'application/json', json.dumps(data).encode()
        self.assertEqual(latest(entry,fetch), latest(entry,fetch))
        self.assertEqual(set(latest(entry,fetch)), {'4','4/A'})
        data['cik'] = 2
        with self.assertRaises(ValueError):
            latest(entry,fetch)

    def test_scope(self):
        for old, new in [(b'>4<', b'>5<'), (b'TEST', b'OTHER'), (b'FICTIF', b'HOMONYME'),
                         (b'>1<', b'>2<'), (b'08-01', b'08-02'), (b'>D<', b'>I<'), (b'>3<', b'>4<')]:
            self.assertFalse(check_form(ENTRY, FORM.replace(old, new)))
        for old, new in [(b'TEST', b'OTHER'), (b'August', b'March'), (b'158', b'157')]:
            self.assertFalse(check_quote(ENTRY, QUOTE.replace(old, new)))

    def test_review(self):
        def normal(key):
            return (b'text/xml', FORM) if key == 'form' else (b'text/html', QUOTE)

        def offline(_):
            raise TimeoutError()

        for _ in range(2):
            self.assertEqual(review([ENTRY], normal), {})
        self.assertEqual(len(review([ENTRY], offline)), 2)
        for response in [(b'text/xml', b''), (b'text/html', FORM), (b'text/xml', b'<html/>'),
                         (b'text/xml', FORM+b' '), (b'text/xml', b'<broken')]:
            self.assertEqual(list(review([ENTRY, ENTRY], lambda k: response if k=='form' else normal(k))),
                             ['TEST/form'])
        self.assertEqual(review([ENTRY], normal), {})


if __name__ == '__main__':
    unittest.main()
