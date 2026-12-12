"""Read-only supplement to the scheduled reliability monitor. No issue or alert."""
import datetime as dt
import collections
import html
import json
from pathlib import Path
import subprocess
from financial_candidates import SCOPE, git

UTC = dt.timezone.utc


def deadlines(context, levels, now):
    # The existing review calendar already encodes issuer publication periods.
    rows = {}
    for item in context.get('entities', []):
        if item.get('dueAt'):
            rows[item['id']] = (item['dueAt'], item.get('name') or item['id'])
    for key, item in levels.items():
        if len(item.get('asOf','')) == 10 and isinstance(item.get('maxAgeDays'), int):
            end = dt.date.fromisoformat(item['asOf']) + dt.timedelta(days=item['maxAgeDays'])
            rows['level:'+key] = (end.isoformat(), key)
    groups = [[] for _ in range(4)]
    for key,(stamp,label) in rows.items():
        due = dt.datetime.fromisoformat(stamp.replace('Z','+00:00'))
        if due.tzinfo is None:
            due = due.replace(tzinfo=UTC)
        hours = (due-now).total_seconds()/3600
        if hours <= 336:
            group = 0 if hours < 0 else 1 if hours <= 48 else 2 if hours <= 168 else 3
            groups[group].append((due, label, key))
    return [sorted(group) for group in groups]


def compare(staged, current, public):
    if current != staged:
        return 'Capture différente de master, vérifier la chronologie'
    if not public:
        return 'Publication non vérifiable'
    return 'Publié' if public == current else 'Enregistré, publication différente'


def checkpoints(manifest):
    prefix = 'refs/heads/finance-candidates/'
    refs = {ref[len(prefix):]: sha for sha, ref in
            (line.split() for line in git('ls-remote','--heads','origin',prefix+'*').splitlines())
            if ref.startswith(prefix) and ref[len(prefix):] in SCOPE}
    if not refs:
        return ['Aucune capture visible. Vérifier l’activation ou le premier cycle.']
    # Tree IDs suffice. Never download financial bodies or execute candidate files.
    git('fetch','--no-tags','--depth=1','--no-write-fetch-head','--filter=blob:none',
        'origin',*(prefix+lane for lane in refs))
    rows = []
    for lane,sha in refs.items():
        snapshots = {}
        for line in git('ls-tree','-r',sha,'--','src/data').splitlines():
            meta,path = line.split('\t',1)
            snapshots[path] = meta.split()[2]
        for name in SCOPE[lane]:
            path = 'src/data/'+name+'.json'
            if path not in snapshots:
                continue
            current = git('rev-parse','HEAD:'+path)
            status = compare(snapshots[path], current, (manifest or {}).get('files',{}).get(path))
            if status != 'Publié':
                rows.append(f'{status} · {lane} · {name} · {sha[:12]}')
    return rows or ['Aucun écart identifié dans les derniers registres capturés.']


def write_summary(state, context, manifest, now, output):
    levels = {}
    for name in ('anniversary-levels','non-bond-levels'):
        levels.update(json.loads(Path('src/data/'+name+'.json').read_text()))
    print('## Contrôles financiers · UTC',file=output)
    print('Échéances du calendrier de revue et des niveaux datés, sans report les jours de fermeture.',file=output)
    for title,items in zip(('Dépassés','Sous 48 h','De 48 h à 7 jours','De 7 à 14 jours'), deadlines(context,levels,now)):
        examples = ', '.join(f"{html.escape(label)} ({due:%d/%m})" for due,label,_ in items[:4])
        print(f"- **{title} · {len(items)}** {examples}", file=output)
    active = state['monitoring']['active']
    counts = collections.Counter(r.get('kind','autre') for r in active.values())
    print('### Incidents distincts du moniteur existant',file=output)
    print(' · '.join(f'{name} {n}' for name,n in counts.most_common()) or 'Aucun incident actif.',file=output)
    print('### Conservation et publication des derniers registres concernés',file=output)
    try:
        for line in checkpoints(manifest):
            print('- '+html.escape(line),file=output)
    except (OSError,ValueError,KeyError,subprocess.SubprocessError) as error:
        print('**Journal non vérifiable** · '+type(error).__name__,file=output)


if __name__ == '__main__':
    # Only the monitor entry point needs archive readers. Acquisition modules
    # import the receipt normalizer and must not import other producers' data.
    from publish_automation_status import main
    main(financial_summary=write_summary)
