import runpy
import tempfile
import unittest
import zipfile
from pathlib import Path

validate = runpy.run_path("scripts/validate-input.py")["validate"]


class Validation(unittest.TestCase):
    def test_inputs(self):
        with tempfile.TemporaryDirectory() as root:
            for ext in ('txt', 'pdf', 'doc', 'rtf', 'html'):
                path = Path(root, 'input.' + ext)
                path.write_bytes(b'\x00not a document')
                with self.assertRaises(ValueError):
                    validate(path)

    def test_archives(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root, 'input.docx')
            for name, data in [('x.xml', b'<!DOCTYPE root>'), ('../bad', b'x'),
                               ('large', b'x' * (64 * 1024 * 1024 + 1))]:
                with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as archive:
                    archive.writestr('[Content_Types].xml', '<Types/>')
                    archive.writestr('word/document.xml', '<root/>')
                    archive.writestr(name, data)
                with self.assertRaises(ValueError):
                    validate(path)


if __name__ == '__main__':
    unittest.main()
