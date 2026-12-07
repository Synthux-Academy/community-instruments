// Run with `npm test`. Fixtures live in test/fixtures/, never in projects/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeHtml, getSchemaValidator } from '../scripts/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = (name) => path.join(ROOT, 'test', 'fixtures', name);
const env = { ...process.env, GITHUB_TOKEN: '', CODEBERG_TOKEN: '', GITHUB_ACTIONS: '' };

function run(script, ...args) {
  return spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], { cwd: ROOT, env, encoding: 'utf8' });
}

function build(dir, ...extra) {
  const out = mkdtempSync(path.join(tmpdir(), 'synthux-site-'));
  const res = run('build-site.mjs', '--dir', dir, '--out', out, ...extra);
  return { res, out, html: res.status === 0 ? readFileSync(path.join(out, 'index.html'), 'utf8') : '' };
}

test('real projects/ directory validates and builds', () => {
  assert.equal(run('validate.mjs', '--offline').status, 0);
  const { res, out } = build(path.join(ROOT, 'projects'));
  assert.equal(res.status, 0, res.stderr);
  const json = JSON.parse(readFileSync(path.join(out, 'projects.json'), 'utf8'));
  assert.equal(json.schema_version, 1);
  assert.ok(Array.isArray(json.projects) && json.projects.length > 0);
  rmSync(out, { recursive: true });
});

test('contributor template in templates/ stays valid', () => {
  const res = run('validate.mjs', '--offline', '--dir', path.join(ROOT, 'templates'));
  assert.equal(res.status, 0, res.stdout + res.stderr);
});

test('broken entries report every problem in one run', () => {
  const res = run('validate.mjs', '--offline', '--dir', fixture('broken'));
  assert.equal(res.status, 1);
  const expected = [
    /Bad_Slug\.json: \/id must match pattern/,
    /bad-repo\.json: \/repo must not end in "\.git"/,
    /extra-prop\.json: \/ has unknown property "banana"/,
    /id-mismatch\.json: \/id must equal the filename/,
    /missing-field\.json: \/ is missing required property "description"/,
    /not-json\.json: invalid JSON/,
    /notes\.txt: only \*\.json files are allowed/,
    /unknown-platform\.json: \/platform must be one of/,
    /dup-b\.json: \/repo .* is already listed for platform "touch"/,
    /unsupported-host\.json: \/repo must look like https:\/\/github\.com/,
    /unknown-tag\.json: \/tags\/1 "banjo" is not a known tag\. Use one of: synth, fx,/,
    /dup-tag\.json: \/tags lists "fx" more than once/,
    /too-many-tags\.json: \/tags must list 1 to 4 tags/,
    /bad-path\.json: \/path must be a folder relative to the repository root/,
    /mono-c\.json: \/repo https:\/\/github\.com\/A\/Mono with \/path "touchtape" is already listed for platform "touch" in test\/fixtures\/broken\/mono-a\.json/,
  ];
  for (const re of expected) assert.match(res.stderr, re);
  // Same repo on a different platform is allowed, and so is a different folder of one repo.
  assert.doesNotMatch(res.stderr, /dup-c\.json/);
  assert.doesNotMatch(res.stderr, /mono-b\.json/);
});

test('path accepts relative folders and rejects anything that could leave the repository', async () => {
  const validate = await getSchemaValidator();
  const entry = (p) => ({
    schema_version: 1, id: 'x-x', name: 'X', description: 'd', author: { name: 'A' },
    repo: 'https://github.com/a/b', path: p, platform: 'touch',
  });
  for (const ok of ['touchtape', 'touch-ping', 'firmware/touch', 'v1.2/build_3']) {
    assert.equal(validate(entry(ok)), true, ok);
  }
  for (const bad of ['', '/touchtape', 'touchtape/', '..', '../up', 'a/../b', 'a//b', '.hidden', 'a/.git', 'with space', 'a\\b', 'tree/main?x=1']) {
    assert.equal(validate(entry(bad)), false, JSON.stringify(bad));
  }
});

test('tags and path entries validate and build', () => {
  const res = run('validate.mjs', '--offline', '--dir', fixture('tagged'));
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { res: built, out } = build(fixture('tagged'));
  assert.equal(built.status, 0, built.stderr);
  rmSync(out, { recursive: true });
});

