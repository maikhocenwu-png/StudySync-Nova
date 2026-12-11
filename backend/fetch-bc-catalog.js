// Downloads the official Brooklyn College undergraduate course list and saves it as data/bc-catalog.json.
// Source: the college's public online bulletin (https://brooklyn-undergraduate-preview.catalog.cuny.edu/courses),
// which loads its data from the Coursedog catalog service.
//
// Run it once:  node fetch-bc-catalog.js
// It only READS from the web and writes one local file. It does not touch your database.
// Needs Node 18 or newer (for the built-in fetch).

const fs = require('node:fs');
const path = require('node:path');

const CATALOG_ID = 'mjd8vUckBzuKeAO0Mkh3';
const BASE = 'https://app.coursedog.com/api/v1/cm/bkl01/courses/search/%24filters';
const COLUMNS = ['displayName', 'description', 'name', 'longName', 'courseNumber', 'subjectCode', 'code', 'career',
  'status', 'credits', 'departments'].join('%2C');
const PAGE = 1000;

// "ACCT. 2001" and "ACCT 2001" are the same course: store the version without the period
const normalizeCode = (s) => String(s || '').replace(/\./g, '').replace(/\s+/g, ' ').trim();

// Placeholder rows (generic electives, transfer credit, test codes) are not real classes to study
const PLACEHOLDER_SUBJECTS = /^(UNAS|UNASN|STABD|STABN|PERM|WIU|XCRC|SPCL|ELEC|GTWY|CDSK|COPT|DEPR|FC..|RC..|PWKF|TWKF|PIMA)\b/;

// Hidden on the college website for other reasons (workshops and one course it does not list)
const NOT_ON_WEBSITE = new Set(['DESW 1010', 'DESW 2000', 'DESW 2020', 'ESLR 1020', 'FINC 2300']);

function isRealCourse(row) {
  if (!/^[A-Z]+ \d{4}[A-Z]?$/.test(row.code)) return false;           // drops 1000ER, W1000, X1 ...
  if (PLACEHOLDER_SUBJECTS.test(row.code)) return false;
  if (/^(Elective|Transfer)/i.test(row.description) && row.description.length < 20) return false;
  // Generic elective / transfer-credit entries (ACCT 1000E, ENGL 1002E, ...) and a few workshops are not real classes;
  // the college's own website does not list them either
  if (NOT_ON_WEBSITE.has(row.code)) return false;
  if (/\d{4}[AERX]$/.test(row.code) && /\b(elective|elect|elec|credits?|transfer|skills)\b/i.test(row.name)) return false;
  return true;
}

function toRow(c) {
  const dept = c.departments && c.departments[0] && c.departments[0].displayName;
  const credits = c.credits && c.credits.creditHours ? c.credits.creditHours.min : null;
  return {
    code: normalizeCode(c.code),
    // longName is the full title ("Environmental Aspects of Urban Soils"); name is a short registrar
    // abbreviation ("Env Aspects of Urban Soils"), so it is only the fallback
    name: String(c.longName || c.name || '').replace(/\s+/g, ' ').trim(),
    department: dept || 'Other',
    credits: credits === null || credits === undefined ? null : String(credits),
    description: String(c.description || '').replace(/\s+/g, ' ').trim().slice(0, 450),
    effective: c.effectiveStartDate || ''
  };
}

async function getPage(skip) {
  const url = `${BASE}?catalogId=${CATALOG_ID}&orderBy=code&formatDependents=false` +
    `&effectiveDatesRange=2027-08-26%2C2027-08-26&ignoreEffectiveDating=false&ignoreTotalCount=false` +
    `&columns=${COLUMNS}&skip=${skip}&limit=${PAGE}`;
  const res = await fetch(url, {
    headers: {
      Origin: 'https://brooklyn-undergraduate-preview.catalog.cuny.edu',
      Referer: 'https://brooklyn-undergraduate-preview.catalog.cuny.edu/'
    }
  });
  if (!res.ok) throw new Error(`The catalog service answered ${res.status}`);
  return res.json();
}

async function main() {
  let all = [];
  let total = Infinity;
  for (let skip = 0; skip < total; skip += PAGE) {
    const page = await getPage(skip);
    total = page.listLength;
    all = all.concat(page.data);
    console.log(`Downloaded ${all.length} of ${total} catalog rows`);
  }

  // Keep active undergraduate courses; when a code appears more than once, keep the newest version
  const newest = new Map();
  for (const c of all) {
    if (c.career !== 'Undergraduate' || c.status !== 'Active') continue;
    const row = toRow(c);
    const prev = newest.get(row.code);
    if (!prev || row.effective > prev.effective) newest.set(row.code, row);
  }

  const courses = [...newest.values()]
    .filter((r) => r.name && isRealCourse(r))
    .map(({ effective, ...rest }) => rest)
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));

  const outDir = path.join(__dirname, 'data');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'bc-catalog.json'), JSON.stringify(courses));
  const departments = new Set(courses.map((c) => c.department));
  console.log(`Saved ${courses.length} courses from ${departments.size} departments to data/bc-catalog.json`);
}

main().catch((err) => { console.error('Could not download the catalog:', err.message); process.exit(1); });
