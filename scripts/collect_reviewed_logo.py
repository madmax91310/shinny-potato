"""Optional offline-first staging for a reviewed issuer media link.

Never called by build or UI. The signed-off inputs come from editorial review,
never from the candidate image or its domain. Only PNG/JPEG are admitted.
A staged artifact is not a new identity binding or permission to publish.
"""
import hashlib
import ipaddress
import os
import socket
import ssl
import tempfile
from datetime import datetime, timezone
from http.client import HTTPSConnection
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

LIMIT = 2_000_000


def digest(body):
    return hashlib.sha256(body).hexdigest()


def endpoint(url, hosts):
    u = urlsplit(url)
    if (u.scheme != 'https' or u.netloc != u.hostname or u.hostname not in hosts
            or u.fragment or not u.path.startswith('/') or '\\' in url
            or not url.isascii() or any(ord(c) < 33 for c in url)):
        raise ValueError('URL hors approbation')
    return u


def public_ips(host):
    addresses = [ipaddress.ip_address(a[4][0])
                 for a in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)]
    if not addresses or any(not a.is_global or a.is_multicast or a.is_reserved
                            or getattr(a, 'ipv4_mapped', None) for a in addresses):
        raise ValueError('Adresse réseau interdite')
    return addresses


def request(u):
    # No redirect, credentials, proxy, decompression or second DNS resolution.
    address = public_ips(u.hostname)[0]
    context = ssl.create_default_context()
    conn = HTTPSConnection(u.hostname, timeout=4, context=context)
    try:
        raw = socket.create_connection((str(address), 443), timeout=4)
        conn.sock = context.wrap_socket(raw, server_hostname=u.hostname)
        conn.request('GET', u.path + ('?' + u.query if u.query else ''))
        response = conn.getresponse()
        return response.status, response.getheader('Content-Type', '').split(';')[0], response.read(LIMIT+1)
    finally:
        conn.close()


def bounded_request(u):
    # The wall-clock bound includes DNS and a peer sending one byte at a time.
    import signal
    def expired(*_):
        raise TimeoutError('Délai de collecte dépassé')
    if signal.getitimer(signal.ITIMER_REAL)[0]:
        raise RuntimeError('Utiliser un processus de collecte isolé')
    previous = signal.signal(signal.SIGALRM, expired)
    try:
        signal.alarm(9)
        return request(u)
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, previous)


def inspect_image(body, mime):
    from PIL import Image
    if not 0 < len(body) <= LIMIT or mime not in ('image/jpeg', 'image/png'):
        raise ValueError('Format ou taille refusé')
    with Image.open(BytesIO(body), formats=['PNG', 'JPEG']) as image:
        if Image.MIME[image.format] != mime or image.width * image.height > 4_000_000 or image.n_frames != 1:
            raise ValueError('Signature ou dimensions refusées')
        image.verify()
    with Image.open(BytesIO(body), formats=['PNG', 'JPEG']) as image:
        rgba = image.convert('RGBA')
        if not rgba.getbbox() or not any(lo != hi for lo, hi in rgba.getextrema()):
            raise ValueError('Image vide')
        return dict(width=image.width, height=image.height, mime=mime,
                    alpha=rgba.getchannel('A').getextrema()[0] < 255)


def store(path, body):
    # Atomic create without overwrite, including concurrent collectors.
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent) as tmp:
        tmp.write(body)
        tmp.flush()
        os.fsync(tmp.fileno())
        try:
            os.link(tmp.name, path)
        except FileExistsError:
            if path.read_bytes() != body:
                raise ValueError('Conflit de cache')


def stage(review, cache, *, enabled=False, fetch=bounded_request):
    """Call only from an isolated collection with independently reviewed evidence."""
    import re
    required = ('issuer', 'isin', 'sheet', 'rank', 'asOf', 'identitySource', 'usage',
                'hosts', 'mime', 'proof', 'file', 'proofSha256', 'imageSha256', 'attribution')
    if not all(review.get(k) for k in required) or review.get('approved') is not True:
        raise ValueError('Quarantaine : vérifier émetteur, attribution, droits et rendu')
    if not all(re.fullmatch('[a-f0-9]{64}', review[k]) for k in ('proofSha256', 'imageSha256')):
        raise ValueError('Empreinte invalide')
    if not isinstance(review['hosts'], list):
        raise ValueError('Hôtes non approuvés')
    proof, image = [endpoint(review[k], review['hosts']) for k in ('proof', 'file')]
    cache = Path(cache)
    def read(u, sha, media):
        target = cache / sha
        if target.exists():
            body = target.read_bytes()
        else:
            if not enabled:
                raise ValueError('Collecte externe désactivée')
            status, mime, body = fetch(u)
            if status != 200:
                raise ValueError(f'HTTP {status} : aucune redirection ni reprise implicite')
            if mime != media:
                raise ValueError('Type inattendu')
        if len(body) > LIMIT or digest(body) != sha:
            raise ValueError('Intégrité non vérifiée')
        return body
    page = read(proof, review['proofSha256'], 'text/html')
    attribution = review['attribution']
    if (review['file'] not in attribution or attribution.encode() not in page
            or review['issuer'].encode() not in page):
        raise ValueError('Pièce jointe non attribuée')
    body = read(image, review['imageSha256'], review['mime'])
    info = inspect_image(body, review['mime'])
    for data in (page, body):
        store(cache / digest(data), data)
    recovered = datetime.fromtimestamp((cache / review['imageSha256']).stat().st_mtime, timezone.utc)
    return {**review, **info, 'path': review['imageSha256'], 'decision': 'staged',
            'retrieved': recovered.date().isoformat()}
