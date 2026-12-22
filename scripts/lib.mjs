// Shared helpers for validate.mjs and build-site.mjs.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROJECTS_DIR = path.join(ROOT, 'projects');
export const SCHEMA_PATH = path.join(ROOT, 'schema', 'project.schema.json');
export const COLLECTIONS_PATH = path.join(ROOT, 'collections.json');
export const COLLECTIONS_SCHEMA_PATH = path.join(ROOT, 'schema', 'collections.schema.json');

/** Escape a value for safe use in HTML text and quoted attribute values. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Path shown in messages and annotations, relative to the repo root. */
export function displayPath(file) {
  const rel = path.relative(ROOT, file);
  return rel.startsWith('..') ? file : rel.split(path.sep).join('/');
}

/**
 * Markdown table of problems for a workflow summary or the link-check issue. Empty when none is left.
 * `skip` lists problem codes to leave out; the log and annotations still show them.
 */
export function markdownSummary(list, { skip = [] } = {}) {
  const shown = list.filter((p) => !skip.includes(p.code));
  if (shown.length === 0) return '';
  const rows = shown.map((p) => `| ${p.severity} | \`${displayPath(p.file)}\` | ${p.message.replaceAll('|', '\\|')} |`);
  return ['| Severity | File | Problem |', '|---|---|---|', ...rows, ''].join('\n');
}

let cachedValidators;
async function getValidators() {
  if (!cachedValidators) {
    // verbose: errors carry the offending value, used in the tag and duplicate messages.
    const ajv = new Ajv2020({ allErrors: true, strict: true, verbose: true });
    addFormats(ajv);
    const load = async (file) => ajv.compile(JSON.parse(await readFile(file, 'utf8')));
    cachedValidators = { project: await load(SCHEMA_PATH), collections: await load(COLLECTIONS_SCHEMA_PATH) };
  }
  return cachedValidators;
}

/** Validator for one projects/<id>.json entry. */
export async function getSchemaValidator() {
  return (await getValidators()).project;
}

/** Turn an Ajv error into a readable one-line message. */
function formatAjvError(err) {
  const where = err.instancePath || '/';
  switch (err.keyword) {
    case 'additionalProperties':
      return `${where} has unknown property "${err.params.additionalProperty}"`;
    case 'required':
      return `${where} is missing required property "${err.params.missingProperty}"`;
    case 'enum':
      if (/^\/tags\/\d+$/.test(where)) return `${where} ${JSON.stringify(err.data)} is not a known tag. Use one of: ${err.params.allowedValues.join(', ')}`;
      return `${where} must be one of: ${err.params.allowedValues.map((v) => JSON.stringify(v)).join(', ')}`;
    case 'const':
      return `${where} must be ${JSON.stringify(err.params.allowedValue)}`;
    case 'uniqueItems':
      return `${where} lists ${JSON.stringify(err.data[err.params.i])} more than once`;
    case 'minItems':
    case 'maxItems':
      if (where === '/tags') return `${where} must list 1 to 4 tags (leave the field out if none fit)`;
      if (/^\/collections\/\d+\/projects$/.test(where)) return `${where} must list at least one project id`;
      return `${where} ${err.message}`;
    case 'pattern':
      if (/(^|\/)description$/.test(where)) return `${where} must be a single line (no newlines)`;
      if (where === '/repo') return `${where} must look like https://github.com/<owner>/<repo> or https://codeberg.org/<owner>/<repo> (no trailing slash or sub-paths)`;
      if (/\/url$/.test(where)) return `${where} must start with https://`;
      return `${where} must match pattern ${err.params.pattern}`;
    case 'not':
      if (where === '/repo') return `${where} must not end in ".git"`;
      if (/^\/collections\/\d+\/id$/.test(where)) return `${where} must not be "all" or "community" (reserved for page tabs)`;
      return `${where} ${err.message}`;
    default:
      return `${where} ${err.message}`;
  }
}

/**
 * Check a collections file against the schema and against the ids in the
 * projects directory. Membership checks run even when the schema fails, so
 * every problem is reported in one run. Returns the collections only when the
 * file is fully valid, otherwise [].
 */
