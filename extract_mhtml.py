import email
import os
import sys
import quopri
import re
from pathlib import Path
from urllib.parse import unquote

def extract_mhtml(mhtml_path, output_dir):
    """Extract HTML and resources from an MHTML file."""
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    assets_dir = output_dir / "assets"
    assets_dir.mkdir(exist_ok=True)

    with open(mhtml_path, 'rb') as f:
        msg = email.message_from_binary_file(f)

    html_content = None
    html_filename = "index.html"
    resources = {}

    for part in msg.walk():
        content_type = part.get_content_type()
        content_id = part.get('Content-ID', '')
        content_location = part.get('Content-Location', '')
        transfer_encoding = part.get('Content-Transfer-Encoding', '').lower()

        payload = part.get_payload(decode=True)
        if payload is None:
            continue

        if content_type == 'text/html' and not html_content:
            if transfer_encoding == 'quoted-printable':
                html_content = quopri.decodestring(payload).decode('utf-8', errors='replace')
            else:
                html_content = payload.decode('utf-8', errors='replace')
        elif content_type.startswith(('image/', 'font/', 'text/css', 'application/')):
            # Save resource
            ext = content_type.split('/')[-1]
            if ext == 'svg+xml':
                ext = 'svg'
            elif ext == 'javascript':
                ext = 'js'

            # Generate filename from content location or content id
            if content_location:
                # Clean up the URL/path, remove query strings
                loc = unquote(content_location)
                if '?' in loc:
                    loc = loc.split('?')[0]
                fname = Path(loc).name
                if not fname:
                    fname = f"resource_{len(resources)}.{ext}"
            elif content_id:
                cid = content_id.strip('<>').replace('/', '_').replace('@', '_')
                if '?' in cid:
                    cid = cid.split('?')[0]
                fname = cid + f".{ext}"
            else:
                fname = f"resource_{len(resources)}.{ext}"

            # Sanitize filename for Windows
            bad_chars = '<>:"/\\|?*'
            for c in bad_chars:
                fname = fname.replace(c, '_')

            # Make sure filename has extension
            if '.' not in fname:
                fname += f".{ext}"

            # Ensure unique filename
            base_fname = fname
            counter = 1
            while fname in resources:
                stem = Path(base_fname).stem
                suffix = Path(base_fname).suffix
                fname = f"{stem}_{counter}{suffix}"
                counter += 1

            file_path = assets_dir / fname
            with open(file_path, 'wb') as f:
                f.write(payload)

            # Store mapping for both content-id and content-location references
            if content_id:
                resources[content_id.strip('<>')] = f"assets/{fname}"
            if content_location:
                resources[content_location] = f"assets/{fname}"
                # Also store without protocol/domain
                resources[Path(unquote(content_location)).name] = f"assets/{fname}"

    if html_content:
        # Fix references: cid:xxx and absolute URLs to local assets
        for cid, rel_path in resources.items():
            if cid.startswith('cid:'):
                cid_clean = cid[4:]
            else:
                cid_clean = cid

            # Replace cid: references
            html_content = html_content.replace(f'cid:{cid_clean}', rel_path)
            # Replace content location references
            html_content = html_content.replace(cid_clean, rel_path)

        # Write HTML
        with open(output_dir / html_filename, 'w', encoding='utf-8') as f:
            f.write(html_content)

    return output_dir / html_filename, resources

if __name__ == '__main__':
    source_dir = Path(r"F:\- TinySnap")
    output_base = Path(r"C:\Users\Administrator\velora-extract")

    files = [
        ("01 - Landing.mhtml", "01-landing"),
        ("02.1 - Quiz.mhtml", "02-quiz-1"),
        ("02.2 - Quiz.mhtml", "02-quiz-2"),
        ("02.3 - Quiz.mhtml", "02-quiz-3"),
        ("03 - Lead Collection.mhtml", "03-lead-collection"),
        ("04 - Checkout.mhtml", "04-checkout"),
        ("04.2 - Checkout.mhtml", "04-checkout-2"),
    ]

    for mhtml_name, out_name in files:
        mhtml_path = source_dir / mhtml_name
        out_dir = output_base / out_name
        print(f"Extracting {mhtml_name}...")
        try:
            html_path, resources = extract_mhtml(mhtml_path, out_dir)
            print(f"  -> {html_path} ({len(resources)} resources)")
        except Exception as e:
            print(f"  ERROR: {e}")

    print("Done!")
