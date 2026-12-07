'use strict';

const WorkforceOccupations = (database => {
const byCode = new Map(database.roles.map(role => [role.code, role]));
// Local phrasing is kept separate from the licensed source mappings.
const localTitles = {
  '15-1253.00': ['software QA tester', 'QA tester'],
  '15-1299.09': ['technical program manager', 'IT program manager'],
  '13-1082.00': ['project manager'],
  '53-3032.00': ['CDL', 'Class A CDL', 'CDL Class A', 'CDL Class A driver', 'Class A CDL driver', 'CDL Class A license driver', 'truck driver class A'],
  '47-2061.00': ['construction worker'],
  '47-2031.00': ['carpenter'],
  '47-2111.00': ['electrician'],
  '47-2152.00': ['sprinkler fitter', 'fire sprinkler fitter', 'pipefitter'],
  '29-1292.00': ['dental hygienist']
};
const clean = value => value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const names = new Map();
function add(value, role, weight, matchType) {
  const key = clean(value);
  if (!key) return;
  if (!names.has(key)) names.set(key,new Map());
  const list = names.get(key);
  if (!list.has(role.code) || list.get(role.code).weight < weight) {
    list.set(role.code,{code:role.code,title:role.title,matchedTitle:value,weight,matchType});
  }
}
for (const role of database.roles) {
  add(role.title,role,3,'official title');
  for (const alias of role.aliases) add(alias,role,2,'exact alias');
  for (const alias of localTitles[role.code] || []) add(alias,role,2,'local search alias');
}

function search(query) {
  const key = clean(query);
  if (!key) return [];
  const exact = names.get(key);
  if (exact) return [...exact.values()]
    .sort((a,b)=>b.weight-a.weight || a.title.localeCompare(b.title)).slice(0,12);
  const terms = key.split(' ');
  const matches = new Map();
  for (const [name,rows] of names) {
    const tokens = new Set(name.split(' '));
    if (!terms.every(term=>tokens.has(term))) continue;
    for (const row of rows.values()) {
      if (!matches.has(row.code)) matches.set(row.code,{...row,matchType:'keyword match'});
    }
  }
  return [...matches.values()].sort((a,b)=>b.weight-a.weight || a.title.localeCompare(b.title)).slice(0,12);
}

const link = (text,url) => ({text,url});
const apprenticeship = link('Search registered California apprenticeships','https://www.dir.ca.gov/databases/das/aigstart.asp');
const etpl = link('Verify the program on California ETPL','https://edd.ca.gov/en/jobs_and_training/eligible_training_provider_list/');
const training = {title:'Research training',text:'Ask about prerequisites, duration, cost, and the credential awarded. If you plan to seek WIOA funding, verify the exact program and speak with a job center before enrolling.',links:[etpl]};
const sponsorQuestions = [
  'Ask the sponsor when the next application window opens and how to apply.',
  'Confirm entry requirements and which documents or tests are due by the deadline.',
  'Ask when paid work starts, what classroom hours look like, and where you may be assigned.',
  'Ask about fees, tools, and travel before paying or committing.'
];
const trade = (title,text,extra=[]) => ({title,text,checklist:sponsorQuestions,links:[apprenticeship,...extra,etpl]});
const pathways = {
  '47-2031.00': [trade('Carpentry apprenticeship','Search for carpenter programs serving Alameda County. A program’s registration does not establish that it is taking applications.')],
  '47-2111.00': [trade('Electrician apprenticeship and certification','Check which California certification category applies to the work. If you are new to the trade, compare registered apprenticeships and the state’s electrician trainee route.',[
    link('DIR electrician certification','https://www.dir.ca.gov/dlse/ECU/ECU_FAQ.htm'),
    link('DIR electrician trainee guidance','https://www.dir.ca.gov/dlse/ecu/ElectricalTrainee.htm')
  ])],
  '47-2061.00': [trade('Construction laborer training','Search for laborer apprenticeships. Ask sponsors about intake dates, worksite travel, job duties, and required equipment.')],
  '47-2152.00': [
    trade('Plumbing or pipe trades apprenticeship','Search for the specific craft you want and confirm its application schedule, classroom requirements, and travel to jobsites.'),
    trade('Fire sprinkler fitter route','O*NET groups sprinkler fitters with plumbing and pipe trades. If your goal is fire sprinkler fitting, search for that specific apprenticeship and confirm the State Fire Marshal’s registration or certification requirements for the work.',[
    link('State Fire Marshal sprinkler fitter resources','https://osfm.fire.ca.gov/what-we-do/fire-engineering-and-investigations/automatic-fire-extinguishing-systems')
  ])],
  '53-3032.00': [
    {stage:'licensed',title:'If you already hold Class A',text:'Check the employer’s required endorsements, driving experience, route type, dispatch hours, and home time against your current credentials.',checklist:['Ask whether the route is local or overnight and when the shift starts.','Confirm the required endorsements and the employer’s minimum driving experience.'],links:[link('California DMV commercial licenses','https://www.dmv.ca.gov/portal/driver-licenses-identification-cards/commercial-driver-licenses-cdl/')]},
    {stage:'trainee',title:'If you need a Class A license',checklist:['Compare the provider’s schedule, total cost, and training location.','Ask a job center about funding before paying or enrolling.'],text:'Review California DMV’s entry-level and behind-the-wheel requirements. Check the exact training provider in the federal registry, ask about total cost and dates, and verify funding separately.',links:[
      link('California DMV commercial licenses','https://www.dmv.ca.gov/portal/driver-licenses-identification-cards/commercial-driver-licenses-cdl/'),
      link('Federal Training Provider Registry','https://tpr.fmcsa.dot.gov/search'),etpl
    ]}
  ]
};

const localJobKeywords = {
  '21-1012.00':'career counselor',
  '15-1252.00':'software', '15-1253.00':'QA', '15-1299.09':'program manager',
  '13-1082.00':'project manager', '47-2031.00':'carpenter', '47-2061.00':'construction',
  '47-2111.00':'electrician', '47-2152.00':'pipefitter', '53-3032.00':'CDL'
};

function detail(code) {
  const role = byCode.get(code);
  if (!role) return null;
  return {edition:database.edition, code:role.code, title:role.title, description:role.description, jobKeyword:localJobKeywords[code] || role.title,
    related:role.related.slice(0,6).map(id=>({code:id,title:byCode.get(id).title})),
    trade: role.code.startsWith('47-') && Boolean(pathways[role.code]),
    pathways:pathways[role.code] || [training]};
}

return {search, detail, occupationCount: database.roles.length, edition: database.edition};
})(WorkforceOccupationData);