test('a valid collections file passes against its projects directory', () => {
  const res = run('validate.mjs', '--offline', '--dir', fixture('tagged'), '--collections', fixture('collections/valid.json'));
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.match(res.stdout, /Checked 3 valid entries and 2 valid collection\(s\)/);
});

test('a broken collections file reports every problem in one run', () => {
  const res = run('validate.mjs', '--offline', '--dir', fixture('tagged'), '--collections', fixture('collections/broken.json'));
  assert.equal(res.status, 1);
  const expected = [
    /broken\.json: \/collections\/0\/projects lists "plain" more than once/,
    /broken\.json: \/collections\/0\/projects\/1 "missing-one" has no entry: expected test\/fixtures\/tagged\/missing-one\.json/,
    /broken\.json: \/collections\/1\/id "cohort-a" is already used by \/collections\/0/,
    /broken\.json: \/collections\/2\/id must not be "all" or "community"/,
    /broken\.json: \/collections\/2 has unknown property "colour"/,
    /broken\.json: \/collections\/3\/projects must list at least one project id/,
    /broken\.json: \/collections\/3\/url must start with https:\/\//,
    /broken\.json: \/collections\/3\/featured must be boolean/,
  ];
  for (const re of expected) assert.match(res.stderr, re);
  const { res: built } = build(fixture('tagged'), '--collections', fixture('collections/broken.json'));
  assert.equal(built.status, 1);
});

test('collections file is required once given, and other directories skip the root one', () => {
  const missing = run('validate.mjs', '--offline', '--dir', fixture('tagged'), '--collections', fixture('collections/nope.json'));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /nope\.json: cannot read collections file/);
  // Without --collections, a fixture directory is not checked against the root collections.json.
  assert.match(run('validate.mjs', '--offline', '--dir', fixture('tagged')).stdout, /and 0 valid collection\(s\)/);
});

test('GitHub annotations are emitted in Actions', () => {
  const res = spawnSync(process.execPath, ['scripts/validate.mjs', '--offline', '--dir', fixture('broken')], {
    cwd: ROOT, env: { ...env, GITHUB_ACTIONS: 'true' }, encoding: 'utf8',
  });
  assert.match(res.stdout, /^::error file=test\/fixtures\/broken\/extra-prop\.json::/m);
});

test('build refuses invalid data', () => {
  const { res } = build(fixture('broken'));
  assert.equal(res.status, 1);
  assert.match(res.stderr, /Build aborted/);
});

test('HTML-significant characters render as inert text', () => {
  const { res, html } = build(fixture('xss'));
  assert.equal(res.status, 0, res.stderr);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /<b>Mallory/);
  assert.match(html, /&lt;script&gt;alert\(&#39;name&#39;\)&lt;\/script&gt;/);
  assert.match(html, /href="https:\/\/example\.com\/\?a=1&amp;b=&#39;x&#39;"/);
});

test('page has no scripts or external resources', () => {
  const { html } = build(path.join(ROOT, 'projects'));
  assert.doesNotMatch(html, /<script|<link|<img|<iframe|@import|url\(|src=/i);
  for (const a of html.match(/<a [^>]*>/g)) {
    assert.match(a, /target="_blank"/);
    assert.match(a, /rel="noopener noreferrer"/);
  }
});

test('empty directory shows the empty state', () => {
  const empty = mkdtempSync(path.join(tmpdir(), 'synthux-empty-'));
  const { res, html } = build(empty);
  assert.equal(res.status, 0, res.stderr);
  assert.match(html, /No projects are listed yet/);
  assert.doesNotMatch(html, /<table/);
});

test('optional reserved firmware block stays valid', () => {
  assert.equal(run('validate.mjs', '--offline', '--dir', fixture('future')).status, 0);
});

test('escapeHtml escapes all special characters', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});


test('GitHub and Codeberg repos are both accepted, and do not collide as duplicates', () => {
  const res = run('validate.mjs', '--offline', '--dir', fixture('hosts'));
  assert.equal(res.status, 0, res.stderr);
});

test('--only is capped to keep manual PR checks cheap', () => {
  const ids = Array.from({ length: 11 }, (_, i) => `id-${i}`).join(',');
  const res = run('validate.mjs', '--dir', fixture('hosts'), '--only', ids);
  assert.equal(res.status, 1);
  assert.match(res.stderr, /11 entries changed; online checks are limited to 10/);
});
