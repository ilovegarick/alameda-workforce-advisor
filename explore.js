'use strict';
(() => {
  if (typeof WorkforceOccupations === 'undefined') return;
  const form = document.querySelector('#occupation-search');
  const query = document.querySelector('#occupation-query');
  const status = document.querySelector('#occupation-status');
  const results = document.querySelector('#occupation-results');
  const detail = document.querySelector('#occupation-detail');
  const area = document.querySelector('#service-area');
  const office = document.querySelector('#local-office');
  let searchZip = '94612';

  function el(tag,text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }
  function link(text,url) {
    const node = el('a',text);
    node.href = url;
    return node;
  }
  function showRole(role, searchPhrase) {
    const title = el('h2',role.title);
    title.id = 'selected-occupation';
    title.tabIndex = -1;
    const jobs = el('form');
    jobs.className = 'occupation-job-search';
    jobs.action = 'https://www.careeronestop.org/Toolkit/Jobs/find-jobs-results.aspx';
    jobs.method = 'get';
    jobs.target = '_blank';
    jobs.rel = 'noopener noreferrer';
    function searchField(labelText, name, value) {
      const label = el('label',labelText);
      const input = el('input');
      input.type = 'text';
      input.name = name;
      input.value = value;
      input.required = true;
      label.append(input);
      return {label,input};
    }
    const defaultKeyword = /, All Other$/i.test(role.title) ? searchPhrase : role.jobKeyword;
    const keyword = searchField('Job title or keyword','keyword',defaultKeyword.slice(0,80));
    keyword.input.maxLength = 80;
    const zip = searchField('ZIP code','location',searchZip);
    zip.input.inputMode = 'numeric';
    zip.input.autocomplete = 'postal-code';
    zip.input.pattern = '[0-9]{5}';
    zip.input.maxLength = 5;
    const radius = el('input');
    radius.type = 'hidden';
    radius.name = 'radius';
    radius.value = '25';
    const find = el('button','Find jobs');
    find.type = 'submit';
    jobs.addEventListener('submit', event => {
      keyword.input.value = keyword.input.value.trim();
      if (!keyword.input.value) {
        event.preventDefault();
        keyword.input.reportValidity();
      }
    });
    jobs.append(el('h3','Find jobs'),keyword.label,zip.label,radius,find,
      el('p','CareerOneStop opens in a new tab and receives your search phrase and ZIP.'),
      link('Search CalJOBS','https://www.caljobs.ca.gov/'));

    const relatedPanel = el('details');
    relatedPanel.append(el('summary','Explore related careers'));
    const trainingPanel = el('details');
    trainingPanel.append(el('summary','Explore training and credentials'));
    const sections = [title,el('p',role.description),jobs,relatedPanel,trainingPanel,
      link('View the O*NET profile','https://www.onetonline.org/link/summary/' + role.code),
      link('Compare options in the worksheet','worksheet.html')];
    if (role.related.length) {
      const neighbors = el('ul');
      for (const item of role.related) {
        const row = el('li');
        const button = el('button',item.title);
        button.className = 'secondary';
        button.addEventListener('click',()=>selectRole(item.code,item.title));
        row.append(button);
        neighbors.append(row);
      }
      relatedPanel.append(el('h3','Explore related work'),
        el('p','O*NET identifies similarities between occupations. Employers may require different credentials or experience.'),neighbors);
    }
    else relatedPanel.append(el('p','No related occupations are listed for this profile. Try another title or start with your skills.'),link('Compare paths by skill','index.html#planner'));
    trainingPanel.append(link('Find local training on CareerOneStop','https://www.careeronestop.org/Toolkit/Training/find-local-training.aspx'));
    const pathCards = [];
    if (role.pathways.some(path=>path.stage)) {
      const label = el('label', 'Your Class A status');
      const stage = el('select');
      stage.id = 'class-a-status';
      label.htmlFor = stage.id;
      for (const [value,text] of [['both','Compare both routes'],['licensed','I already hold Class A'],['trainee','I need a Class A license']]) {
        const option = el('option',text);
        option.value = value;
        stage.append(option);
      }
      stage.addEventListener('change', () => {
        for (const card of pathCards) card.hidden = stage.value !== 'both' && card.dataset.stage !== stage.value;
      });
      trainingPanel.append(label,stage);
    }
    if (role.trade) {
      const label = el('label','Your experience in this trade');
      label.htmlFor = 'trade-stage';
      const stage = el('select');
      stage.id = 'trade-stage';
      for (const [value,text] of [
        ['both','Compare both routes'], ['experienced','I already work in this trade'],
        ['entry','I am entering this trade']
      ]) {
        const option = el('option',text);
        option.value = value;
        stage.append(option);
      }
      const experienced = el('div');
      experienced.append(el('h4','Build on your trade experience'),
        el('p','Compare journey-level and lead or foreperson postings. Check which credentials, logged hours, or supervisory experience each employer requires. Ask a sponsor about credit for prior experience if you are changing crafts.'));
      const updateTrade = () => {
        experienced.hidden = stage.value === 'entry';
        for (const card of pathCards) card.hidden = stage.value === 'experienced';
      };
      stage.addEventListener('change',updateTrade);
      trainingPanel.append(label,stage,experienced);
    }
    for (const path of role.pathways) {
      const card = el('div');
      if (path.stage) card.dataset.stage = path.stage;
      const resources = el('ul');
      for (const item of path.links) {
        const row = el('li');
        row.append(link(item.text,item.url));
        resources.append(row);
      }
      card.append(el('h4',path.title),el('p',path.text));
      if (path.checklist?.length) {
        const checklist = el('ul');
        checklist.className = 'pathway-checklist';
        for (const question of path.checklist) checklist.append(el('li',question));
        card.append(checklist);
      }
      card.append(resources);
      pathCards.push(card);
      trainingPanel.append(card);
    }
    detail.replaceChildren(...sections);
    detail.hidden = false;
    title.focus();
  }
  function selectRole(code, searchPhrase) {
    const currentZip = detail.querySelector('[name=location]');
    if (currentZip) searchZip = currentZip.value;
    const role = WorkforceOccupations.detail(code);
    if (role) showRole(role,searchPhrase);
    else status.textContent = 'That profile could not load. Try another occupation or use O*NET OnLine.';
  }

  form.addEventListener('submit',event=>{
    event.preventDefault();
    const value = query.value.trim();
    if (value.length < 2) {
      status.textContent = 'Enter at least two letters or numbers from a job title.';
      query.focus();
      return;
    }
    detail.hidden = true;
    results.replaceChildren();
    const matches = WorkforceOccupations.search(value);
    for (const role of matches) {
      const row = el('li');
      const button = el('button',role.title);
      button.className = 'secondary';
      button.addEventListener('click',()=>selectRole(role.code,value));
      row.append(button,el('span',' Matched “' + role.matchedTitle + '” · ' + role.matchType));
      results.append(row);
    }
    status.textContent = matches.length
      ? 'Showing ' + matches.length + ' matches from ' + WorkforceOccupations.occupationCount.toLocaleString() + ' occupations. Pick the title that fits the work you mean.'
      : 'No match. Try another job title or a shorter phrase.';
  });

  area.addEventListener('change',()=>{
    const options = {
      oakland:['City of Oakland workforce services','https://www.oaklandca.gov/Government/Boards-Commissions/Workforce-Development-Board'],
      alameda:['Alameda County career centers','https://acwdb.org/job-seekers/']
    };
    const [label,url]=options[area.value] || ['Find your California job center','https://edd.ca.gov/en/Office_Locator/'];
    office.textContent=label;
    office.href=url;
  }); 
  document.querySelector('#interactive-explorer').hidden = false;
  document.querySelector('#static-explorer').hidden = true;
  const skip = document.querySelector('#explorer-skip');
  skip.href = '#occupation-query';
  skip.textContent = 'Skip to occupation search';
  const startingQuery = new URLSearchParams(location.hash.slice(1)).get('q');
  if (startingQuery && startingQuery.trim().length >= 2 && startingQuery.length <= 80) {
    query.value = startingQuery;
    form.requestSubmit();
  }
})();
