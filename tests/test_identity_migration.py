"""Corpus migration and unchanged replay/publication boundaries."""
import json
from pathlib import Path

import pytest

from pipeline.identities import build

DATA = Path(__file__).resolve().parents[1] / 'data'


def test_all_noh_containers_and_exact_lender():
    result = build(DATA, out=None, write=False)
    s, a = result['snapshot.json'], result['aliases.json']
    assert set(a['legacy_ids']) == {p['id'] for p in json.loads((DATA / 'catalog.json').read_text())['pieces']}
    assert len(s['editions']) == 7
    target = 'part:dominica-iv-adventus/introit'
    lender = a['targets'][target]['entity_id']
    of = a['targets']['of:annunciation/introitus']['entity_id']
    assert lender == of
    assert {i['locator']['pagination'] for i in s['source_items']} >= {'regina', 'pius-x'}
    assert not any(e['id'].startswith('asg_') for e in s['source_items'])


def test_every_mei_record_including_nonapproved_is_referenced():
    s = build(DATA, write=False)['snapshot.json']
    records = list((DATA / 'typeset/mei/records').glob('*.json'))
    refs = {r['locator']['record_path'] for r in s['representations'] if r['kind'] == 'mei'}
    assert refs == {'data/typeset/mei/records/' + p.name for p in records}


def test_upload_plans_and_hashes_do_not_take_identity_ids(tmp_path, monkeypatch):
    """Capture the actual planners with fixture artifacts; never call an uploader."""
    import hashlib
    import inspect
    from types import SimpleNamespace

    from pipeline import publish, upload
    from pipeline.typeset import publish as typeset_publish
    from pipeline.typeset import render
    from pipeline.typeset.mei import publish as mei_publish

    payload = b'pinned raster fixture'
    digest = hashlib.sha256(payload).hexdigest()
    scan_files = []
    for n in range(3):
        path = tmp_path / f'scan-{n}'
        path.write_bytes(payload + bytes([n]))
        scan_files.append(path)
    monkeypatch.setattr(publish, 'slice_systems', lambda *a: [
        SimpleNamespace(ref='noh1/0029/000', sha256=digest, paths=scan_files)])
    text = (DATA / 'typeset/src/vol-5/missa-ix/kyrie_IX.ly').read_text()
    render_hash = render.source_hash(text)
    rendered = tmp_path / 'typeset' / render_hash
    rendered.mkdir(parents=True)
    for name in render.FILES:
        (rendered / name).write_bytes(b'pinned ' + name.encode())
    monkeypatch.setattr(typeset_publish, 'check_file', lambda *a: [])
    monkeypatch.setattr(typeset_publish, 'check_pdf', lambda *a: [])
    plans = []
    def capture(planned, creds):
        assert creds is None
        plans.extend(planned)
        return SimpleNamespace(failed=[], uploaded=0, skipped=0)
    monkeypatch.setattr(upload, 'upload_all', capture)
    mei = b'<mei/>'
    mei_digest = hashlib.sha256(mei).hexdigest()
    artifacts = tmp_path / 'artifacts'
    (artifacts / mei_digest).mkdir(parents=True)
    (artifacts / mei_digest / 'score.mei').write_bytes(mei)
    (artifacts / mei_digest / 'boundaries.json').write_bytes(b'[]\n')
    record = SimpleNamespace(state='approved', artifact_sha256=mei_digest)
    monkeypatch.setattr(mei_publish, 'approval_is_current', lambda *a: True)
    def planned():
        scans = publish.upload_plans('noh1', 29)
        plans.clear()
        assert typeset_publish.publish(rendered.parent)[2] == []
        typeset = [(p.key, hashlib.sha256(p.path.read_bytes()).hexdigest()) for p in plans]
        verified = mei_publish.verify_publish_bundle(artifacts, [record], lambda r: None)
        return {'scan': [(p.key, hashlib.sha256(p.path.read_bytes()).hexdigest()) for p in scans],
                'typeset': typeset, 'mei': verified.files, 'render_hash': render.source_hash(text)}
    before = planned()
    build(DATA, out=tmp_path / 'sidecars')
    after = planned()
    assert before == after
    assert before['scan'][0][0] == f'systems/noh1/0029/000-{digest[:12]}.webp'
    assert {k for k, _ in before['typeset']} == {f'typeset/{render_hash}/{n}' for n in render.FILES}
    assert set(before['mei']) == {f'mei/{mei_digest}/score.mei', f'mei/{mei_digest}/boundaries.json'}
    for function in [publish.r2_key, publish.upload_plans, render.source_hash,
                     typeset_publish.publish, mei_publish.verify_publish_bundle]:
        assert not any('edition' in p for p in inspect.signature(function).parameters)


