#!/usr/bin/env node
// Validate every entry in projects/ and the collections in collections.json.
//
// Usage: node scripts/validate.mjs [--offline] [--all | --only <ids>] [--dir <path>] [--collections <file>]
//                                  [--summary <file> [--summary-skip <codes>]]
//   --offline            skip online repository checks
//   --all                online-check every entry (default when --only is not given)
//   --only <ids>         online-check only these comma-separated ids (at most MAX_ONLY)
//   --dir <path>         validate a different projects directory (used by tests and check-repos.yml)
//   --collections <file> check this collections file against the directory. Defaults to
//                        collections.json for projects/ and to none for any other --dir
//   --summary <file>     write a Markdown summary of all problems (used by the workflows)
//   --summary-skip <codes> leave problems with these comma-separated codes out of the summary,
//                        such as no-releases,unverified (codes in hosts.mjs). The log keeps them.
//
// Env: GITHUB_TOKEN is required to check github.com repos. CODEBERG_TOKEN is
// optional for codeberg.org repos (anonymous access works, with lower limits).
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { checkRepo } from './hosts.mjs';
import { PROJECTS_DIR, displayPath, loadAndCheckProjects, markdownSummary } from './lib.mjs';

// Caps API traffic per manual PR check; a real contribution adds one or two files.
const MAX_ONLY = 10;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const offline = flag('--offline');
const only = option('--only')?.split(',').map((s) => s.trim()).filter(Boolean);
const dir = option('--dir') ? path.resolve(option('--dir')) : PROJECTS_DIR;
const collectionsFile = option('--collections') ? path.resolve(option('--collections')) : undefined;
const summaryFile = option('--summary');
const summarySkip = option('--summary-skip')?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
const tokens = { GITHUB_TOKEN: process.env.GITHUB_TOKEN, CODEBERG_TOKEN: process.env.CODEBERG_TOKEN };
const inActions = process.env.GITHUB_ACTIONS === 'true';

const { projects, collections, problems } = await loadAndCheckProjects(dir, { collectionsFile });

if (offline) {
  console.log('Online checks skipped (--offline).');
} else if (only && !flag('--all') && only.length > MAX_ONLY) {
  problems.push({
    file: dir,
    severity: 'error',
    message: `${only.length} entries changed; online checks are limited to ${MAX_ONLY} per run. Please split the pull request.`,
  });
} else {
  const targets = only && !flag('--all') ? projects.filter((p) => only.includes(p.data.id)) : projects;
  console.log(`Running online checks for ${targets.length} of ${projects.length} entr${projects.length === 1 ? 'y' : 'ies'}.`);
  for (const p of targets) problems.push(...(await checkRepo(p, { tokens })));
}

report(problems, projects.length, collections.length);
if (summaryFile) await writeFile(summaryFile, markdownSummary(problems, { skip: summarySkip }));
process.exit(problems.some((p) => p.severity === 'error') ? 1 : 0);

// ---------------------------------------------------------------------------

function escapeAnnotation(s, isProperty = false) {
  let r = String(s).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  if (isProperty) r = r.replaceAll(':', '%3A').replaceAll(',', '%2C');
  return r;
}

function report(list, count, collectionCount) {
  for (const p of list) {
    const rel = displayPath(p.file);
    const line = `${p.severity === 'error' ? 'ERROR' : 'WARNING'} ${rel}: ${p.message}`;
    (p.severity === 'error' ? console.error : console.log)(line);
    if (inActions) console.log(`::${p.severity} file=${escapeAnnotation(rel, true)}::${escapeAnnotation(p.message)}`);
  }
  const errors = list.filter((p) => p.severity === 'error').length;
  const warnings = list.length - errors;
  console.log(`\nChecked ${count} valid entr${count === 1 ? 'y' : 'ies'} and ${collectionCount} valid collection(s): ${errors} error(s), ${warnings} warning(s).`);
}
