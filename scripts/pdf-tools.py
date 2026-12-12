"""PDF operations. Read passwords only from stdin; never include them in arguments/logs."""
import io
import json
import re
import sys
import zipfile
from pathlib import Path
from pypdf import PdfReader, PdfWriter


def page_indices(expression, count):
    result = []
    for token in expression.split(','):
        match = re.fullmatch(r'\s*(\d+)(?:\s*-\s*(\d+))?\s*', token)
        if not match:
            raise ValueError('Use page numbers and ranges, for example 1,3-5,2.')
        start, end = int(match[1]), int(match[2] or match[1])
        if min(start, end) < 1 or max(start, end) > count:
            raise ValueError('A page number is outside the document.')
        result.extend(range(start - 1, end if end >= start else end - 2, 1 if end >= start else -1))
        if len(result) > 1000:
            raise ValueError('Output is limited to 1,000 pages.')
    return result


def process(config):
    readers = []
    for index, filename in enumerate(config['files']):
        reader = PdfReader(filename)
        if reader.is_encrypted:
            password = config.get('passwords', [])[index] if index < len(config.get('passwords', [])) else ''
            if not reader.decrypt(password):
                raise ValueError(f'File {index + 1}: a valid password is required.')
        if len(reader.pages) > 1000:
            raise ValueError('Each PDF is limited to 1,000 pages.')
        readers.append(reader)
    if not readers:
        raise ValueError('Select at least one PDF.')
    action = config['action']
    if action == 'inspect':
        return {'pages': [len(reader.pages) for reader in readers]}
    if action not in ('merge', 'organize', 'organize-split') and len(readers) != 1:
        raise ValueError('This operation accepts one PDF.')
    target = Path(config['output'])
    reader = readers[0]
    if action in ('organize', 'organize-split'):
        selection = config.get('selection')
        if not isinstance(selection, list) or not 1 <= len(selection) <= 1000:
            raise ValueError('Select 1–1,000 pages.')
        groups = [[]]
        for item in selection:
            if not isinstance(item, dict):
                raise ValueError('Invalid page selection.')
            file_index, page_number, rotation = item.get('file'), item.get('page'), item.get('rotation')
            if (type(file_index) is not int or not 0 <= file_index < len(readers)
                    or type(page_number) is not int or not 1 <= page_number <= len(readers[file_index].pages)
                    or type(rotation) is not int or rotation not in (0, 90, 180, 270)
                    or type(item.get('splitAfter', False)) is not bool):
                raise ValueError('Invalid page selection.')
            groups[-1].append((file_index, page_number - 1, rotation))
            if action == 'organize-split' and item.get('splitAfter'):
                groups.append([])
        groups = [group for group in groups if group]
        if len(groups) > 200:
            raise ValueError('Split is limited to 200 output files.')
        def build(group):
            writer = PdfWriter()
            for file_index, page_index, rotation in group:
                added = writer.add_page(readers[file_index].pages[page_index])
                if rotation:
                    added.rotate(rotation)
            return writer
        if action == 'organize-split':
            with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
                for index, group in enumerate(groups):
                    buffer = io.BytesIO()
                    build(group).write(buffer)
                    archive.writestr(f'part-{index + 1:03}.pdf', buffer.getvalue())
        else:
            build(groups[0]).write(target)
        return {'ok': True}
    if action == 'text':
        target.write_text('\n\n'.join(page.extract_text() or '' for page in reader.pages), encoding='utf-8')
        return {'ok': True}
    if action == 'split':
        groups = config.get('pages', '').strip()
        ranges = [page_indices(group, len(reader.pages)) for group in groups.split(';')] if groups else [[i] for i in range(len(reader.pages))]
        if len(ranges) > 200:
            raise ValueError('Split is limited to 200 output files. Specify larger page groups.')
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
            for index, pages in enumerate(ranges):
                writer = PdfWriter()
                for page in pages:
                    writer.add_page(reader.pages[page])
                buffer = io.BytesIO()
                writer.write(buffer)
                archive.writestr(f'part-{index + 1:03}.pdf', buffer.getvalue())
        return {'ok': True}
    if action == 'decrypt':
        writer = PdfWriter(clone_from=reader)
    elif action == 'merge':
        if sum(len(item.pages) for item in readers) > 1000:
            raise ValueError('Merged output is limited to 1,000 pages.')
        writer = PdfWriter()
        for item in readers:
            writer.append(item)
    elif action == 'reorder':
        pages = page_indices(config.get('pages', ''), len(reader.pages))
        if sorted(pages) != list(range(len(reader.pages))):
            raise ValueError('Reordering must include every page exactly once. Use Split to extract pages.')
        writer = PdfWriter()
        for page in pages:
            writer.add_page(reader.pages[page])
    else:
        raise ValueError('Unknown PDF operation.')
    writer.write(target)
    return {'ok': True}


if __name__ == '__main__':
    try:
        print(json.dumps(process(json.load(sys.stdin))))
    except Exception as error:
        # Do not echo document contents or filesystem paths on parser failures.
        message = str(error) if isinstance(error, ValueError) else 'Unable to process this PDF. Check the file and password.'
        print(json.dumps({'error': message}))
        sys.exit(1)
