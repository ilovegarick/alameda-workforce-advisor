'use strict';

(() => {
  const { catalog, presets, skillLabels, compareCareers, evaluateCareer, careerMatchesGoal, trainingUrl, nextSteps, assessPosting } = WorkforcePlanner;
  const form = document.querySelector('#preferences');
  const quickForm = document.querySelector('#quick-occupation');
  const occupationFocus = document.querySelector('#occupation-focus');
  const startingParams = new URLSearchParams(location.hash.slice(1));
  let occupation = (startingParams.get('occupation') || '').trim().slice(0, 80);
  let postingKeyword = (startingParams.get('keyword') || '').trim().slice(0, 60);
  if (occupation === 'Educational, Guidance, and Career Counselors and Advisors' &&
      (!postingKeyword || postingKeyword === occupation)) postingKeyword = 'career counselor';
  quickForm?.addEventListener('submit', event => {
    event.preventDefault();
    const title = quickForm.querySelector('input').value.trim();
    if (title.length >= 2) location.assign('explore.html#' + new URLSearchParams({q:title}));
  });
  if (quickForm) quickForm.hidden = false;
  if (occupation && occupationFocus) {
    const clear = element('button', 'Clear occupation', 'secondary');
    clear.type = 'button';
    clear.addEventListener('click', () => {
      occupation = '';
      postingKeyword = '';
      occupationFocus.hidden = true;
      history.replaceState(null, '', '#planner');
      livePanel.open = false;
      showComparison();
      heading.focus();
    });
    occupationFocus.append(document.createTextNode('Job search focus: ' + occupation + '. '), clear);
    occupationFocus.hidden = false;
  }
  const results = document.querySelector('#results');
  const status = document.querySelector('#results-status');
  const download = document.querySelector('#download');
  const actionPlan = document.querySelector('#action-plan');
  const livePanel = document.querySelector('#live-jobs');
  const liveForm = document.querySelector('#live-jobs-form');
  const liveKeyword = document.querySelector('#live-keyword');
  const jobSector = document.querySelector('#job-sector');
  const liveButton = document.querySelector('#live-search');
  const liveStatus = document.querySelector('#live-status');
  const liveResults = document.querySelector('#live-results');
  const searchEmployerBoards = typeof WorkforceEmployerFeeds === 'undefined' ? null : WorkforceEmployerFeeds.createEmployerSearch();
  let liveRequest;
  const postingCheck = document.querySelector('#posting-check');
  const postingTarget = document.querySelector('#posting-target');
  const postingRows = document.querySelector('#posting-rows');
  const postings = [];
  const postingChecks = [
    'Posting still open',
    'Required experience and duties',
    'Worksite, hours, and travel'
  ];
  let comparedTarget = null;
  const savedPanel = document.querySelector('#saved-paths');
  const savedList = document.querySelector('#saved-list');
  const heading = document.querySelector('#paths-heading');
  const savedCodes = new Set();
  const skillOptions = document.querySelector('#skill-options');
  const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
  const prepLabels = ['Explore employer-provided training', 'Explore short courses or employer training', 'Explore a formal training program'];
  const wageSource = 'https://www.bls.gov/oes/2023/may/oes_41860.htm';
  const etpl = 'https://edd.ca.gov/en/jobs_and_training/eligible_training_provider_list/';
  const center = 'https://acwdb.org/job-seekers/';
  const oakland = 'https://www.oaklandca.gov/Government/Boards-Commissions/Workforce-Development-Board';
  let shortlist = [];
  let comparedZip = '';
  let comparedPreferences;
  let actionSteps = [];
  let comparisonPending = false;

  function element(tag, content, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  }

  function link(label, url) {
    const node = element('a', label);
    node.href = url;
    return node;
  }

  function applyPreset() {
    const selected = presets[form.elements.background.value] || [];
    for (const input of skillOptions.querySelectorAll('input')) {
      input.checked = selected.includes(input.value);
    }
  }

  for (const [value, text] of Object.entries(skillLabels)) {
    const label = element('label');
    const input = element('input');
    input.type = 'checkbox';
    input.name = 'skill';
    input.value = value;
    label.append(input, document.createTextNode(' ' + text));
    skillOptions.append(label);
  }

  function renderCard({role, shared, payStatus, preparationTradeoff}, zip) {
    const card = element('article', '', 'card');
    const heading = element('h3', role.title);
    const wage = element('p', '', 'wage');
    if (role.hourly === null) wage.textContent = 'Historical wage benchmark unavailable';
    else wage.append(element('strong', currency.format(role.hourly)), document.createTextNode(' / hour median'));
    card.append(element('p', role.industry, 'industry'), heading, element('p', role.work), wage);
    if (['below', 'at-or-above'].includes(payStatus)) {
      card.append(element('p', payStatus === 'below' ? 'Bay Area benchmark below your target' : 'Bay Area benchmark at or above your target', 'tradeoff'));
    }

    const details = element('dl');
    details.append(
      element('dt', 'Skills you can bring'),
      element('dd', shared.length ? shared.map(skill => skillLabels[skill]).join(', ') : 'No overlap with the skills you selected.'),
      element('dt', 'What to learn'),
      element('dd', role.learn),
      element('dt', 'Preparation to explore'),
      element('dd', prepLabels[role.preparation])
    );
    if (preparationTradeoff) {
      details.append(element('dd', 'This path may require more preparation than you selected.', 'tradeoff'));
    }
    details.append(element('dt', 'Try this next'), element('dd', role.action));
    const links = element('div', '', 'card-links');
    links.append(
      link('Find training near ' + zip + ' ↗', trainingUrl(role, zip)),
      link('O*NET occupation profile ↗', 'https://www.onetonline.org/link/summary/' + role.code)
    );
    const pinLabel = element('label', '', 'save-option');
    const pin = element('input');
    pin.name = 'save';
    pin.type = 'checkbox';
    pin.value = role.code;
    pin.checked = savedCodes.has(role.code);
    pin.setAttribute('aria-label', 'Save ' + role.title + ' to shortlist');
    pinLabel.append(pin, document.createTextNode(' Save to shortlist'));
    card.append(details, links, pinLabel);
    return card;
  }

  function renderActionPlan(steps) {
    const title = element('h3', 'Your next steps');
    title.id = 'action-heading';
    const list = element('ol');
    for (const step of steps) {
      const item = element('li');
      item.append(element('h4', step.title), element('p', step.text));
      for (const {label, href} of step.links) {
        const external = link(label, href);
        if (label === 'Open CareerOneStop Job Finder') {
          external.id = 'job-search';
          external.target = '_blank';
          external.rel = 'noopener';
        }
        item.append(external);
      }
      list.append(item);
    }
    actionPlan.replaceChildren(title, list);
    actionPlan.classList.add('action-plan');
    actionPlan.hidden = false;
  }

  function selectedCareers() {
    return catalog.filter(role => savedCodes.has(role.code));
  }

  function updateSavedPaths() {
    const selected = selectedCareers();
    savedList.replaceChildren(...selected.map(role => {
      const item = element('li');
      const remove = element('button', 'Remove ' + role.title, 'secondary');
      remove.type = 'button';
      remove.addEventListener('click', () => {
        const index = Array.from(savedList.children).indexOf(item);
        savedCodes.delete(role.code);
        const cardToggle = Array.from(results.querySelectorAll('[name="save"]')).find(input => input.value === role.code);
        if (cardToggle) cardToggle.checked = false;
        updateSavedPaths();
        const next = savedList.children[Math.min(index, savedList.children.length - 1)];
        (next?.querySelector('button') || cardToggle || heading).focus();
      });
      const title = role.title + (careerMatchesGoal(role, comparedPreferences) ? '' : ' (outside current plan)');
      item.append(element('span', title), remove);
      return item;
    }));
    savedPanel.hidden = selected.length === 0;
    const included = selected.filter(role => careerMatchesGoal(role, comparedPreferences)).length;
    download.textContent = included ? 'Download shortlist (' + included + ')' : 'Download shortlist';
  }

  results.addEventListener('change', event => {
    const input = event.target;
    if (input.name !== 'save') return;
    if (input.checked) savedCodes.add(input.value);
    else savedCodes.delete(input.value);
    updateSavedPaths();
  });

  function postingMessage(result) {
    const rate = result.rate === undefined ? '' : currency.format(result.rate) + ' per hour entered. ';
    const messages = {
      'source-needed': 'Add a public posting link to compare pay.',
      'invalid-source': 'Enter a public link beginning with https:// or http://.',
      'pay-unconfirmed': 'Starting pay unconfirmed.',
      'invalid-pay': 'Enter one hourly starting rate from 1 to 999.99, or leave it blank.',
      'pay-recorded': 'No hourly target set.',
      'meets-target': 'At or above your target based on the rate you entered.',
      'below-target': 'Below your target based on the rate you entered.'
    };
    return rate + messages[result.status];
  }

  function refreshPostingCheck() {
    postingTarget.textContent = comparisonPending ? 'Compare careers again to refresh the pay target.'
      : comparedTarget === null ? 'No hourly target set.' : 'Your starting-pay target: ' + currency.format(comparedTarget) + ' per hour.';
    for (const {title, source, startingPay, output} of postings) {
      const filled = [title, source, startingPay].some(input => input.value.trim());
      output.textContent = filled && !comparisonPending
        ? postingMessage(assessPosting({source: source.value, startingPay: startingPay.value}, comparedTarget)) : '';
    }
  }

  function resetPostingVerification(posting) {
    posting.startingPay.value = '';
    for (const check of posting.checks) check.input.checked = false;
  }

  for (let number = 1; number <= 3; number++) {
    const group = element('fieldset', '', 'posting-row');
    group.append(element('legend', 'Posting ' + number));
    const posting = {};
    for (const [key, labelText, type, maxLength] of [
      ['title', 'Role or employer (optional)', 'text', 100],
      ['source', 'Public posting link', 'url', 2048],
      ['startingPay', 'Starting pay per hour (optional)', 'text', 6]
    ]) {
      const id = 'posting-' + number + '-' + key;
      const label = element('label', labelText);
      const input = element('input');
      label.htmlFor = id;
      input.id = id;
      input.type = type;
      input.maxLength = maxLength;
      input.autocomplete = 'off';
      if (key === 'startingPay') input.inputMode = 'decimal';
      group.append(label, input);
      posting[key] = input;
    }
    const checklist = element('details', '', 'posting-fit');
    checklist.append(
      element('summary', 'Check fit before applying'),
      element('p', 'Mark each item after reviewing the original posting or checking with the employer.', 'hint')
    );
    posting.checks = postingChecks.map(text => {
      const label = element('label');
      const input = element('input');
      input.type = 'checkbox';
      label.append(input,document.createTextNode(' ' + text));
      checklist.append(label);
      return {text,input};
    });
    posting.reviewedSource = '';
    posting.source.addEventListener('input', () => {
      const next = posting.source.value.trim();
      if (posting.reviewedSource && posting.reviewedSource !== next) resetPostingVerification(posting);
      posting.reviewedSource = next;
    });
    group.append(checklist);
    const output = element('p', '', 'hint');
    output.setAttribute('aria-live', 'polite');
    output.id = 'posting-status-' + number;
    posting.startingPay.setAttribute('aria-describedby', output.id);
    group.append(output);
    posting.output = output;
    postings.push(posting);
    postingRows.append(group);
  }
  postingRows.addEventListener('input', refreshPostingCheck);

  function resetLiveJobs() {
    liveRequest?.abort();
    liveRequest = undefined;
    liveResults.replaceChildren();
    liveButton.disabled = comparisonPending || !searchEmployerBoards;
    liveStatus.textContent = !searchEmployerBoards ? 'Employer feeds are unavailable. Use CalJOBS or the public Job Finder.'
      : comparisonPending ? 'Compare careers again to refresh the planner.' : '';
  }

  function showLiveJobs(jobs) {
    liveResults.replaceChildren(...jobs.map(job => {
      const item = element('li');
      const source = link(job.title, job.url);
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      const details = [job.company, job.sector, job.location, job.multiLocation && 'Listed in multiple locations', job.listedDate && 'Feed date: ' + job.listedDate].filter(Boolean);
      const compare = element('button', 'Add posting to worksheet', 'secondary');
      compare.type = 'button';
      compare.addEventListener('click', () => {
        const available = postings.find(row => [row.title, row.source, row.startingPay].every(input => !input.value.trim()));
        if (!available) {
          liveStatus.textContent = 'All three worksheet entries are in use. Clear an entry to add another.';
          return;
        }
        available.title.value = job.title;
        available.source.value = job.url;
        available.reviewedSource = job.url;
        postingCheck.open = true;
        refreshPostingCheck();
        available.startingPay.focus();
      });
      item.append(source, element('p', details.join(' · ')), element('p', 'Starting pay unconfirmed. Check the employer posting.'), compare);
      return item;
    }));
  }

  jobSector.addEventListener('change', resetLiveJobs);
  liveKeyword.addEventListener('input', resetLiveJobs);

  liveForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (comparisonPending || !searchEmployerBoards) return;
    resetLiveJobs();
    const request = new AbortController();
    liveRequest = request;
    liveButton.disabled = true;
    liveStatus.textContent = 'Loading public employer listings…';
    try {
      const result = await searchEmployerBoards({keyword:liveKeyword.value.trim(), sector:jobSector.value});
      if (request.signal.aborted || liveRequest !== request) return;
      if (!result.feedsAvailable) {
        liveStatus.textContent = 'Employer feeds are unavailable. Use CalJOBS or the public Job Finder.';
        return;
      }
      showLiveJobs(result.jobs);
      const coverage = result.feedsAvailable + ' of ' + result.feedsTotal + ' feeds available.';
      liveStatus.textContent = result.jobs.length
        ? 'Showing ' + result.jobs.length + ' of ' + result.matches + ' matching selected-employer postings. ' + coverage +
          ' Feed checked ' + new Date(result.retrievedAt).toLocaleString() + '.'
        : 'No matching East Bay postings in the available feeds. ' + coverage + ' Try another filter or use CalJOBS.';
    } catch {
      if (liveRequest === request) liveStatus.textContent = 'Employer feeds are unavailable. Use CalJOBS or the public Job Finder.';
    } finally {
      if (liveRequest === request) {
        liveRequest = undefined;
        liveButton.disabled = false;
      }
    }
  });

  function showComparison(initial = false) {
    const data = new FormData(form);
    const payInput = form.elements.pay;
    comparedZip = data.get('zip');
    const targetPay = payInput.value === '' ? null : payInput.valueAsNumber;
    comparedTarget = targetPay;
    comparedPreferences = {
      goal: data.get('goal'),
      seated: data.has('seated'),
      skills: data.getAll('skill'),
      industries: data.getAll('industry'),
      preparation: Number(data.get('prep')),
      pay: data.has('benchmark') ? targetPay : null
    };
    const focused = Boolean(occupation);
    for (const node of document.querySelectorAll('[data-sample-careers]')) node.hidden = focused;
    const preferencesHeading = document.querySelector('#preferences-heading');
    const compareLabel = document.querySelector('#compare-label');
    if (preferencesHeading) preferencesHeading.textContent = focused ? 'Job search preferences' : 'Compare sample career paths';
    if (compareLabel) compareLabel.textContent = focused ? 'Update job plan' : 'Compare careers';
    heading.textContent = focused ? occupation : 'Career paths';
    download.textContent = focused ? 'Download job plan' : 'Download shortlist';
    shortlist = focused ? [] : compareCareers(comparedPreferences);
    actionSteps = nextSteps({
      ...comparedPreferences, targetPay, occupation, occupationKeyword: postingKeyword, zip: comparedZip,
      availability: data.get('availability').trim(), urgent: data.has('urgent'),
      transit: data.has('transit'), benefits: data.has('benefits')
    });
    comparisonPending = false;
    download.disabled = false;
    results.replaceChildren(...shortlist.map(row => renderCard(row, comparedZip)));
    status.textContent = focused
      ? 'Job search plan. Use CareerOneStop or CalJOBS for broader coverage. The employer pilot covers a limited set of companies.'
      : shortlist.length
      ? (initial ? 'Starting example · ' : '') + shortlist.length + ' paths to explore'
      : 'No sample paths match these settings. Try fewer filters or search the full occupation catalog.';
    renderActionPlan(actionSteps);
    const publicSearch = actionSteps.flatMap(step => step.links)
      .find(item => item.label === 'Open CareerOneStop Job Finder');
    liveKeyword.value = postingKeyword || (new URL(publicSearch.href).searchParams.get('keyword') || '').slice(0, 60);
    livePanel.hidden = false;
    resetLiveJobs();
    download.hidden = false;
    postingCheck.hidden = false;
    updateSavedPaths();
    refreshPostingCheck();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    showComparison();
    heading.focus();
  });
  form.addEventListener('input', () => {
    if (comparisonPending) return;
    comparisonPending = true;
    download.disabled = true;
    resetLiveJobs();
    status.textContent = occupation ? 'Inputs changed. Update your job plan to apply them.'
      : 'Inputs changed. Compare again to update your results and download a shortlist.';
    refreshPostingCheck();
  });
  form.elements.background.addEventListener('change', applyPreset);
  document.querySelector('#reset-preferences').addEventListener('click', () => {
    form.reset();
    savedCodes.clear();
    for (const posting of postings) {
      posting.title.value = posting.source.value = posting.reviewedSource = '';
      resetPostingVerification(posting);
    }
    applyPreset();
    showComparison(true);
  });

  download.addEventListener('click', () => {
    if (comparisonPending) return;
    const compatible = (occupation ? [] : selectedCareers()).filter(role => careerMatchesGoal(role, comparedPreferences));
    const rows = compatible.length ? compatible.map(role => evaluateCareer(role, comparedPreferences)) : shortlist;
    const postingNotes = postings.flatMap(({title, source, startingPay, checks}) => {
      if (![title, source, startingPay].some(input => input.value.trim())) return [];
      const result = assessPosting({source: source.value, startingPay: startingPay.value}, comparedTarget);
      const review = result.source ? checks.map(({text,input})=>text + ': ' + (input.checked ? 'marked checked by you' : 'still to check')) : [];
      return ['', title.value.trim() || 'Posting', ...(result.source ? [result.source] : []), postingMessage(result), ...review];
    });
    const contents = [
      occupation ? 'Workforce Advisor — job plan for ' + occupation : 'Workforce Advisor — career shortlist',
      'Training search ZIP: ' + comparedZip,
      ...(occupation ? [] : ['Wage context: May 2023 BLS metro median across experience levels.', wageSource]),
      ...actionSteps.flatMap(step => ['', step.title, step.text, ...step.links.map(({label, href}) => label + ': ' + href)]),
      ...rows.flatMap(({role, shared, preparationTradeoff, payStatus}) => [
        '',
        role.title + ' — ' + role.industry,
        (role.hourly === null ? 'Historical wage benchmark unavailable' : 'Historical median: ' + currency.format(role.hourly) + ' per hour') +
          (payStatus === 'below' ? ' (below target)' : payStatus === 'at-or-above' ? ' (meets target)' : ''),
        'Skills I can bring: ' + (shared.map(skill => skillLabels[skill]).join(', ') || 'No overlap with selected skills'),
        'What to learn: ' + role.learn,
        'Preparation: ' + prepLabels[role.preparation] + (preparationTradeoff ? ' (more than preferred)' : ''),
        'Next step: ' + role.action,
        'O*NET: https://www.onetonline.org/link/summary/' + role.code,
        'Training search: ' + trainingUrl(role, comparedZip)
      ]),
      '',
      ...(postingNotes.length ? ['Posting notes (entered by you; check listings with the employer)', ...postingNotes, ''] : []),
      'Check the exact program on California ETPL: ' + etpl,
      'Alameda County career centers outside Oakland: ' + center,
      'City of Oakland workforce services: ' + oakland
    ].join('\n');
    const url = URL.createObjectURL(new Blob([contents], {type: 'text/plain;charset=utf-8'}));
    const anchor = link('Download career shortlist', url);
    anchor.download = 'career-shortlist.txt';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  applyPreset();
  document.querySelector('#preferences-controls').disabled = false;
  showComparison(true);
  const occupationKeyword = new URLSearchParams(location.search).get('job');
  if (occupation) livePanel.open = true;
  if (!occupation && occupationKeyword && occupationKeyword.length <= 60) {
    liveKeyword.value = occupationKeyword;
    livePanel.open = true;
  }
  document.querySelector('#interactive-planner').hidden = false;
  document.querySelector('#static-planner').hidden = true;
  if (occupation) heading.focus();
})();
