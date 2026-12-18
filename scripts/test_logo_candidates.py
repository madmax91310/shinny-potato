"""Simulated candidate data only. Do not edit the live positions."""
import copy
import unittest
from refresh_index_sources import screen_logo_candidates, merge_records


class CandidateTest(unittest.TestCase):
    def test_retention_and_recovery(self):
        names = ['PRAXIS PRECISION MEDICINES I', 'KRYSTAL BIOTECH INC',
                 'CARETRUST REIT INC', 'TG THERAPEUTICS INC', 'RYMAN HOSPITALITY PROP']
        codes = ['US74006W2070', 'US5011471027', 'US14174T1079', 'US88322Q1085', 'US78377T1079']
        facts = dict(asOf='2026-12-18', holdings=[[name, 5-i] for i, name in enumerate(names)],
                     source=dict(url='https://www.amundietf.fr/mapi/ProductAPI/getProductsData',
                                 productId='LU1681038672', checkedAt='2026-12-18', sha256='a'*64),
                     holdingSecurities=[dict(name=n, weightPct=5-i, isin=codes[i]) for i,n in enumerate(names)])
        key = 'russell-2000'
        previous = {key: {'facts': {'asOf': '2026-12-17'}}}
        observation = dict(id=key, facts=facts, errors=[])
        broken = copy.deepcopy(observation)
        for i in (0, 3):
            broken['facts']['holdingSecurities'][i]['isin'] = 'DE0008404005'
        self.assertTrue(screen_logo_candidates([broken]))
        for rank in [1, 4]:
            self.assertIn('rang ' + str(rank), broken['errors'][0]['reason'])
        self.assertEqual(merge_records(previous, [broken]), previous)
        self.assertFalse(screen_logo_candidates([observation]))
        self.assertEqual(merge_records(previous, [observation])[key]['facts'], facts)
