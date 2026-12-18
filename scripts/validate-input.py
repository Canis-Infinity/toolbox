"""Validate conversion inputs inside the offline worker before running an engine."""
import json
import re
import stat
import sys
import zipfile
from pathlib import Path, PurePosixPath

MIB = 1024 * 1024
OFFICE = {'docx': 'word/document.xml', 'xlsx': 'xl/workbook.xml',
          'pptx': 'ppt/presentation.xml'}
ODF = {'odt': 'text', 'ods': 'spreadsheet', 'odp': 'presentation'}
LEGACY = {'doc': 'WordDocument', 'xls': 'Workbook', 'ppt': 'PowerPoint Document'}


def require(condition):
    if not condition:
        raise ValueError('Unsupported or invalid file content.')


def validate_archive(path, ext):
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        names = {entry.filename for entry in entries}
        if len(entries) > 4096 or sum(e.file_size for e in entries) > 200 * MIB:
            raise ValueError('Archive size or entry limit exceeded.')
        require(len(names) == len(entries))
        if ext in OFFICE:
            require(OFFICE[ext] in names and '[Content_Types].xml' in names)
        else:
            require('content.xml' in names and 'mimetype' in names)
            require(archive.getinfo('mimetype').file_size < 128)
            require(archive.read('mimetype').strip() ==
                    ('application/vnd.oasis.opendocument.' + ODF[ext]).encode())
        total = 0
        for entry in entries:
            name = PurePosixPath(entry.filename.replace(chr(92), '/'))
            require(not name.is_absolute() and '..' not in name.parts and ':' not in entry.filename)
            require(not stat.S_ISLNK(entry.external_attr >> 16) and not entry.flag_bits & 1)
            require(entry.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED))
            require(not entry.filename.lower().endswith('vbaproject.bin'))
            if entry.file_size > 64 * MIB:
                raise ValueError('Archive member limit exceeded.')
            with archive.open(entry) as stream:
                tail = b''
                while block := stream.read(65536):
                    total += len(block)
                    if total > 200 * MIB:
                        raise ValueError('Archive expansion limit exceeded.')
                    if name.suffix.lower() in ('.xml', '.rels', '.rdf', '.svg'):
                        text = tail + block.replace(b'\x00', b'').lower()
                        require(b'<!doctype' not in text and b'<!entity' not in text)
                        tail = text[-16:]


def validate(path):
    ext = path.suffix.lower()[1:]
    if ext in OFFICE or ext in ODF:
        return validate_archive(path, ext)
    with path.open('rb') as stream:
        head = stream.read(8192)
        if ext == 'pdf':
            require(re.search(rb'%PDF-[12]\.\d', head[:1024]))
            stream.seek(max(0, path.stat().st_size - 4096))
            require(b'%%EOF' in stream.read())
        elif ext in LEGACY:
            require(head.startswith(bytes.fromhex('d0cf11e0a1b11ae1')))
            data = head + stream.read()
            require(LEGACY[ext].encode('utf-16le') in data or
                    (ext == 'xls' and 'Book'.encode('utf-16le') in data))
        elif ext == 'rtf':
            require(head.lstrip().startswith(b'{\\rtf'))
        else:
            require(ext in ('txt', 'csv', 'tsv', 'md', 'html', 'htm'))
            data = head + stream.read()
            if data.startswith((b'\xff\xfe', b'\xfe\xff')):
                data = data.decode('utf-16').encode()
            require(b'\x00' not in data and not re.search(rb'[\x01-\x08\x0e-\x1f]', data))
            if ext in ('html', 'htm'):
                require(re.search(rb'<(?:!doctype\s+html|[a-z][\w:-]*)(?:[\s/>])', data, re.I))
                require(b'<!entity' not in data.lower())


if __name__ == '__main__':
    try:
        for item in sys.argv[1:]:
            validate(Path(item))
    except Exception as error:
        message = 'Archive limit exceeded.' if 'limit exceeded' in str(error) else 'Unsupported or invalid file content.'
        print(json.dumps({'error': message}))
        sys.exit(1)
