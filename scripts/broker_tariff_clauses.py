"""Reviewed excerpts supplementary to the numeric parsers. Never infer from silence."""
from datetime import date, timedelta
from functools import lru_cache
import json
from pathlib import Path
from bs4 import BeautifulSoup
from broker_tariff_facts import clean, digest

RULES = json.loads(Path(__file__).with_suffix('.json').read_text())


def renew_clauses(brokers, today, fetch, sources, validated):
    errors = {}
    day = date.fromisoformat(today)

    @lru_cache(maxsize=None)
    def pages(url):
        doc = fetch(url)
        return doc, [clean(page) for page in doc.split('\f')]

    for broker, rules in RULES.items():
        if broker not in brokers:
            continue
        grid = brokers[broker]
        facts = grid.setdefault('facts', {})
        for key, rule in rules.items():
            received = False
            try:
                if 'url' not in rule and broker not in validated:
                    raise OSError('Grille non renouvelée')
                doc, texts = pages(rule.get('url', sources[broker]))
                received = True
                parent = grid if 'url' not in rule else None
                if key == 'programmed':
                    parent = facts.get('plan', {})
                if key == 'etfScope':
                    parent = grid.get('fields', {}).get('offerAmundi', {})
                if parent is not None:
                    # Saxo's promotion parser hashes the visible HTML text.
                    source = BeautifulSoup(doc, 'html.parser').get_text(' ', strip=True).replace('\xa0',' ') if key == 'etfScope' else doc
                    if (parent.get('checkedAt') != today or parent.get('suspended')
                            or doc.source_url != parent.get('sourceUrl') or digest(source) != parent.get('sha256')):
                        raise ValueError('Document principal différent ou non validé')
                elif doc.source_url != rule['url']:
                    raise ValueError('Redirection de la publication à examiner')
                clause = rule['clause']
                if sum(t.count(clause) for t in texts) != rule.get('copies', 1):
                    raise ValueError('Extrait absent, modifié ou ambigu')
                page = next(i for i, t in enumerate(texts, 1) if clause in t)
                record = dict(checkedAt=today, reviewBy=(day + timedelta(days=5)).isoformat(),
                              sourceUrl=doc.source_url, sha256=digest(doc), clauseSha256=digest(clause),
                              statement=clause, scope=rule['scope'], page=page if len(texts)>1 else None,
                              method='Extrait exact avec contrôle du nombre de correspondances',
                              values=rule['values'], covers=rule['covers'])
                for field in ('asOf', 'start', 'until'):
                    if (parent or {}).get(field):
                        record[field] = parent[field]
                if record.get('asOf', today) > today:
                    raise ValueError('Édition future')
                facts[key] = record
            except Exception as exc:
                errors[broker+'.'+key] = str(exc)[:240]
                if received and key in facts:
                    facts[key]['suspended'] = str(exc)[:240]
        if broker == 'caidf' and 'foreign' in facts:
            access = facts.get('wallStreet', {})
            if access.get('checkedAt') != today or access.get('suspended'):
                facts['foreign']['suspended'] = 'Accès aux places américaines à confirmer'
                errors['caidf.foreign'] = facts['foreign']['suspended']
    return errors