@pytest.mark.real_sections
def test_replay_never_reads_identity_graph_and_preserves_bytes(tmp_path, monkeypatch):
    import builtins
    import io

    from pipeline import corrections
    from pipeline.identities import build

    def replay():
        with monkeypatch.context() as guard:
            def check_path(path, mode='r'):
                if isinstance(path, (str, bytes, Path)) and ('r' in mode or '+' in mode):
                    p = Path(path.decode() if isinstance(path, bytes) else path)
                    parts = p.parts
                    protected = any(parts[i:i + 2] in (('data', 'identities'), ('build', 'identities'))
                                    for i in range(len(parts) - 1))
                    assert not protected or p.name in ('ledger.json', 'sources.json'), (
                        f'legacy replay tried reading {path}')

            def guarded_open(original):
                def wrapped(path, mode='r', *args, **kwargs):
                    check_path(path, mode)
                    return original(path, mode, *args, **kwargs)
                return wrapped

            original_text = Path.read_text
            def guarded_text(path, *args, **kwargs):
                check_path(path)
                return original_text(path, *args, **kwargs)

            guard.setattr(builtins, 'open', guarded_open(builtins.open))
            guard.setattr(io, 'open', guarded_open(io.open))
            guard.setattr(Path, 'read_text', guarded_text)
            # Guard initial loads as well as the full replay's lazy inputs.
            return corrections._outputs(DATA / 'catalog.base.json', DATA / 'corrections.yml',
                                        DATA / 'catalog.json')[DATA / 'catalog.json']

    before = replay()
    build(DATA, out=tmp_path)
    assert replay() == before
    assert before.encode() == (DATA / 'catalog.json').read_bytes()


def test_every_of_slot_preserves_its_exact_lender_or_missing_state():
    """Wrong slot keys, swapped lenders and guessed missing music must fail."""
    import json

    result = build(DATA, write=False)
    snapshot = result['snapshot.json']
    table = result['aliases.json'].get('of_lenders', {})
    items = {item['id']: item for item in snapshot['source_items']}
    settings = {setting['id']: setting for setting in snapshot['settings']}
    propers = json.loads((DATA / 'ordinary-form-propers.json').read_text())
    assert len(table) == 1016
    missing = 0
    for occasion in propers['occasions']:
        for part in occasion['parts']:
            key = 'of:' + occasion['key'] + '/' + part['slot']
            if part.get('variant'):
                key += ':' + part['variant']
            row = table[key]
            lender = part['lender']
            if lender is None:
                missing += 1
                assert row == {'item_id': None, 'setting_id': None, 'legacy_ref': None,
                               'legacy_target': None, 'state': 'missing'}
                continue
            target = 'part:' + lender['slug'] + '/' + lender['part']
            if lender.get('variant'):
                target += ':' + lender['variant']
            item = items[row['item_id']]
            assert row['legacy_target'] == target
            assert row['legacy_ref'] == lender['ref']
            assert row['item_id'] == result['aliases.json']['targets'][target]['entity_id']
            assert item['origin']['legacy_target'] == target
            assert item['locator']['system_refs'][0] == lender['ref']
            assert item['setting_ids'] == [row['setting_id']]
            assert item['id'] in settings[row['setting_id']]['source_item_ids']
    assert missing == 60
    assert result['migration.json']['of_lender_counts'] == {'resolved': 956, 'missing': 60}
    assert not any(evidence['path'] == 'data/ordinary-form-propers.json'
                   for relation in snapshot['relations'] if relation['kind'] == 'borrows'
                   for evidence in relation['evidence'])


