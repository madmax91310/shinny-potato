"""Offline recovery with exact archived iBonds responses and bounded transports."""
import copy
import datetime as dt
import gzip
import json
import unittest
from unittest.mock import patch, Mock
from urllib.error import HTTPError

import collect_qualified_exposures as collector
from collect_vanguard_etf import fetch_query
from data_automation import get_json, get_text
from test_ibonds_country_recovery import BODY, CONFIG, NOW, ROOT


class Outages(unittest.TestCase):
    def test_issuer_units_and_recovery(self):
        def points(body):
            return body['componentsByNameMap']['fundamentalsAndRisk']['containersByNameMap']['default']['dataPointsByNameMap']
        configs = json.loads((ROOT/'scripts/qualified-exposure-sources.json').read_text())['instruments']
        other = next(r for r in configs if r['isin'] == 'IE000SNLFDR7')
        raw = gzip.decompress((ROOT/'scripts/fixtures/ishares-stale-country-20261123/IE000SNLFDR7.json.gz').read_bytes())
        for cfg, source, clock in [(CONFIG, BODY, NOW), (other, json.loads(raw), NOW + dt.timedelta(days=7))]:
            body = copy.deepcopy(source)
            fields = points(body)
            def run(prior):
                with patch.object(collector, 'get_text', return_value=json.dumps(body)):
                    item = collector.collect_one(cfg, clock)
                collector.qualify_yield_update(item, prior, cfg)
                return item
            # Synthetic observations for the parser only. No writes or issuer calls.
            sample = dict(points(BODY)['yieldToWorst'], unit='%')
            fields.pop('yieldToWorst', None)
            fields['fxHedgedYield'] = dict(sample, value=99)
            first = run(None)
            self.assertTrue(first['yieldToWorstUnavailable'])
            self.assertNotIn('yieldToWorst', first['metrics'])
            fields['yieldToWorst'] = sample
            original = run(first)
            old = original['metrics']['yieldToWorst']
            for change in [dict(unit='bps'), dict(formattedValue='3.76 USD'),
                           dict(formattedValue='8.64%'), dict(infoBubble='Hedged'),
                           dict(asOfDate=20261112), dict(value=4, formattedValue='4.00%')]:
                with self.subTest(isin=cfg['isin'], change=change):
                    fields['yieldToWorst'] = dict(sample, **change)
                    refused = run(original)
                    self.assertTrue(refused.get('yieldToWorstUnavailable'))
                    self.assertEqual(refused['metrics'], original['metrics'])
                    self.assertEqual(refused['countries'], original['countries'])
            fields.pop('yieldToWorst')
            prior = {'metrics': {'yieldToWorst': old}}  # only this field is under replay
            for day in range(31):
                item = {'checkedAt': (clock + dt.timedelta(days=day)).isoformat(), 'metrics': {}}
                collector.qualify_yield_update(item, prior, cfg)
                self.assertEqual(item['metrics']['yieldToWorst'], old)
                self.assertTrue(item['yieldToWorstUnavailable'])
                prior = item
            # The next qualified proof must have its own observation clock.
            next_date = (clock + dt.timedelta(days=31)).date().isoformat()
            new = dict(old, checkedAt=next_date, asOf=next_date)
            recovered = {'metrics': {'yieldToWorst': new}}
            collector.qualify_yield_update(recovered, prior, cfg)
            self.assertFalse(recovered.get('yieldToWorstUnavailable'))
            self.assertEqual(recovered['metrics']['yieldToWorst']['checkedAt'], next_date)
            self.assertNotEqual(old['checkedAt'], next_date)

    def test_throttle_and_terminal_errors(self):
        for code, header, delays in [(403, '', []), (429, '120', []), (503, '120', []),
                                      (429, '5', [5, 5]), (502, '', [1, 2])]:
            for transport in ['json', 'text', 'vanguard']:
                with self.subTest(code=code, transport=transport):
                    url = 'https://issuer.test/data'
                    op = Mock(side_effect=HTTPError(url, code, '', {'Retry-After': header}, None))
                    waits = []
                    with patch('urllib.request.urlopen', op), patch('time.sleep', waits.append), self.assertRaises(HTTPError):
                        if transport == 'json':
                            get_json(url, opener=op, sleep=waits.append)
                        elif transport == 'text':
                            get_text(url, ['application/json'], opener=op, sleep=waits.append)
                        else:
                            fetch_query('', {}, '')
                    self.assertEqual(op.call_count, 1 + len(delays))
                    self.assertEqual(waits, delays)
