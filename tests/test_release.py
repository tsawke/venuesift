import hashlib
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from scripts import release


class ReleaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = {p: (release.ROOT / p).read_bytes() for p in release.FILES}

    def test_unlisted_files_and_missing_notices_fail(self):
        files = dict(self.files)
        files["local/extra.json"] = b"{}"
        with self.assertRaises(ValueError):
            release.audit(files)
        files = dict(self.files)
        del files["public/Inter-LICENSE.txt"]
        with self.assertRaises(ValueError):
            release.audit(files)

    def test_replacing_an_example_or_font_fails(self):
        for name in [*release.EXAMPLES, "public/inter.woff2"]:
            with self.assertRaises(ValueError):
                release.audit({**self.files, name: b"replacement"})

    def test_wrong_or_unsafe_tag_fails(self):
        for tag in ["preview", "v1.0", "../v1.0.0", "v1.0.0-rc", "v9999.0.0"]:
            with self.assertRaises(ValueError):
                release.build(self.files, tag, None)

    def test_release_is_reproducible(self):
        tag = self.files["CHANGELOG.md"].decode().split("\n## ", 1)[1].split()[0]
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            path = out / f"venuesift-{tag}.zip"
            release.build(self.files, tag, out)
            original = path.read_bytes()
            release.build(dict(reversed(list(self.files.items()))), tag, out)
            self.assertEqual(original, path.read_bytes())
            checksum = (out / "SHA256SUMS.txt").read_text().split()[0]
            self.assertEqual(checksum, hashlib.sha256(original).hexdigest())
            with ZipFile(path) as archive:
                self.assertEqual(
                    set(archive.namelist()), {path.stem + "/" + p for p in self.files}
                )
                for name, data in self.files.items():
                    self.assertEqual(archive.read(path.stem + "/" + name), data)
