import unittest
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from collect_reviewed_logo import stage, digest, inspect_image, public_ips, store


def png(blank=False):
    from PIL import Image
    image = Image.new('RGBA', (80, 40))
    if not blank:
        image.paste('blue', (4, 4, 76, 35))
    data = BytesIO()
    image.save(data, format='PNG')
    return data.getvalue()


class Collection(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.requests = []
        self.image = png()
        file = 'https://issuer.example/media/mark.png'
        page = f'<title>Example</title><img alt="Example" src="{file}">'
        self.page = page.encode()
        self.review = dict(issuer='Example', isin='ZZ0000000016', sheet='fixture', rank=4,
                           asOf='2026-12-15', identitySource='fixture:qualified', usage='test only',
                           hosts=['issuer.example'], proof='https://issuer.example/press',
                           file=file, proofSha256=digest(self.page), imageSha256=digest(self.image),
                           attribution=page, mime='image/png', approved=True)

    def fetch(self, u):
        self.requests.append(u.path)
        if u.path == '/press':
            return 200, 'text/html', self.page
        return 200, 'image/png', self.image

    def test_replay(self):
        with self.assertRaisesRegex(ValueError, 'désactivée'):
            stage(self.review, self.root, fetch=self.fetch)
        a, b = [stage(self.review, self.root / k, enabled=True, fetch=self.fetch) for k in 'ab']
        self.assertEqual(a, b)
        file = self.root / 'a' / a['path']
        before = file.stat().st_mtime_ns
        self.assertEqual(stage(self.review, self.root / 'a'), a)
        self.assertEqual(file.stat().st_mtime_ns, before)
        self.assertEqual(len(self.requests), 4)
        self.assertEqual(file.read_bytes(), self.image)
        self.assertEqual(len(list(file.parent.iterdir())), 2)

    def test_denials(self):
        for status in (301, 302, 404, 429, 500, 503):
            with self.assertRaisesRegex(ValueError, str(status)):
                stage(self.review, self.root, enabled=True, fetch=lambda u: (status, '', b''))
        for data in (b'<html>', b'<svg onload="alert(1)"/>', b'<svg><image href="https://invalid"/></svg>',
                     b'bad', png(True), self.image[:30], b'a'*2000001):
            with self.assertRaises((ValueError, OSError, SyntaxError)):
                inspect_image(data, 'image/png')
        with patch('socket.getaddrinfo', return_value=[(0,0,0,0,('127.0.0.1',443))]):
            with self.assertRaises(ValueError):
                public_ips('issuer.example')
        for change in (dict(approved=False), dict(file='https://other.example/x'), dict(attribution='wrong')):
            with self.assertRaises(ValueError):
                stage({**self.review, **change}, self.root, enabled=True, fetch=self.fetch)
        with self.assertRaises(TimeoutError):
            stage(self.review, self.root, enabled=True, fetch=lambda u: self.fail_timeout())
        self.assertEqual(list(self.root.iterdir()), [])
        stage(self.review, self.root, enabled=True, fetch=self.fetch)

    @staticmethod
    def fail_timeout():
        raise TimeoutError()

    def test_concurrent(self):
        file = self.root / 'cache'
        with patch('os.link', side_effect=InterruptedError):
            with self.assertRaises(InterruptedError):
                store(file, self.image)
        self.assertFalse(file.exists())
        with ThreadPoolExecutor(2) as pool:
            list(pool.map(lambda _: store(file, self.image), range(2)))
        with self.assertRaises(ValueError):
            store(file, b'conflict')
        self.assertEqual(file.read_bytes(), self.image)


if __name__ == '__main__':
    unittest.main()
