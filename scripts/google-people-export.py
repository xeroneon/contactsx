#!/usr/bin/env python3
"""Export Google Contacts (People API) to Google CSV and optionally import to ContactsX.

Usage:
  # Export a Google CSV from the authorized Google account
  python3 scripts/google-people-export.py --out contacts-google.csv

  # Export + import into a ContactsX server (CSV import then photo uploads)
  python3 scripts/google-people-export.py \
      --import --server https://contacts.xeroneon.dev --token-file ~/.contactsx-token

  # Counts only, no network writes
  python3 scripts/google-people-export.py --dry-run

Requirements:
  - Google OAuth desktop token with `contacts.readonly` scope (the Hermes
    Workspace token at ~/.hermes/google_token.json works; override with
    --google-token-file). Needs google-auth + google-api-python-client, e.g.
    run with ~/.hermes/hermes-agent/venv/bin/python.
  - For --import: a ContactsX device token (POST /api/v1/auth/login with
    `client: "device"`) or account session token, passed with --token or
    --token-file. A device token can be revoked later from web Settings.

What it maps: names (given/middle/family/prefix/suffix), nickname, company,
title, department, emails, phones, addresses, URLs, relations, birthday, notes,
labels (custom Google groups; `starred` becomes ContactsX star), and photos
(non-default contact photos uploaded after import). Fields ContactsX doesn't
model yet (gender, phonetic names) are skipped and reported.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import pathlib
import sys
import urllib.error
import urllib.request

API_VERSION = 'v1'
PERSON_FIELDS = ','.join(
    [
        'names',
        'nicknames',
        'emailAddresses',
        'phoneNumbers',
        'organizations',
        'addresses',
        'biographies',
        'urls',
        'relations',
        'birthdays',
        'events',
        'memberships',
        'photos',
        'genders',
    ]
)


def load_google_people(token_path: str):
    try:
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from googleapiclient.discovery import build
    except ImportError as exc:  # pragma: no cover - environment hint
        sys.exit(
            'Missing Google client libraries (%s). Run with a Python that has '
            'google-auth and google-api-python-client installed.' % exc
        )
    creds = Credentials.from_authorized_user_file(token_path)
    if not creds.valid:
        creds.refresh(Request())
    service = build('people', 'v1', credentials=creds)
    people: list[dict] = []
    page_token = None
    while True:
        response = (
            service.people()
            .connections()
            .list(
                resourceName='people/me',
                pageSize=1000,
                personFields=PERSON_FIELDS,
                pageToken=page_token,
            )
            .execute()
        )
        people.extend(response.get('connections', []))
        page_token = response.get('nextPageToken')
        if not page_token:
            break
    groups: dict[str, dict] = {}
    for group in service.contactGroups().list(pageSize=200).execute().get('contactGroups', []):
        groups[group['resourceName']] = {
            'name': group.get('name'),
            'type': group.get('groupType'),
        }
    return people, groups, creds


def build_csv(people: list[dict], groups: dict[str, dict]) -> tuple[str, dict]:
    header = [
        'First Name',
        'Middle Name',
        'Last Name',
        'Name Prefix',
        'Name Suffix',
        'Nickname',
        'Organization Name',
        'Organization Title',
        'Organization Department',
        'Birthday',
        'Notes',
        'Labels',
    ]
    max_emails = max([len(p.get('emailAddresses', [])) for p in people] + [1])
    max_phones = max([len(p.get('phoneNumbers', [])) for p in people] + [1])
    max_addresses = max([len(p.get('addresses', [])) for p in people] + [1])
    max_urls = max([len(p.get('urls', [])) for p in people] + [1])
    max_relations = max([len(p.get('relations', [])) for p in people] + [1])
    for i in range(1, max_emails + 1):
        header += [f'E-mail {i} - Label', f'E-mail {i} - Value']
    for i in range(1, max_phones + 1):
        header += [f'Phone {i} - Label', f'Phone {i} - Value']
    for i in range(1, max_addresses + 1):
        header += [
            f'Address {i} - Label',
            f'Address {i} - Street',
            f'Address {i} - City',
            f'Address {i} - Region',
            f'Address {i} - Postal Code',
            f'Address {i} - Country',
        ]
    for i in range(1, max_urls + 1):
        header += [f'Website {i} - Label', f'Website {i} - Value']
    for i in range(1, max_relations + 1):
        header += [f'Relation {i} - Label', f'Relation {i} - Value']

    stats = {
        'people': len(people),
        'withEmail': 0,
        'withPhone': 0,
        'withAddress': 0,
        'withUrl': 0,
        'withOrg': 0,
        'withNickname': 0,
        'withBirthday': 0,
        'withNotes': 0,
        'starred': 0,
        'withPhoto': 0,
        'labels': 0,
        'skippedGender': 0,
        'skippedEvents': 0,
    }
    rows: list[list[str]] = []
    for person in people:
        if person.get('emailAddresses'):
            stats['withEmail'] += 1
        if person.get('phoneNumbers'):
            stats['withPhone'] += 1
        if person.get('addresses'):
            stats['withAddress'] += 1
        if person.get('urls'):
            stats['withUrl'] += 1
        if person.get('organizations'):
            stats['withOrg'] += 1
        if person.get('nicknames'):
            stats['withNickname'] += 1
        if person.get('birthdays'):
            stats['withBirthday'] += 1
        if any(b.get('value') for b in person.get('biographies', [])):
            stats['withNotes'] += 1
        if person.get('genders'):
            stats['skippedGender'] += 1
        if person.get('events'):
            stats['skippedEvents'] += 1
        if any(not ph.get('default') for ph in person.get('photos', [])):
            stats['withPhoto'] += 1

        name = (person.get('names') or [{}])[0]
        org = (person.get('organizations') or [{}])[0]
        note = (person.get('biographies') or [{}])[0].get('value', '')
        birthday = ''
        for bday in person.get('birthdays', []):
            date = bday.get('date') or {}
            if date.get('year') and date.get('month') and date.get('day'):
                birthday = f"{date['year']:04d}-{date['month']:02d}-{date['day']:02d}"
                break
            if date.get('month') and date.get('day'):
                birthday = f"--{date['month']:02d}-{date['day']:02d}"
                break
        labels: list[str] = []
        starred = False
        for membership in person.get('memberships', []):
            resource = (membership.get('contactGroupMembership') or {}).get('contactGroupResourceName', '')
            if resource == 'contactGroups/starred':
                starred = True
                continue
            group = groups.get(resource)
            if group and group['type'] == 'USER_CONTACT_GROUP' and group['name']:
                if group['name'] not in labels:
                    labels.append(group['name'])
        if starred:
            stats['starred'] += 1
            labels.append('* starred')
        if labels:
            stats['labels'] += 1
        nick = (person.get('nicknames') or [{}])[0].get('value', '')

        row = [
            name.get('givenName', ''),
            name.get('middleName', ''),
            name.get('familyName', ''),
            name.get('honorificPrefix', ''),
            name.get('honorificSuffix', ''),
            nick,
            org.get('name', ''),
            org.get('title', ''),
            org.get('department', ''),
            birthday,
            note,
            ' ::: '.join(dict.fromkeys(labels)),
        ]
        emails = person.get('emailAddresses', [])
        for i in range(max_emails):
            if i < len(emails):
                row += [emails[i].get('formattedType') or emails[i].get('type', 'other'), emails[i].get('value', '')]
            else:
                row += ['', '']
        phones = person.get('phoneNumbers', [])
        for i in range(max_phones):
            if i < len(phones):
                row += [phones[i].get('formattedType') or phones[i].get('type', 'other'), phones[i].get('value', '')]
            else:
                row += ['', '']
        addresses = person.get('addresses', [])
        for i in range(max_addresses):
            if i < len(addresses):
                a = addresses[i]
                row += [
                    a.get('formattedType') or a.get('type', 'other'),
                    a.get('streetAddress', '') or a.get('formattedValue', ''),
                    a.get('city', ''),
                    a.get('region', ''),
                    a.get('postalCode', ''),
                    a.get('country', ''),
                ]
            else:
                row += [''] * 6
        urls = person.get('urls', [])
        for i in range(max_urls):
            if i < len(urls):
                row += [urls[i].get('formattedType') or urls[i].get('type', 'website'), urls[i].get('value', '')]
            else:
                row += ['', '']
        relations = person.get('relations', [])
        for i in range(max_relations):
            if i < len(relations):
                row += [relations[i].get('formattedType') or relations[i].get('type', 'other'), relations[i].get('person', '')]
            else:
                row += ['', '']
        rows.append(row)

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue(), stats


def http_json(method: str, url: str, token: str, body: dict | None = None) -> dict:
    headers = {'Authorization': f'Bearer {token}', 'Accept': 'application/json', 'User-Agent': 'contactsx-import/1.0'}
    data = None
    if body is not None:
        headers['Content-Type'] = 'application/json'
        data = json.dumps(body).encode()
    request = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors='replace')[:400]
        raise SystemExit(f'HTTP {exc.code} {method} {url}: {detail}') from exc


def import_to_contactsx(server: str, token: str, csv_data: str, people: list[dict], creds) -> None:
    base = server.rstrip('/')
    result = http_json('POST', f'{base}/api/v1/import', token, {'format': 'google_csv', 'data': csv_data})
    data = result.get('data', {})
    print(
        f"ContactsX import: imported={data.get('imported')} merged={data.get('merged')} "
        f"skipped={data.get('skipped')} labelsCreated={data.get('labelsCreated')}"
    )
    if data.get('errors'):
        print('Import errors:', data['errors'][:5])

    listing = http_json('GET', f'{base}/api/v1/contacts', token)
    contacts = listing.get('data', {}).get('contacts', [])
    by_email = {
        (c.get('primaryEmail') or '').lower(): c['id'] for c in contacts if c.get('primaryEmail')
    }
    by_name = {c.get('displayName'): c['id'] for c in contacts}

    uploaded = 0
    failed = 0
    for person in people:
        photos = person.get('photos', [])
        photo = next((p for p in photos if not p.get('default')), None)
        if not photo:
            continue
        contact_id = None
        for email in person.get('emailAddresses', []):
            contact_id = by_email.get(email.get('value', '').lower())
            if contact_id:
                break
        if not contact_id:
            contact_id = by_name.get((person.get('names') or [{}])[0].get('displayName'))
        if not contact_id:
            failed += 1
            continue
        try:
            request = urllib.request.Request(photo['url'], headers={'Authorization': f'Bearer {creds.token}'})
            with urllib.request.urlopen(request, timeout=30) as response:
                photo_bytes = response.read()
                content_type = response.headers.get('Content-Type', 'image/jpeg')
            put = urllib.request.Request(
                f'{base}/api/v1/contacts/{contact_id}/photo',
                data=photo_bytes,
                method='PUT',
                headers={
                    'Authorization': f'Bearer {token}',
                    'Content-Type': content_type,
                    'User-Agent': 'contactsx-import/1.0',
                },
            )
            with urllib.request.urlopen(put, timeout=60):
                uploaded += 1
        except Exception as exc:  # noqa: BLE001 - report and continue
            failed += 1
            if failed <= 5:
                print(f'  photo failed for {contact_id}: {exc}')
    print(f'Photos: uploaded={uploaded} failed={failed}')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', default='', help='Write the Google CSV to this path (default: contacts-google.csv unless --dry-run)')
    parser.add_argument('--dry-run', action='store_true', help='Only report counts; do not write or import')
    parser.add_argument('--import', dest='do_import', action='store_true', help='Import the CSV into a ContactsX server')
    parser.add_argument('--server', default='https://contacts.xeroneon.dev', help='ContactsX server URL (with --import)')
    parser.add_argument('--token', default='', help='ContactsX bearer token (with --import)')
    parser.add_argument('--token-file', default='', help='File containing the ContactsX bearer token (with --import)')
    parser.add_argument(
        '--google-token-file',
        default=str(pathlib.Path.home() / '.hermes' / 'google_token.json'),
        help='Google OAuth token JSON with contacts.readonly scope',
    )
    parser.add_argument('--no-photos', action='store_true', help='Skip contact photo uploads when importing')
    args = parser.parse_args()

    if not pathlib.Path(args.google_token_file).exists():
        sys.exit(f'Google token not found: {args.google_token_file}')
    people, groups, creds = load_google_people(args.google_token_file)
    csv_data, stats = build_csv(people, groups)
    print('Google People API:', ', '.join(f'{k}={v}' for k, v in stats.items()))
    print(f'CSV bytes: {len(csv_data)}')
    if stats['skippedGender'] or stats['skippedEvents']:
        print('Note: ContactsX has no gender/event fields yet; those values are not imported.')

    if args.dry_run:
        return

    if args.out:
        pathlib.Path(args.out).write_text(csv_data, encoding='utf-8')
        print(f'Wrote {args.out}')

    if args.do_import:
        token = args.token
        if not token and args.token_file:
            token = pathlib.Path(args.token_file).expanduser().read_text().strip()
        if not token:
            sys.exit('--import requires --token or --token-file')
        if args.no_photos:
            people = []
        import_to_contactsx(args.server, token, csv_data, people, creds)

    if not args.out and not args.do_import:
        default_out = pathlib.Path('contacts-google.csv')
        default_out.write_text(csv_data, encoding='utf-8')
        print(f'Wrote {default_out}')


if __name__ == '__main__':
    main()