async function checkCollections(file, dir, knownIds, error) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (err) {
    error(file, `cannot read collections file: ${err.message}`);
    return [];
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    error(file, `invalid JSON: ${err.message}`);
    return [];
  }

  let failures = 0;
  const fail = (message) => {
    failures += 1;
    error(file, message);
  };

  const { collections: validate } = await getValidators();
  if (!validate(data)) for (const err of validate.errors) fail(formatAjvError(err));

  const list = Array.isArray(data?.collections) ? data.collections : [];
  const firstIndex = new Map();
  list.forEach((c, i) => {
    if (typeof c?.id === 'string') {
      if (firstIndex.has(c.id)) fail(`/collections/${i}/id "${c.id}" is already used by /collections/${firstIndex.get(c.id)}`);
      else firstIndex.set(c.id, i);
    }
    if (!Array.isArray(c?.projects)) return;
    c.projects.forEach((id, k) => {
      if (typeof id === 'string' && !knownIds.has(id)) {
        fail(`/collections/${i}/projects/${k} "${id}" has no entry: expected ${displayPath(path.join(dir, `${id}.json`))}`);
      }
    });
  });

  return failures === 0 ? list : [];
}

/**
 * Load every file in a projects directory and run all offline checks.
 * `collectionsFile` defaults to the root collections.json for the real
 * projects/ directory and to none for any other directory (fixtures, PR checks).
 * Returns {
 *   projects: [{ file, data }], collections: [...], problems: [{ file, severity, message }]
 * }. `projects` only contains entries that parsed and passed schema validation;
 * `collections` is [] unless the collections file is fully valid.
 */
export async function loadAndCheckProjects(dir = PROJECTS_DIR, { collectionsFile } = {}) {
  const validate = await getSchemaValidator();
  const problems = [];
  const projects = [];
  const error = (file, message) => problems.push({ file, severity: 'error', message });
  if (collectionsFile === undefined) {
    // path.relative, not ===: it ignores drive-letter case on Windows.
    collectionsFile = path.relative(PROJECTS_DIR, path.resolve(dir)) === '' ? COLLECTIONS_PATH : null;
  }

  let names;
  try {
    names = (await readdir(dir, { withFileTypes: true }))
      .filter((d) => !d.name.startsWith('.'))
      .map((d) => ({ name: d.name, isFile: d.isFile() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    error(dir, `cannot read projects directory: ${err.message}`);
    return { projects, collections: [], problems };
  }

  // Every <id>.json file counts as a known id for collections, valid or not, so a
  // broken entry isn't reported a second time as missing from collections.json.
  const knownIds = new Set(names.filter((n) => n.isFile && n.name.endsWith('.json')).map((n) => n.name.slice(0, -'.json'.length)));

  for (const { name, isFile } of names) {
    const file = path.join(dir, name);
    if (!isFile || !name.endsWith('.json')) {
      error(file, 'only *.json files are allowed in projects/');
      continue;
    }

    let data;
    try {
      data = JSON.parse(await readFile(file, 'utf8'));
    } catch (err) {
      error(file, `invalid JSON: ${err.message}`);
      continue;
    }

    let ok = true;
    if (!validate(data)) {
      ok = false;
      for (const err of validate.errors) error(file, formatAjvError(err));
    }

    const expectedId = name.slice(0, -'.json'.length);
    if (data && typeof data === 'object' && data.id !== expectedId) {
      ok = false;
      error(file, `/id must equal the filename without .json ("${expectedId}"), got ${JSON.stringify(data.id)}`);
    }

    if (ok) projects.push({ file, data });
  }

  // Duplicate repo + platform (repo compared case-insensitively). Duplicate ids
  // are impossible once id === filename holds.
  const seen = new Map();
  for (const p of projects) {
    const key = `${p.data.repo.toLowerCase()}|${p.data.platform}`;
    const first = seen.get(key);
    if (first) {
      error(p.file, `/repo ${p.data.repo} is already listed for platform "${p.data.platform}" in ${displayPath(first.file)}`);
    } else {
      seen.set(key, p);
    }
  }

  const collections = collectionsFile ? await checkCollections(collectionsFile, dir, knownIds, error) : [];
  return { projects, collections, problems };
}