def test_bootstrap_matches_active_allocations_without_cleanup_tombstones(tmp_path):
    """Duplicate import routes must share a seed, without cleanup tombstones."""
    import json
    import shutil

    from pipeline.identities import bootstrap

    current = json.loads((DATA / 'identities/ledger.json').read_text())
    for entry in current['entries']:
        if entry['state'] == 'retired':
            assert entry['changes'][-1]['new']['state'] == 'retired'
            assert entry['changes'][-1]['reason']
        else:
            # A reviewed rebind: a part that moved in its list keeps its ID.
            for change in entry['changes']:
                assert change['reason']
                assert set(change['old']) == set(change['new']) == {'locator', 'row_ordinal', 'legacy_keys'}
    target = tmp_path / 'data'
    def ignore(path, names):
        if Path(path).name == 'identities':
            # aliases.yml names permanent IDs, which a fresh ledger does not have.
            return {'ledger.json', 'snapshot.json', 'aliases.json', 'migration.json', 'aliases.yml'} & set(names)
        return set()
    shutil.copytree(DATA, target, ignore=ignore)
    (tmp_path / 'web/public').mkdir(parents=True)
    shutil.copy(DATA.parent / 'web/public/_redirects', tmp_path / 'web/public/_redirects')
    bootstrap(target)
    fresh = json.loads((target / 'identities/ledger.json').read_text())
    assert all(entry['state'] == 'active' for entry in fresh['entries'])
    # Later allocations have random IDs. Compare the complete active records by
    # birth seed, including links, without rewriting any permanent IDs. Rebind
    # history has no counterpart in a fresh ledger; the bound result must match.
    # A part rebound to another key (an Alleluia that is printed as an Offertory)
    # keeps the seed it was born with; a fresh ledger seeds it from its new key.
    renamed = {old: new for e in current['entries'] if e['state'] == 'active' for change in e['changes']
               for old, new in zip(change['old']['legacy_keys'], change['new']['legacy_keys'], strict=True) if old != new}

    def seed(entry):
        prefix, scan, key = entry['birth_seed'].rpartition('scan:')
        return prefix + scan + renamed.get(key, key)

    def active_records(ledger):
        keys = {e['id']: (e['kind'], seed(e)) for e in ledger['entries']}
        return {keys[e['id']]: {
            **e, 'id': keys[e['id']], 'birth_seed': seed(e), 'changes': [],
            'links': [{**link, 'id': keys[link['id']]} for link in e['links']],
        } for e in ledger['entries'] if e['state'] == 'active'}

    assert active_records(fresh) == active_records(current)
    result = build(target)
    assert result['aliases.json']['targets'][
        'vespers-source:vespers/vespers-noh8.yml:/sunday_office/hymn']['entity_id'] == (
            result['aliases.json']['targets']['hymn-pairing:noh8/0051/004']['entity_id'])
    for ref in ['noh8/0051/004', 'noh8/0178/000']:
        item_id = result['aliases.json']['targets']['hymn-pairing:' + ref]['entity_id']
        settings = [setting for setting in result['snapshot.json']['settings']
                    if item_id in setting['source_item_ids']]
        assert len(settings) == 1


@pytest.mark.parametrize('directory', ['data/identities', 'build/identities'])
@pytest.mark.parametrize('method', ['open', 'read_text'])
def test_replay_guard_catches_graph_reads_during_initial_loads(tmp_path, monkeypatch, directory, method):
    from pipeline import corrections

    forbidden = tmp_path / directory / 'unexpected.json'
    forbidden.parent.mkdir(parents=True)
    forbidden.write_text('{}')
    original = corrections.load_base

    def injected_read(*args, **kwargs):
        if method == 'open':
            with open(forbidden) as stream:
                stream.read()
        else:
            forbidden.read_text()
        return original(*args, **kwargs)

    monkeypatch.setattr(corrections, 'load_base', injected_read)
    with pytest.raises(AssertionError, match='legacy replay tried reading'):
        test_replay_never_reads_identity_graph_and_preserves_bytes(tmp_path, monkeypatch)


def test_visitation_paschal_alleluia_old_name_resolves_to_the_fourth_of_july():
    from pipeline.identities import resolve_target

    old = resolve_target('part:in-visitatione-b-mariae-virginis/alleluia:paschal', DATA)
    now = resolve_target('part:infra-octavam-ss-petri-et-pauli/alleluia', DATA)
    assert old['entity_id'] == now['entity_id']
