"""Veille locale des seules métadonnées HATVP, sans télécharger les déclarations."""
import fcntl
import hashlib
import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

DATASET = '5979b06088ee380e9896013c'
URL = f'https://www.data.gouv.fr/api/1/datasets/{DATASET}/'
RESOURCE = '247995fb-3b98-48fd-95a4-2607c8a1de74'


def fetch():
    result = subprocess.run([
        'curl', '-s', '--retry', '1', '--retry-max-time', '20', '--max-time', '10',
        '--max-filesize', '1000000', '-w', '%{http_code}', URL
    ], capture_output=True, timeout=32, check=True).stdout
    status = int(result[-3:])
    if status in (401, 403, 404, 410, 451):
        return None
    if status != 200:
        raise ValueError()
    return json.loads(result[:-3])


def qualify(data):
    if data is None:
        return None
    if data['id'] != DATASET or data['organization']['id'] != '53ae7fb2a3a729709f56d4f0':
        raise ValueError()
    if data['license'] != 'fr-lo' or data['access_type'] != 'open' or data.get('archived'):
        return None
    matches = [r for r in data['resources'] if r['id'] == RESOURCE]
    if not matches:
        return None
    if len(matches) != 1:
        raise ValueError()
    r = matches[0]
    if r['url'] != 'http://www.hatvp.fr/livraison/merge/declarations.xml':
        return None
    version = datetime.fromisoformat(r['last_modified']).isoformat()
    raw = json.dumps([version, r.get('checksum'), data['description']], sort_keys=True)
    return dict(organisme='HATVP', url=URL, resource=RESOURCE, licence='fr-lo',
                version=version, sha256=hashlib.sha256(raw.encode()).hexdigest())


def probe_xml():
    # Aucune déclaration dans le cache. Une réponse HTML ne valide pas le fichier.
    result = subprocess.run([
        'curl', '-sI', '--max-time', '10', '-o', os.devnull, '-w', '%{http_code} %{content_type}',
        'https://www.hatvp.fr/livraison/merge/declarations.xml'
    ], capture_output=True, timeout=12, check=True).stdout.lower()
    if result[:3] in (b'401', b'403', b'404', b'410', b'451'):
        return 'retrait ou restriction'
    return 'à qualifier' if result.startswith(b'200 ') and b'xml' in result else 'XML indisponible'


def update(directory, request=fetch, probe=probe_xml):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = directory / 'hatvp.json'
    with (directory / 'lock').open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        try:
            old = json.loads(path.read_text())
            if not isinstance(old, dict):
                old = {}
        except (OSError, ValueError):
            old = {}
        previous = old.get('metadata')
        try:
            current = qualify(request())
            availability = probe() if current else 'retrait ou restriction'
            if availability == 'retrait ou restriction':
                new = {'status': 'retrait ou restriction'}
            elif previous and previous.get('sha256') == current['sha256']:
                new = dict(metadata={**current, 'collecte': previous['collecte']},
                           status=old.get('review','à qualifier'), review=old.get('review','à qualifier'))
            else:
                status = 'version ou rectification à examiner' if previous else 'à qualifier'
                current['collecte'] = datetime.now(timezone.utc).isoformat()
                new = dict(metadata=current, status=status, review=status)
            if availability == 'XML indisponible':
                new['status'] = availability
        except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError):
            new = {**old, 'status': 'panne ou incohérence'}
        # Indexer une pièce par version, même lorsqu’une panne masque la révision.
        # L’état décrit le catalogue public, jamais la fraîcheur d’un bilan.
        metadata = new.get('metadata')
        if isinstance(metadata, dict) and 'sha256' in metadata:
            new['a_verifier'] = {metadata['sha256']: {
                'version': metadata.get('version'), 'motif': new.get('review','à qualifier'),
                'disponibilite': new['status']}}
        else:
            new['a_verifier'] = {}
        new['export'] = False
        if new != old:
            with TemporaryDirectory(dir=directory) as tmp:
                candidate = Path(tmp) / 'new.json'
                candidate.write_text(json.dumps(new, ensure_ascii=False, indent=2)+'\n')
                if json.loads(candidate.read_text()) != new:
                    raise ValueError()
                candidate.replace(path)
        return new


if __name__ == '__main__':
    cache = Path(os.environ.get('PATRIMOINE_CACHE', Path.home()/'.cache/ep-libre/patrimoine'))
    state = update(cache)
    print(state['status'])
    if state['status'] in ('panne ou incohérence', 'XML indisponible', 'retrait ou restriction'):
        raise SystemExit(1)
