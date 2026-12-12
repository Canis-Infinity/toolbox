import importlib.util
import io
import tempfile
import unittest
import zipfile
from pathlib import Path
from pypdf import PdfReader, PdfWriter

spec = importlib.util.spec_from_file_location('pdf_tools', Path(__file__).parents[1] / 'scripts/pdf-tools.py')
pdf_tools = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdf_tools)


class PdfToolsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        writer = PdfWriter()
        for width in [100, 200, 300]:
            writer.add_blank_page(width=width, height=400)
        self.source = self.root / 'source.pdf'
        writer.write(self.source)
        writer.encrypt('correct-password', algorithm='AES-256')
        self.encrypted = self.root / 'encrypted.pdf'
        writer.write(self.encrypted)

    def tearDown(self):
        self.temp.cleanup()

    def execute(self, action, **kwargs):
        config = {'files': [str(self.source)], 'output': str(self.root / 'output.pdf'), 'action': action, **kwargs}
        return pdf_tools.process(config)

    def test_merge_order(self):
        self.execute('merge', files=[str(self.source), str(self.source)])
        result = PdfReader(self.root / 'output.pdf')
        self.assertEqual([page.mediabox.width for page in result.pages], [100, 200, 300, 100, 200, 300])

    def test_reorder_and_reject_duplicates(self):
        self.execute('reorder', pages='3,1,2')
        self.assertEqual([page.mediabox.width for page in PdfReader(self.root / 'output.pdf').pages], [300, 100, 200])
        with self.assertRaises(ValueError):
            self.execute('reorder', pages='1,1,3')
        with self.assertRaises(ValueError):
            self.execute('reorder', pages='1,4,2')

    def test_split_ranges_and_each_page(self):
        self.execute('split', pages='2-3;1')
        with zipfile.ZipFile(self.root / 'output.pdf') as archive:
            self.assertEqual(len(archive.namelist()), 2)
            self.assertEqual(len(PdfReader(io.BytesIO(archive.read('part-001.pdf'))).pages), 2)
        self.execute('split', pages='')
        with zipfile.ZipFile(self.root / 'output.pdf') as archive:
            self.assertEqual(len(archive.namelist()), 3)

    def test_visual_organize_preserves_selected_order_rotation_and_sources(self):
        self.execute('organize', files=[str(self.source), str(self.encrypted)], passwords=['', 'correct-password'], selection=[
            {'file': 1, 'page': 3, 'rotation': 90}, {'file': 0, 'page': 1, 'rotation': 0}])
        result = PdfReader(self.root / 'output.pdf')
        self.assertEqual([page.mediabox.width for page in result.pages], [300, 100])
        self.assertEqual(result.pages[0].rotation, 90)
        self.assertFalse(result.is_encrypted)

    def test_visual_split_and_invalid_selection(self):
        self.execute('organize-split', selection=[{'file': 0, 'page': 2, 'rotation': 180, 'splitAfter': True}, {'file': 0, 'page': 1, 'rotation': 0}])
        with zipfile.ZipFile(self.root / 'output.pdf') as archive:
            self.assertEqual(len(archive.namelist()), 2)
            first = PdfReader(io.BytesIO(archive.read('part-001.pdf')))
            self.assertEqual(first.pages[0].rotation, 180)
        for selection in [[], [{'file': 9, 'page': 1, 'rotation': 0}], [{'file': 0, 'page': 4, 'rotation': 0}], [{'file': 0, 'page': 1, 'rotation': 45}]]:
            with self.assertRaises(ValueError):
                self.execute('organize', selection=selection)

    def test_authenticated_decryption(self):
        with self.assertRaisesRegex(ValueError, 'password'):
            self.execute('decrypt', files=[str(self.encrypted)], passwords=['wrong'])
        self.execute('decrypt', files=[str(self.encrypted)], passwords=['correct-password'])
        result = PdfReader(self.root / 'output.pdf')
        self.assertFalse(result.is_encrypted)
        self.assertEqual(len(result.pages), 3)

    def test_inspect_and_reverse_ranges(self):
        self.assertEqual(self.execute('inspect'), {'pages': [3]})
        self.assertEqual(pdf_tools.page_indices('3-1', 3), [2, 1, 0])


if __name__ == '__main__':
    unittest.main()
