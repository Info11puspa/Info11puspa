import fs from 'node:fs';

const query = `query($login:String!) {
  user(login:$login) {
    login
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
    }
    repositories(first:100, ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC) {
      nodes { stargazerCount }
    }
  }
}`;

let data;
if (process.argv[2]) {
  data = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
} else {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is required');
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-stats' },
    body: JSON.stringify({ query, variables: { login: 'Info11puspa' } })
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}`);
  data = await response.json();
}
if (data.errors?.length) throw new Error(JSON.stringify(data.errors));
const user = data.data.user;
if (!user) throw new Error('GitHub user missing');
const c = user.contributionsCollection;
const weeks = c.contributionCalendar.weeks;
const days = weeks.flatMap(w => w.contributionDays);
const total = c.contributionCalendar.totalContributions;
const stars = user.repositories.nodes.reduce((n,r) => n + r.stargazerCount, 0);
const fill = n => n === 0 ? '#24334b' : n === 1 ? '#1c817a' : n < 4 ? '#2db9a8' : n < 7 ? '#62dbc2' : '#a0f5de';
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const out = new URL('../', import.meta.url).pathname;
const target = new URL('../', import.meta.url);
const write = (name,content) => fs.writeFileSync(new URL(name,target),content);
const base = `<style>text{font-family:Segoe UI,Arial,sans-serif}.title{font-size:28px;font-weight:700;fill:#f4f7ff}.label{font-size:18px;fill:#c4d5e5}.small{font-size:14px;fill:#a9bfd3}.value{font-size:38px;font-weight:750;fill:#a1f2e5}</style>`;

let months = '';
for (let i=0;i<weeks.length;i++) {
  const first = weeks[i].contributionDays[0];
  if (first && new Date(first.date+'T00:00:00Z').getUTCDate() <= 7) {
    const m = new Date(first.date+'T00:00:00Z').toLocaleString('en-US',{month:'short',timeZone:'UTC'});
    months += `<text x="${75+i*17}" y="111" class="small">${m}</text>`;
  }
}
let cells='';
for(let w=0;w<weeks.length;w++){
 for(let d=0;d<weeks[w].contributionDays.length;d++){
  const day=weeks[w].contributionDays[d];
  const y=126+new Date(day.date+'T00:00:00Z').getUTCDay()*17;
  cells+=`<rect x="${75+w*17}" y="${y}" width="13" height="13" rx="3" fill="${fill(day.contributionCount)}"><title>${esc(day.date)}: ${day.contributionCount} contributions</title></rect>`;
 }
}
const activity=`<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="285" viewBox="0 0 1040 285" role="img" aria-label="GitHub contribution activity over the past year"><rect width="1040" height="285" rx="18" fill="#14263f"/>${base}<text x="35" y="48" class="title">▧ Contribution Activity</text><text x="1000" y="48" class="label" text-anchor="end">${total} contributions in the past year</text><line x1="35" y1="66" x2="1005" y2="66" stroke="#44627c"/>${months}<text x="34" y="153" class="small">Mon</text><text x="34" y="187" class="small">Wed</text><text x="34" y="221" class="small">Fri</text>${cells}<text x="858" y="268" class="small">Less</text>${[0,1,2,4,8].map((n,i)=>`<rect x="${894+i*18}" y="254" width="13" height="13" rx="3" fill="${fill(n)}"/>`).join('')}<text x="1000" y="268" class="small">More</text></svg>`;
write('contribution-activity.svg',activity);

const byDate=new Map(days.map(d=>[d.date,d.contributionCount]));
let longest=0,run=0;
for(const d of days){run=d.contributionCount?run+1:0;longest=Math.max(longest,run)}
let current=0;
for(let i=days.length-1;i>=0;i--){if(days[i].contributionCount){current++;continue}if(i===days.length-1)continue;break}
const items=[['Contributions',total,'past year'],['Commits',c.totalCommitContributions,'past year'],['Pull requests',c.totalPullRequestContributions,'past year'],['Issues',c.totalIssueContributions,'past year'],['Public repo stars',stars,'total'],['Longest streak',longest,'days']];
let cards='';
items.forEach(([label,value,sub],i)=>{const x=35+(i%3)*330,y=76+Math.floor(i/3)*110;cards+=`<rect x="${x}" y="${y}" width="312" height="96" rx="13" fill="#1d344e" stroke="#36546f"/><text x="${x+18}" y="${y+29}" class="label">${esc(label)}</text><text x="${x+18}" y="${y+70}" class="value">${value}</text><text x="${x+290}" y="${y+70}" text-anchor="end" class="small">${esc(sub)}</text>`});
const stats=`<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="310" viewBox="0 0 1040 310" role="img" aria-label="GitHub profile statistics"><rect width="1040" height="310" rx="18" fill="#14263f"/>${base}<text x="35" y="48" class="title">⚡ GitHub Stats</text><text x="1000" y="48" class="label" text-anchor="end">Current streak: ${current} days</text>${cards}</svg>`;
write('github-stats.svg',stats);
console.log(JSON.stringify({total,stars,longest,current,days:days.length}));
