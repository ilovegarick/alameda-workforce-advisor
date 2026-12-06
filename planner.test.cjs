const test = require('node:test');
const assert = require('node:assert/strict');
const { catalog, presets, compareCareers, evaluateCareer, trainingUrl, nextSteps, assessPosting } = require('node:vm').runInThisContext('(function(){' + require('node:fs').readFileSync(require('node:path').join(__dirname,'planner.js'),'utf8') + '\nreturn WorkforcePlanner;})()');

test('retail example returns distinct sector starting points', () => {
  const result = compareCareers({ skills: presets.retail, industries: [], preparation: 1, pay: 28 });
  assert.equal(new Set(result.map(row => row.role.industry)).size, result.length);
  assert.ok(result.some(row => row.role.industry === 'Retail trade' && row.shared.length > 0));
});

test('an industry filter shows only the selected roles', () => {
  const result = compareCareers({ skills: [], industries: ['Healthcare'], preparation: 2, pay: 30 });
  assert.equal(result.length, 2);
  assert.ok(result.every(row => row.role.industry === 'Healthcare'));
  assert.ok(result.every(row => row.payStatus === 'below'));
});

test('preparation and pay remain visible when preferences are unmet', () => {
  const result = compareCareers({ skills: [], industries: ['Healthcare'], preparation: 0, pay: 28.74 });
  assert.equal(result.find(row => row.role.code === '31-9092.00').payStatus, 'at-or-above');
  assert.equal(result.find(row => row.role.code === '31-9092.00').preparationTradeoff, true);
});

test('training link passes the query and ZIP without personal details', () => {
  const url = new URL(trainingUrl(catalog[0], '94612'));
  assert.equal(url.hostname, 'www.careeronestop.org');
  assert.equal(url.searchParams.get('keyword'), catalog[0].training);
  assert.equal(url.searchParams.get('location'), '94612');
  assert.equal(url.searchParams.get('radius'), '25');
  assert.throws(() => trainingUrl(catalog[0], 'not a ZIP'), TypeError);
});
test('a saved role can be evaluated even when its industry is filtered out', () => {
  const role = catalog[0];
  const criteria = {skills: ['service'], industries: ['Logistics'], preparation: 0, pay: 32};
  assert.ok(compareCareers(criteria).every(row => row.role.code !== role.code));
  const saved = evaluateCareer(role, criteria);
  assert.deepEqual(saved.shared, ['service']);
  assert.equal(saved.preparationTradeoff, true);
  assert.equal(saved.payStatus, 'below');
});

test('seated and office constraints keep physically demanding paths out', () => {
  const c = {skills: presets.warehouse, industries: [], preparation: 0, pay: null, seated: true, goal: 'office'};
  const paths = compareCareers(c);
  assert.ok(paths.length > 0);
  assert.ok(paths.every(({role}) => ['43-6013.00','43-5061.00'].includes(role.code)));
  assert.equal(compareCareers({...c, goal:'welding'}).length, 0);
});

test('urgent paid-work steps preserve hours, transit, and ZIP', () => {
  const steps = nextSteps({goal:'retail', zip:'93721', availability:'weekdays 9 a.m. to 2 p.m.', urgent:true, transit:true});
  assert.match(steps[0].text, /paid shifts first/);
  assert.match(steps[0].text, /weekdays 9 a.m. to 2 p.m./);
  assert.match(steps[0].text, /bus both ways/);
  assert.match(steps[0].text, /93721/);
});

test('training funding and unemployment route to separate sources', () => {
  const steps = nextSteps({goal:'welding', zip:'95202', benefits:true});
  assert.equal(steps[0].title, 'Training costs and WIOA funding');
  assert.equal(steps[1].title, 'Unemployment benefits while training');
  assert.match(steps[0].links[0].href, /eligible_training_provider_list/);
  assert.match(steps[1].links[0].href, /edd\.ca\.gov\/CTB\//);
});

test('an hourly target is a starting-pay check for listings', () => {
  const steps = nextSteps({goal:'dispatch', zip:'95814', targetPay:30});
  assert.match(steps[0].text, /starting rate of at least \$30.00 per hour/);
  assert.match(steps[0].text, /No current openings are verified here/);
  assert.ok(steps[0].links.some(link=>link.href.includes('Office_Locator')));
  const jobLink = new URL(steps[0].links[0].href);
  assert.equal(jobLink.searchParams.get('keyword'), 'dispatcher');
  assert.equal(jobLink.searchParams.get('location'), '95814');
});

test('a posting only meets the target with a source and an explicit starting rate', () => {
  const source = 'https://example.test/jobs/dispatch';
  assert.equal(assessPosting({source, startingPay: '30'}, 30).status, 'meets-target');
  assert.equal(assessPosting({source, startingPay: '29.99'}, 30).status, 'below-target');
  assert.equal(assessPosting({source, startingPay: ''}, 30).status, 'pay-unconfirmed');
  assert.equal(assessPosting({source: '', startingPay: '35'}, 30).status, 'source-needed');
  assert.equal(assessPosting({source: 'javascript:alert(1)', startingPay: '35'}, 30).status, 'invalid-source');
  assert.equal(assessPosting({source, startingPay: '30–40'}, 30).status, 'invalid-pay');
  assert.equal(assessPosting({source, startingPay: '30'}, null).status, 'pay-recorded');
});
test('county comparison covers five leading sectors and technical transitions', () => {
  const prefs = {skills: [], industries: [], preparation: 1, pay: null};
  const sectors = ['Healthcare', 'Government', 'Manufacturing', 'Professional, scientific and technical services', 'Retail trade'];
  assert.ok(sectors.every(sector => compareCareers(prefs).some(row => row.role.industry === sector)));
  const tech = compareCareers({...prefs, skills: presets.technology, goal: 'stay-tech', pay: 50});
  assert.equal(tech[0].role.code, '15-1252.00');
  assert.equal(tech[0].payStatus, 'unavailable');
  assert.ok(compareCareers({...prefs, skills: presets.delivery, goal: 'transfer-skills'}).some(row => row.role.code === '13-1082.00'));
});


test('occupation intent keeps the chosen title in the job plan', () => {
  const [step] = nextSteps({zip:'94612', occupation:'Carpenter'});
  assert.match(step.text, /Search for Carpenter near 94612/);
  assert.equal(new URL(step.links[0].href).searchParams.get('keyword'), 'Carpenter');
});
test('care, community, and self-employed work have optional skill starting points', () => {
  assert.ok(presets.care.includes('scheduling'));
  assert.ok(presets.community.includes('coordination'));
  assert.ok(presets.selfEmployed.includes('records'));
});
