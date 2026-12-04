import copy
import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from collect_ranking_sources import parse_fx, parse_cross_fx, apply_cross_rates, validate_record
from data_automation import UTC


def document(rows):
    return ('<Envelope xmlns="http://www.gesmes.org/xml/2002-08-01"><Cube xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">' + ''.join(
        f'<Cube time="{day}"><Cube currency="USD" rate="{rate}"/></Cube>' for day, rate in rows) + '</Cube></Envelope>').encode()


def fred(rows, header='observation_date,DEXTAUS'):
    return (header + '\n' + ''.join(f'{day},{value}\n' for day, value in rows)).encode()


class RankingSourcesTest(unittest.TestCase):
    def test_divergence_preserves_record_and_proof_while_another_series_advances(self):
        from collect_ranking_sources import main
        from test_monthly_automation import CONFIG, NOW, chart

        rejected = {**CONFIG, 'id': 'rejected', 'periodStart': '2025-12'}
        accepted = {**rejected, 'id': 'accepted'}
        prior = {**rejected, 'periodEnd': '2025-12', 'points': [['2025-12', 8]]}
        proof = {'responseSha256': 'retained-proof', 'rows': [{'date': '2025-12-31', 'value': 8}]}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / 'src/data/ranking-histories.json'
            proof_path = root / 'scripts/source-snapshots/ranking-histories.json'
            path.parent.mkdir(parents=True)
            proof_path.parent.mkdir(parents=True)
            path.write_text(json.dumps({'rejected': prior}))
            proof_path.write_text(json.dumps({'rejected': proof}))
            (root / 'scripts/ranking-sources.json').write_text(json.dumps({'series': [rejected, accepted]}))

            def collect(source, _):
                from refresh_monthly_history import collect_one
                return collect_one(source, NOW)

            def response(source, url, _):
                interval = '1mo' if 'interval=1mo' in url else '1d'
                body = chart(interval)
                result = body['chart']['result'][0]
                day = 1 if interval == '1mo' else 31
                result['timestamp'].insert(0, int(dt.datetime(2025, 12, day, 16, tzinfo=UTC).timestamp()))
                quotes = result['indicators']['quote'][0]['close']
                quotes.insert(0, 9)
                result['indicators']['adjclose'][0]['adjclose'].insert(0, 8)
                if interval == '1mo' and source['id'] == 'rejected':
                    quotes[-1] = 11
                return body, url

            with patch('collect_ranking_sources.ROOT', root), patch('collect_ranking_sources.collect_source', side_effect=collect), patch('refresh_monthly_history._monthly_yahoo_response', side_effect=response), patch('sys.argv', ['collector', '--apply', '--only', 'rejected', 'accepted']):
                with self.assertRaises(SystemExit) as failure:
                    main()
            self.assertEqual(failure.exception.code, 1)
            records = json.loads(path.read_text())
            proofs = json.loads(proof_path.read_text())
            self.assertEqual(records['rejected'], prior)
            self.assertEqual(proofs['rejected'], proof)
            self.assertEqual(records['accepted']['points'][-1], ['2026-01', 10])
            self.assertEqual(proofs['accepted']['rows'][-1]['date'], '2026-01-30')
            report = json.loads((proof_path.parent / 'ranking-collection-status.json').read_text())
            rejected_status = next(row for row in report['series'] if row['id'] == 'rejected')
            self.assertIn('Monthly close differs from final daily session: 2026-01', rejected_status['reason'])

    def test_january_requires_exact_december_session_and_preserves_previous_fx(self):
        from collect_annual_fx import month_end_reference_date
        from collect_ranking_sources import refresh_fx
        from unittest.mock import patch
        rows = []
        for year in range(1999, 2027):
            for month in range(1, 13):
                rows.append((month_end_reference_date(year, month), 1.2))
        now = dt.datetime(2027, 1, 1, 12, tzinfo=UTC)
        complete = document(rows)
        partial = document(rows[:-1] + [('2026-12-30', 1.2)])
        with self.assertRaisesRegex(ValueError, 'expected 2026-12-31, observed 2026-12-30'):
            parse_fx(partial, now)
        previous = {'months': {'2025-12': {'asOf': '2025-12-31', 'rates': {'USD': 1.175}}}}
        frozen = copy.deepcopy(previous)
        with patch('collect_ranking_sources.download', return_value=partial):
            retained, statuses = refresh_fx(previous, {}, now)
        self.assertEqual(retained, frozen)
        self.assertEqual(previous, frozen)
        self.assertEqual(statuses['ECB']['status'], 'failed')
        result = parse_fx(complete, now)
        self.assertEqual(result['months']['2026-12']['asOf'], '2026-12-31')
        self.assertNotIn('2027-01', result['months'])
        self.assertEqual(result, parse_fx(complete, now))

        # A retained December key alone must not suppress a scheduled retry.
        old = parse_fx(document(rows[:-1]), dt.datetime(2026, 12, 31, tzinfo=UTC))
        old['months']['2026-12'] = {'asOf': '2026-12-30', 'rates': {'EUR': 1, 'USD': 1.2}}
        old['derived'] = {'TWD': {'observations': {'2026-12': {'value': 38.4}}}}
        statuses = {'fxSources': {'ECB': {'status': 'validated'}}}
        with patch('collect_ranking_sources.download', return_value=complete) as fetch:
            renewed, reports = refresh_fx(old, statuses, now, retry=True)
        fetch.assert_called_once()
        self.assertEqual(renewed['months']['2026-12']['asOf'], '2026-12-31')
        self.assertEqual(reports['ECB']['status'], 'validated')
        with patch('collect_ranking_sources.download') as fetch:
            unchanged, _ = refresh_fx(renewed, {'fxSources': reports}, now, retry=True)
        fetch.assert_not_called()
        self.assertEqual(unchanged, renewed)

    def test_monthly_retry_rejects_nearby_fixing_until_the_last_target_session(self):
        from unittest.mock import patch
        from collect_annual_fx import month_end_reference_date
        from collect_ranking_sources import refresh_fx

        # Good Friday and the following weekend were TARGET closures.
        self.assertEqual(month_end_reference_date(2024, 3), '2024-03-28')
        self.assertEqual(month_end_reference_date(2001, 12), '2001-12-28')
        now = dt.datetime(1999, 3, 1, tzinfo=UTC)
        partial = document([('1999-01-29', 1.2), ('1999-02-25', 1.3)])
        complete = document([('1999-01-29', 1.2), ('1999-02-26', 1.35)])
        old = {'months': {'1999-02': {'asOf': '1999-02-25', 'rates': {'USD': 1.3}}},
               'derived': {'TWD': {'observations': {'1999-02': {'value': 42}}}}}
        expected = copy.deepcopy(old)
        status = {'fxSources': {'ECB': {'status': 'validated'}}}
        with patch('collect_ranking_sources.download', side_effect=[partial, complete]) as fetch:
            retained, failed = refresh_fx(old, status, now, retry=True)
            result, passed = refresh_fx(retained, {'fxSources': failed}, now, retry=True)
            unchanged, _ = refresh_fx(result, {'fxSources': passed}, now, retry=True)
        self.assertEqual(fetch.call_count, 2)
        self.assertEqual(retained, expected)
        self.assertEqual(old, expected)
        self.assertIn('expected 1999-02-26, observed 1999-02-25', failed['ECB']['reason'])
        self.assertEqual(result['months']['1999-02']['asOf'], '1999-02-26')
        self.assertEqual(unchanged, result)

    def test_cross_rate_uses_decimal_half_up_at_exact_ties(self):
        from collect_ranking_sources import cross_value
        self.assertEqual(cross_value(33.06, 1.3275), 43.8872)
        self.assertEqual(cross_value(29.03, 1.443), 41.8903)

    def test_cross_rate_uses_latest_common_day_and_keeps_provenance(self):
        now = dt.datetime(1999, 3, 3, tzinfo=UTC)
        ecb = document([('1999-01-28', 1.1), ('1999-01-29', 1.2), ('1999-02-25', 1.3), ('1999-02-26', 1.35), ('1999-03-01', 1.4)])
        # 29 January is a FRED holiday ('.'): the January rate uses the 28th; February uses the 26th.
        cross = parse_cross_fx(fred([('1999-01-28', 32.0), ('1999-01-29', '.'), ('1999-02-25', 33.0), ('1999-02-26', 33.5), ('1999-03-01', 34.0)]), ecb, now)
        self.assertEqual(cross['observations']['1999-01'], {'asOf': '1999-01-28', 'usdPerEur': 1.1, 'perUsd': 32.0, 'value': 35.2, 'ecbRates':{'EUR':1.0,'USD':1.1}})
        self.assertEqual(cross['observations']['1999-02']['asOf'], '1999-02-26')
        self.assertEqual(cross['observations']['1999-02']['value'], round(33.5 * 1.35, 4))
        self.assertNotIn('1999-03', cross['observations'])
        self.assertEqual(cross['sourceUrl'], 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXTAUS')
        self.assertEqual(len(cross['sha256']), 64)
        fx = apply_cross_rates(parse_fx(ecb, now), {'TWD': cross})
        self.assertEqual(fx['months']['1999-01']['rates']['TWD'], 35.2)
        self.assertEqual(fx['months']['1999-01']['rates']['USD'], 1.2, 'ECB month-end stays the final ECB day')
        self.assertEqual(fx['derived']['TWD']['observations']['1999-02']['value'], round(33.5 * 1.35, 4))

    def test_cross_rate_rejects_stale_missing_duplicate_and_foreign_documents(self):
        now = dt.datetime(1999, 3, 3, tzinfo=UTC)
        ecb = document([('1999-01-29', 1.2), ('1999-02-26', 1.35)])
        for rows, header in [([('1999-01-15', 32.0), ('1999-02-26', 33.5)], 'observation_date,DEXTAUS'),   # stale January
                             ([('1999-02-26', 33.5)], 'observation_date,DEXTAUS'),   # missing January
                             ([('1999-01-29', 32.0), ('1999-01-29', 32.1), ('1999-02-26', 33.5)], 'observation_date,DEXTAUS'),
                             ([('1999-01-29', 32.0), ('1999-02-26', 33.5)], 'observation_date,DEXJPUS'),
                             ([('1999-01-29', -1), ('1999-02-26', 33.5)], 'observation_date,DEXTAUS')]:
            with self.assertRaises(ValueError):
                parse_cross_fx(fred(rows, header), ecb, now)
        self.assertEqual(parse_cross_fx(fred([('1999-01-29', 32.0), ('1999-02-26', 33.5)], 'DATE,DEXTAUS'), ecb, now)['observations']['1999-02']['value'], round(33.5 * 1.35, 4))
        # Weekly H.10 publication: a month that ended less than eight days ago may still be absent.
        lagging = parse_cross_fx(fred([('1999-01-29', 32.0)]), ecb, dt.datetime(1999, 3, 3, tzinfo=UTC))
        self.assertEqual(list(lagging['observations']), ['1999-01'])
        with self.assertRaises(ValueError):
            parse_cross_fx(fred([('1999-01-29', 32.0)]), ecb, dt.datetime(1999, 3, 9, tzinfo=UTC))

    def test_ecb_exact_final_observation(self):
        fx = parse_fx(document([('1999-01-28', 1.1), ('1999-01-29', 1.2), ('1999-02-26', 1.3), ('1999-03-01', 1.4)]), dt.datetime(1999, 3, 3, tzinfo=UTC))
        self.assertEqual(list(fx['months']), ['1999-01', '1999-02'])
        self.assertEqual(fx['months']['1999-01']['rates'], {'EUR': 1.0, 'USD': 1.2})
        self.assertEqual(fx['months']['1999-02']['asOf'], '1999-02-26')

    def test_partial_recent_h10_month_waits_without_inventing_a_month_end_rate(self):
        ecb = document([('1999-01-29', 1.2), ('1999-02-18', 1.3), ('1999-02-26', 1.35)])
        partial = fred([('1999-01-29', 32), ('1999-02-18', 33)])
        waiting = parse_cross_fx(partial, ecb, dt.datetime(1999, 3, 3, tzinfo=UTC))
        self.assertEqual(list(waiting['observations']), ['1999-01'])
        self.assertEqual(waiting['observations']['1999-01']['value'], 38.4)
        self.assertEqual(waiting['pendingMonths'][0]['month'], '1999-02')
        self.assertNotIn('1999-02', waiting['observations'])
        with self.assertRaisesRegex(ValueError, 'Stale cross-rate'):
            parse_cross_fx(partial, ecb, dt.datetime(1999, 3, 9, tzinfo=UTC))
        recovered = parse_cross_fx(fred([('1999-01-29', 32), ('1999-02-26', 33)]), ecb, dt.datetime(1999, 3, 4, tzinfo=UTC))
        self.assertNotIn('pendingMonths', recovered)
        self.assertEqual(recovered['observations']['1999-01'], waiting['observations']['1999-01'])
        self.assertEqual(recovered['observations']['1999-02']['value'], 44.55)

    def test_weekly_release_wait_also_preserves_the_year_boundary(self):
        last_days = [(dt.date(1999, m+1, 1)-dt.timedelta(days=1)).isoformat() for m in range(1, 12)]
        ecb = document([(d, 1.2) for d in last_days]+[('1999-12-23', 1.25), ('1999-12-30', 1.3)])
        rows = [(d, 32) for d in last_days]+[('1999-12-23', 33)]
        result = parse_cross_fx(fred(rows), ecb, dt.datetime(2000, 1, 2, tzinfo=UTC))
        self.assertEqual(len(result['observations']), 11)
        self.assertEqual(result['pendingMonths'][0]['month'], '1999-12')
        with self.assertRaisesRegex(ValueError, 'Stale cross-rate'):
            parse_cross_fx(fred(rows), ecb, dt.datetime(2000, 1, 9, tzinfo=UTC))

    def test_late_december_cross_rate_waits_for_h10_to_cover_year_end(self):
        from collect_annual_fx import month_end_reference_date

        past = [month_end_reference_date(1999, month) for month in range(1, 12)]
        ecb = document([(day, 1.2) for day in past]
                       + [('1999-12-29', 1.25), ('1999-12-30', 1.3)])
        early = [(day, 32) for day in past] + [('1999-12-29', 33)]
        waiting = parse_cross_fx(fred(early), ecb, dt.datetime(2000, 1, 2, tzinfo=UTC))
        self.assertNotIn('1999-12', waiting['observations'])
        self.assertEqual(waiting['pendingMonths'][0]['latestAvailableAsOf'], '1999-12-29')
        with self.assertRaisesRegex(ValueError, 'has not reached the year-end boundary'):
            parse_cross_fx(fred(early), ecb, dt.datetime(2000, 1, 9, tzinfo=UTC))

        holiday = early + [('1999-12-30', '.'), ('2000-01-03', 34)]
        released = parse_cross_fx(fred(holiday), ecb, dt.datetime(2000, 1, 5, tzinfo=UTC))
        self.assertEqual(released['observations']['1999-12']['asOf'], '1999-12-29')
        self.assertEqual(released['observations']['1999-12']['value'], 41.25)
        self.assertNotIn('pendingMonths', released)

    def test_ecb_reject_missing_stale_duplicate_future_nonfinite(self):
        now = dt.datetime(1999, 3, 3, tzinfo=UTC)
        valid = [('1999-01-29', 1.2), ('1999-02-26', 1.3)]
        for rows in [valid[:1], [('1999-01-05', 1.2), valid[1]], valid + [valid[0]], valid + [('1999-03-04', 1.2)], [valid[0], ('1999-02-26', 'NaN')], [valid[0], ('1999-02-26', 0)]]:
            with self.subTest(rows=rows), self.assertRaises(Exception):
                parse_fx(document(rows), now)

    def test_history_identity_continuity_and_regression(self):
        record = {'currency': 'EUR', 'symbol': 'EXACT', 'parser': 'yahoo', 'field': 'adjclose', 'periodStart': '2020-01', 'periodEnd': '2020-03', 'points': [['2020-01', 100], ['2020-02', 110], ['2020-03', 120]]}
        validate_record(record, record)
        for mutate in [lambda x: x.update(currency='USD'), lambda x: x.update(points=[['2020-01', 100], ['2020-02', 100], ['2020-03', 100]]), lambda x: x['points'].pop(1), lambda x: x['points'][1].__setitem__(1, 0), lambda x: x.update(periodStart='2020-02', points=x['points'][1:])]:
            changed = copy.deepcopy(record)
            mutate(changed)
            with self.assertRaises(Exception):
                validate_record(changed, record)


if __name__ == '__main__':
    unittest.main()

class RankingRetryTest(unittest.TestCase):
    def test_recent_partial_release_cannot_erase_a_previously_qualified_month(self):
        from unittest.mock import patch
        from collect_ranking_sources import refresh_fx, ECB
        old_time = dt.datetime(1999, 3, 1, tzinfo=UTC)
        now = dt.datetime(1999, 3, 3, tzinfo=UTC)
        ecb = document([('1999-01-29', 1.2), ('1999-02-18', 1.3), ('1999-02-26', 1.35)])
        old = apply_cross_rates(parse_fx(ecb, old_time), {'TWD':parse_cross_fx(
            fred([('1999-01-29', 32), ('1999-02-26', 33)]), ecb, old_time)})
        original = copy.deepcopy(old['derived'])
        def fetch(url, **kwargs):
            return ecb if url == ECB else fred([('1999-01-29', 32), ('1999-02-18', 33)])
        with patch('collect_ranking_sources.download', side_effect=fetch):
            result, reports = refresh_fx(old, {'fxSources':{'TWD':{'status':'failed'}}}, now, retry=True)
        self.assertEqual(reports['TWD']['status'], 'failed')
        self.assertIn('coverage would regress', reports['TWD']['reason'])
        self.assertEqual(result['derived'], original)
        self.assertEqual(result['derived']['TWD']['checkedAt'], '1999-03-01')
        self.assertEqual(result['months']['1999-02']['rates']['TWD'], 44.55)

    def test_cross_retry_is_independent_and_failure_preserves_original_dates(self):
        from unittest.mock import patch
        from collect_ranking_sources import refresh_fx, ECB
        now = dt.datetime(1999, 3, 12, tzinfo=UTC)
        ecb = document([('1999-01-29', 1.2), ('1999-02-26', 1.35)])
        old = parse_fx(ecb, dt.datetime(1999, 3, 3, tzinfo=UTC))
        previous = {'fxFailed': False, 'crossFxFailed': True}
        def fetch(url, **kwargs):
            return ecb if url == ECB else fred([('1999-01-29', 32), ('1999-02-26', 33)])
        with patch('collect_ranking_sources.download', side_effect=fetch) as download:
            new, report = refresh_fx(old, previous, now, retry=True)
        self.assertEqual(download.call_count, 2)
        self.assertEqual(report['TWD']['status'], 'validated')
        self.assertEqual(new['months']['1999-02']['rates']['TWD'], 44.55)
        original = copy.deepcopy(new)
        def broken(url, **kwargs):
            if url == ECB: return ecb
            raise TimeoutError('TWD timeout')
        with patch('collect_ranking_sources.download', side_effect=broken):
            failed, report = refresh_fx(new, {'fxSources':report}, now)
        self.assertEqual(failed['derived'], original['derived'])
        self.assertEqual(report['TWD']['status'], 'failed')
        with patch('collect_ranking_sources.download') as download:
            _, skipped = refresh_fx(failed, {'fxSources':report}, now, selected=False)
        download.assert_not_called()
        self.assertEqual(skipped['TWD']['status'], 'failed')
