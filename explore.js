'use strict';
(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  const spanish = params.get('lang') === 'es';
  const tr = (english, es) => spanish ? es : english;
  if (typeof WorkforceOccupations === 'undefined') return;
  const form = document.querySelector('#occupation-search');
  const query = document.querySelector('#occupation-query');
  const status = document.querySelector('#occupation-status');
  const results = document.querySelector('#occupation-results');
  const detail = document.querySelector('#occupation-detail');
  const area = document.querySelector('#service-area');
  const office = document.querySelector('#local-office');
  const referral = document.querySelector('#local-referral');
  const referralHome = document.querySelector('#referral-home');
  const language = document.querySelector('#explorer-language');

  function languageLink() {
    const settings = new URLSearchParams({lang: spanish ? 'en' : 'es'});
    if (query.value.trim().length >= 2) settings.set('q',query.value.trim());
    language.href = 'explore.html#' + settings;
  }
  language.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    languageLink();
    location.hash = language.hash;
    location.reload();
  });
  query.addEventListener('input',languageLink);
  if (spanish) {
    document.documentElement.lang = 'es';
    document.title = 'Explorar ocupaciones | Workforce Advisor';
    const spanishCopy = {
      '.hero .market':'Exploración de carreras',
      '.hero h1':'Empiece con el nombre de un puesto',
      '.hero h1 + p':'Busque una ocupación para encontrar empleos, capacitación y ayuda local. Los títulos y las descripciones de O*NET están en inglés.',
      '#explorer-home':'Ir al planificador (en inglés)',
      '#explorer-language':'English',
      '#occupation-search label':'Nombre del puesto o credencial',
      '#occupation-search .hint':'Escriba un puesto o una credencial. No incluya nombres, números de licencia ni otros datos personales.',
      '#occupation-search button':'Buscar ocupaciones',
      '#referral-heading':'Hable con un orientador laboral local',
      'label[for="service-area"]':'¿Dónde vive?',
      '#service-area option[value=""]':'No sé o vivo fuera del condado de Alameda',
      '#service-area option[value="oakland"]':'Ciudad de Oakland',
      '#service-area option[value="alameda"]':'Condado de Alameda, fuera de Oakland',
      '#referral-note':'Elija dónde vive para encontrar ayuda local. La búsqueda de empleo usa el código postal que indique por separado.',
      '#layoff-help':'Ayuda del EDD tras un despido (en inglés)',
      '#match-heading':'Ocupaciones encontradas',
      '#occupation-status':'Escriba un puesto para buscar.'
    };
    for (const [selector,value] of Object.entries(spanishCopy)) document.querySelector(selector).textContent = value;
    language.lang = 'en';
    query.placeholder = 'Ejemplo: electricista';
    document.querySelector('.site-footer').lang = 'en';
    document.querySelector('nav').setAttribute('aria-label','Planificador e idioma');
  }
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
    title.lang = 'en';
    const description = el('p',role.description);
    description.lang = 'en';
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
    const keyword = searchField(tr('Job title or keyword','Puesto o palabra clave'),'keyword',defaultKeyword.slice(0,80));
    keyword.input.maxLength = 80;
    const zip = searchField(tr('ZIP code','Código postal'),'location',searchZip);
    zip.input.inputMode = 'numeric';
    zip.input.autocomplete = 'postal-code';
    zip.input.pattern = '[0-9]{5}';
    zip.input.maxLength = 5;
    const radius = el('input');
    radius.type = 'hidden';
    radius.name = 'radius';
    radius.value = '25';
    const find = el('button',tr('Find jobs','Buscar empleos'));
    find.type = 'submit';
    jobs.addEventListener('submit', event => {
      keyword.input.value = keyword.input.value.trim();
      if (!keyword.input.value) {
        event.preventDefault();
        keyword.input.reportValidity();
      }
    });
    jobs.append(el('h3',tr('Find jobs','Buscar empleos')),keyword.label,zip.label,radius,find,
      el('p',tr('CareerOneStop opens in a new tab and receives your search phrase and ZIP.','CareerOneStop recibe las palabras de búsqueda y el código postal. Se abre en otra pestaña y los resultados pueden estar en inglés.')),
      link(tr('Search CalJOBS','Buscar en CalJOBS'),'https://www.caljobs.ca.gov/'));

    const relatedPanel = el('details');
    relatedPanel.append(el('summary',tr('Explore related careers','Explorar carreras afines')));
    const trainingPanel = el('details');
    trainingPanel.append(el('summary',tr('Explore training and credentials','Explorar capacitación y credenciales')));
    const sections = [title,description,jobs,referral,relatedPanel,trainingPanel,
      link(tr('View the O*NET profile','Ver el perfil de O*NET (en inglés)'),'https://www.onetonline.org/link/summary/' + role.code),
      link(tr('Compare options in the worksheet','Comparar opciones en la hoja de trabajo (en inglés)'),'worksheet.html')];
    if (role.related.length) {
      const neighbors = el('ul');
      for (const item of role.related) {
        const row = el('li');
        const button = el('button',item.title);
        button.className = 'secondary';
        button.lang = 'en';
        button.addEventListener('click',()=>selectRole(item.code,item.title));
        row.append(button);
        neighbors.append(row);
      }
      relatedPanel.append(el('p',tr('O*NET identifies similarities between occupations. Employers may require different credentials or experience.','O*NET identifica ocupaciones similares. Cada empleador puede pedir distintas credenciales o experiencia.')),neighbors);
    }
    else relatedPanel.append(el('p',tr('No related occupations are listed for this profile. Try another title or start with your skills.','Este perfil no incluye ocupaciones afines. Pruebe con otro puesto o explore por habilidades.')),link(tr('Compare paths by skill','Comparar por habilidades (en inglés)'),'index.html#planner'));
    const funding = el('p',tr('Check the exact program and provider on California’s Eligible Training Provider List (ETPL). Ask your career center about funding before enrolling or paying.', 'Verifique el programa exacto y el proveedor en la lista ETPL de California. Pregunte por el financiamiento en su centro de empleo antes de inscribirse o pagar.'));
    const fundingLink = link(tr('Check the California ETPL','Consultar la lista ETPL de California'),tr(
      'https://edd.ca.gov/en/jobs_and_training/eligible_training_provider_list/',
      'https://edd.ca.gov/programasdecapacitacion'));
    const trainingSearch = el('p');
    trainingSearch.append(link(tr('Find local training on CareerOneStop','Buscar capacitación local en CareerOneStop (en inglés)'),'https://www.careeronestop.org/Toolkit/Training/find-local-training.aspx'));
    trainingPanel.append(funding,fundingLink,trainingSearch);
    if (spanish) trainingPanel.append(el('p','Los detalles de cada ruta y algunos enlaces están en inglés.'));
    const pathCards = [];
    if (role.pathways.some(path=>path.stage)) {
      const label = el('label', tr('Your Class A status','Situación de su licencia Clase A'));
      const stage = el('select');
      stage.id = 'class-a-status';
      label.htmlFor = stage.id;
      for (const [value,text] of [['both',tr('Compare both routes','Comparar las dos rutas')],['licensed',tr('I already hold Class A','Ya tengo la licencia Clase A')],['trainee',tr('I need a Class A license','Necesito la licencia Clase A')]]) {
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
      const label = el('label',tr('Your experience in this trade','Su experiencia en este oficio'));
      label.htmlFor = 'trade-stage';
      const stage = el('select');
      stage.id = 'trade-stage';
      for (const [value,text] of [
        ['both',tr('Compare both routes','Comparar las dos rutas')], ['experienced',tr('I already work in this trade','Ya trabajo en este oficio')],
        ['entry',tr('I am entering this trade','Estoy empezando en este oficio')]
      ]) {
        const option = el('option',text);
        option.value = value;
        stage.append(option);
      }
      const experienced = el('div');
      experienced.lang = 'en';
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
      card.lang = 'en';
      if (path.stage) card.dataset.stage = path.stage;
      const resources = el('ul');
      for (const item of path.links.filter(item => item.url !== 'https://edd.ca.gov/en/jobs_and_training/eligible_training_provider_list/')) {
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
      if (resources.childElementCount) card.append(resources);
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
    else status.textContent = tr('That profile could not load. Try another occupation or use O*NET OnLine.','No se pudo cargar el perfil. Pruebe otra ocupación o visite O*NET OnLine.');
  }

  form.addEventListener('submit',event=>{
    event.preventDefault();
    const value = query.value.trim();
    if (value.length < 2) {
      status.textContent = tr('Enter at least two letters or numbers from a job title.','Escriba al menos dos letras o números del nombre del puesto.');
      query.focus();
      return;
    }
    referralHome.append(referral);
    detail.hidden = true;
    results.replaceChildren();
    const spanishTitles = {'electricista':'electrician','carpintero':'carpenter','carpintera':'carpenter','orientador profesional':'career advisor','orientadora profesional':'career advisor','licencia clase a':'Class A CDL'};
    const searchTitle = spanish ? spanishTitles[value.toLowerCase()] || value : value;
    const matches = WorkforceOccupations.search(searchTitle);
    for (const role of matches) {
      const row = el('li');
      const button = el('button',role.title);
      button.className = 'secondary';
      button.lang = 'en';
      button.addEventListener('click',()=>selectRole(role.code,value));
      const matchNote = el('span',' Matched “' + role.matchedTitle + '” · ' + role.matchType);
      matchNote.lang = 'en';
      row.append(button);
      if (!spanish) row.append(matchNote);
      results.append(row);
    }
    status.textContent = matches.length
      ? tr(matches.length + ' matches. Choose the occupation that fits.', matches.length + ' coincidencias. Elija la ocupación que corresponda. Los títulos están en inglés.')
      : tr('No match. Try another job title or a shorter phrase.', 'Sin coincidencias. Pruebe otro puesto, una frase más corta o el nombre en inglés.');
  });

  function updateReferral() {
    const options = {
      oakland:[tr('Find an Oakland career center','Buscar un centro de empleo en Oakland'),'https://www.oaklandca.gov/Government/Departments/Economic-Workforce-Development/Workforce-Development-Division'],
      alameda:[tr('Find an Alameda County career center','Buscar un centro de empleo en el condado de Alameda'),'https://acwdb.org/job-seekers/']
    };
    const [label,url]=options[area.value] || [tr('Find your California job center','Buscar un centro de empleo en California'),'https://edd.ca.gov/en/Office_Locator/'];
    office.textContent=label;
    office.href=url;
  }
  area.addEventListener('change',updateReferral);
  updateReferral(); 
  document.querySelector('#interactive-explorer').hidden = false;
  document.querySelector('#static-explorer').hidden = true;
  const skip = document.querySelector('#explorer-skip');
  skip.href = '#occupation-query';
  skip.textContent = tr('Skip to occupation search','Saltar a la búsqueda de ocupaciones');
  const startingQuery = params.get('q');
  if (startingQuery && startingQuery.trim().length >= 2 && startingQuery.length <= 80) {
    query.value = startingQuery;
    form.requestSubmit();
  }
  languageLink();
})();
