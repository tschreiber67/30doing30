// Regenerates the milestone table from the details in docs/ROADMAP.md:
// the table inside ROADMAP.md, docs/milestones.csv, docs/milestones.json
// and the milestone table in README.md.
//   npm run roadmap
import fs from 'node:fs';

const ROADMAP = 'docs/ROADMAP.md';
const src = fs.readFileSync(ROADMAP, 'utf8');
const details = src.slice(src.indexOf('\n---\n'));

// Keep any status already tracked in milestones.json.
const previous = fs.existsSync('docs/milestones.json')
  ? new Map(JSON.parse(fs.readFileSync('docs/milestones.json', 'utf8')).milestones.map((m) => [m.milestone, m.status]))
  : new Map();

let phase = null;
let cur = null;
const items = [];
const push = () => {
  if (cur) items.push(cur);
  cur = null;
};
for (const line of details.split(/\r?\n/)) {
  let m;
  if ((m = line.match(/^## Phase (\d+): (.+)$/))) {
    push();
    phase = { n: Number(m[1]), name: m[2] };
  } else if (line.startsWith('## ')) {
    push();
    phase = null;
  } else if (phase && (m = line.match(/^\*\*(M\d+(?:-M\d+)?)\. (.+?)\*\*$/))) {
    push();
    cur = { milestone: m[1], phase: phase.n, phaseName: phase.name, title: m[2], goal: '', build: '', doneWhen: '', dependsOn: [], start: '' };
  } else if (cur && (m = line.match(/^- (Goal|Build|Done when|Depends|Starting scope): (.+)$/))) {
    const value = m[2][0].toUpperCase() + m[2].slice(1);
    if (m[1] === 'Goal') cur.goal = value;
    else if (m[1] === 'Build') cur.build = value;
    else if (m[1] === 'Done when') cur.doneWhen = value;
    else if (m[1] === 'Starting scope') cur.start = m[2].replace(/\.$/, '');
    else cur.dependsOn = m[2].replace(/\.$/, '').split(/,\s*/);
  }
}
push();

// A range heading ("M42-M44. Founder arcs (founders 1-10, 11-20, 21-30)") is one milestone per group.
const rows = [];
for (const it of items) {
  const range = it.milestone.match(/^M(\d+)-M(\d+)$/);
  if (!range) {
    rows.push(it);
    continue;
  }
  const groups = it.title.match(/\(([^)]+)\)/)[1].replace(/^founders /, '').split(/,\s*/);
  const base = it.title.replace(/\s*\(.*\)$/, '');
  for (let n = Number(range[1]), i = 0; n <= Number(range[2]); n++, i++) {
    rows.push({ ...it, milestone: `M${String(n).padStart(2, '0')}`, title: `${base}: founders ${groups[i]}`, goal: `Personal storylines for founders ${groups[i]}.` });
  }
}
for (const r of rows) r.status = previous.get(r.milestone) ?? 'planned';

const deps = (r) => r.dependsOn.join(', ') || '-';
const start = (r) => (r.start ? 'Start' : '');

const table = [
  '| Phase | Milestone | Title | Depends on | Start | Status |',
  '|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.phase}. ${r.phaseName} | ${r.milestone} | ${r.title} | ${deps(r)} | ${start(r)} | ${r.status} |`),
].join('\n');
fs.writeFileSync(
  ROADMAP,
  src.replace(/<!-- milestone-table:start -->[\s\S]*?<!-- milestone-table:end -->/, `<!-- milestone-table:start -->\n## Milestone table\n\n${table}\n<!-- milestone-table:end -->`),
);

const fields = ['milestone', 'phase', 'phaseName', 'title', 'goal', 'build', 'doneWhen', 'dependsOn', 'start', 'status'];
fs.writeFileSync('docs/milestones.json', JSON.stringify({ project: '30 Doing 30', milestones: rows.map((r) => Object.fromEntries(fields.map((f) => [f, r[f]]))) }, null, 2) + '\n');
const esc = (v) => `"${String(Array.isArray(v) ? v.join(' ') : v).replace(/"/g, '""')}"`;
fs.writeFileSync('docs/milestones.csv', '﻿' + [fields.join(','), ...rows.map((r) => fields.map((f) => esc(r[f])).join(','))].join('\r\n') + '\r\n');

const phases = [...new Set(rows.map((r) => r.phase))].map((p) => {
  const rs = rows.filter((r) => r.phase === p);
  return `| ${p}. ${rs[0].phaseName} | ${rs[0].milestone}-${rs[rs.length - 1].milestone} | ${rs.length} |`;
});
const readmeTables = `<!-- readme-milestones:start -->
| Phase | Milestones | Count |
|---|---|---|
${phases.join('\n')}

### Milestones by phase

| Phase | Milestone | Title | Depends on | Start |
|---|---|---|---|---|
${rows.map((r) => `| ${r.phase}. ${r.phaseName} | ${r.milestone} | ${r.title} | ${deps(r)} | ${start(r)} |`).join('\n')}
<!-- readme-milestones:end -->`;
const readme = fs.readFileSync('README.md', 'utf8');
if (!readme.includes('<!-- readme-milestones:start -->')) throw new Error('README is missing the readme-milestones markers');
fs.writeFileSync(
  'README.md',
  readme
    .replace(/<!-- readme-milestones:start -->[\s\S]*?<!-- readme-milestones:end -->/, readmeTables)
    .replace(/\*\*\d+ milestones in ten phases\*\*/, `**${rows.length} milestones in ten phases**`),
);
console.log(`${rows.length} milestones, ${rows.filter((r) => r.start).length} in starting scope`);
