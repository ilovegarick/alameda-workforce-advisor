'use strict';

const WorkforcePlanner = (() => {
  const skillLabels = {
    service: 'Helping customers', scheduling: 'Scheduling', records: 'Keeping records',
    inventory: 'Managing inventory', coordination: 'Coordinating work',
    quality: 'Checking quality', handsOn: 'Hands-on work',
    development: 'Writing software', testing: 'Testing software', debugging: 'Troubleshooting systems',
    data: 'Analyzing data', delivery: 'Leading projects or programs', documentation: 'Writing technical documentation'
  };
  const presets = {
    retail: ['service', 'scheduling', 'inventory', 'coordination'],
    office: ['service', 'scheduling', 'records', 'coordination'],
    warehouse: ['inventory', 'records', 'coordination', 'handsOn'],
    hospitality: ['service', 'scheduling', 'coordination', 'handsOn'],
    technology: ['development', 'debugging', 'data'],
    testing: ['testing', 'debugging', 'quality', 'documentation'],
    delivery: ['delivery', 'coordination', 'documentation', 'scheduling'],
    it: ['debugging', 'service', 'documentation', 'records'],
    trades: ['handsOn', 'quality', 'debugging'],
    healthcare: ['records', 'service', 'scheduling'],
    care: ['scheduling', 'records', 'coordination'],
    community: ['service', 'scheduling', 'coordination'],
    selfEmployed: ['service', 'records', 'coordination'],
    other: []
  };
  const catalog = [
    {
      code: '31-9092.00', title: 'Medical assistant', industry: 'Healthcare', hourly: 28.74, preparation: 2,
      skills: ['service', 'records', 'scheduling', 'handsOn'], training: 'Medical Assistant',
      work: 'Support patient visits through intake, records, and clinical tasks.',
      learn: 'Explore medical terminology, clinical procedures, and supervised practice.',
      action: 'Ask a training provider about clinical placement, prerequisites, and total cost.'
    },
    {
      code: '43-6013.00', title: 'Medical administrative assistant', industry: 'Healthcare', hourly: 28.66, preparation: 1,
      skills: ['service', 'scheduling', 'records', 'coordination'], training: 'Medical Administrative Assistant',
      work: 'Schedule visits, handle patient records, and support a medical office.',
      learn: 'Explore medical terminology and electronic health records.',
      action: 'Review three local openings and note which office software and credentials they ask for.'
    },
    {
      code: '43-5011.00', title: 'Cargo and freight agent', industry: 'Logistics', hourly: 29.02, preparation: 1,
      skills: ['service', 'scheduling', 'records', 'coordination'], training: 'Logistics',
      work: 'Arrange cargo movement and check shipping information and documents.',
      learn: 'Explore freight documentation, shipment tracking, and logistics software.',
      action: 'Ask a freight employer about entry-level roles, work shifts, and onboarding.'
    },
    {
      code: '43-5071.00', title: 'Shipping and inventory clerk', industry: 'Logistics', hourly: 22.58, preparation: 0,
      skills: ['records', 'inventory', 'handsOn', 'coordination'], training: 'Logistics',
      work: 'Verify incoming and outgoing shipments and update inventory records.',
      learn: 'Explore shipping records, barcode scanning, and inventory systems.',
      action: 'Compare local openings for lifting requirements, shifts, and on-the-job training.'
    },
    {
      code: '43-5061.00', title: 'Production planning clerk', industry: 'Manufacturing', hourly: 34.54, preparation: 1,
      skills: ['scheduling', 'records', 'inventory', 'coordination'], training: 'Supply Chain Management',
      work: 'Track materials, update work schedules, and coordinate production changes.',
      learn: 'Explore production schedules, spreadsheets, and inventory planning software.',
      action: 'Find one production scheduling posting and list the software you would need to learn.'
    },
    {
      code: '51-9061.00', title: 'Quality control inspector', industry: 'Manufacturing', hourly: 27.22, preparation: 0,
      skills: ['records', 'quality', 'handsOn'], training: 'Quality Control Technology',
      work: 'Inspect materials and products and record whether they meet specifications.',
      learn: 'Explore gauges, measuring tools, and reading product specifications.',
      action: 'Ask a local employer what measuring tools entry-level inspectors use.'
    },
    {"code":"15-1252.00","title":"Software developer","industry":"Professional, scientific and technical services","skills":["development","debugging","data"],"training":"Software Development","work":"Design, build, and maintain software.","learn":"Compare stack requirements and build a small project that demonstrates the gaps you close.","action":"Match recent projects to the requirements of two software developer postings.","preparation":2,"hourly":null},
    {"code":"15-1253.00","title":"Software QA analyst or tester","industry":"Professional, scientific and technical services","skills":["testing","debugging","quality","documentation"],"training":"Software Quality Assurance","work":"Design tests, reproduce defects, and verify software changes.","learn":"Refresh API testing, automation, test design, and defect reporting.","action":"Prepare a test plan and a reproducible defect report using a sample app.","preparation":1,"hourly":null},
    {"code":"13-1082.00","title":"Project management specialist","industry":"Professional, scientific and technical services","skills":["delivery","coordination","documentation","scheduling"],"training":"Project Management","work":"Coordinate schedules, budgets, risks, and delivery across teams.","learn":"Compare Agile delivery, stakeholder communication, and reporting requirements.","action":"Use one past project to show scope, risks, stakeholders, and measurable outcomes.","preparation":1,"hourly":null},
    {"code":"15-1232.00","title":"IT support specialist","industry":"Professional, scientific and technical services","skills":["debugging","service","documentation","records"],"training":"Information Technology Support","work":"Troubleshoot devices and software and document support requests.","learn":"Review endpoint troubleshooting, account support, and ticketing tools.","action":"Compare two help-desk postings for support scope and credentials.","preparation":1,"hourly":null},
    {"code":"43-9061.00","title":"Public agency office clerk","industry":"Government","skills":["records","service","documentation","coordination"],"training":"Office Administration","work":"Maintain records and support public-facing office operations.","learn":"Review agency application instructions and minimum qualifications.","action":"Find an agency classification and check the application deadline and any exam.","preparation":0,"hourly":null},
    {"code":"41-2031.00","title":"Retail sales associate","industry":"Retail trade","skills":["service","inventory","coordination"],"training":"Retail Sales","work":"Help customers, explain products, and replenish merchandise.","learn":"Review point-of-sale systems, inventory procedures, and product knowledge.","action":"Check postings for hours, weekend shifts, and training.","preparation":0,"hourly":null},
    {"code":"47-2111.00","title":"Electrician","industry":"Construction and trades","skills":["handsOn","debugging","quality"],"training":"Electrician Apprenticeship","work":"Install, maintain, and troubleshoot electrical systems.","learn":"Review registered apprenticeship entry requirements and classroom expectations.","action":"Check current application dates and prerequisites with an apprenticeship sponsor.","preparation":2,"hourly":null}
  ];

  function evaluateCareer(role, {skills, preparation, pay}) {
    const shared = role.skills.filter(skill => skills.includes(skill));
    const preparationTradeoff = role.preparation > preparation;
    const payStatus = pay === null ? 'unset' : role.hourly === null ? 'unavailable' : role.hourly >= pay ? 'at-or-above' : 'below';
    const score = shared.length * 3 - Math.max(0, role.preparation - preparation) * 2
      + Number(payStatus === 'at-or-above');
    return {role, shared, preparationTradeoff, payStatus, score};
  }

  function careerMatchesGoal(role, {goal = '', seated = false}) {
    if (goal === 'welding' || goal === 'dispatch') return false;
    if (goal === 'stay-tech' && role.industry !== 'Professional, scientific and technical services') return false;
    if (!seated && goal !== 'office') return true;
    if (goal !== 'office' && role.industry === 'Professional, scientific and technical services') return true;
    return ['43-6013.00', '43-5061.00'].includes(role.code);
  }

  function compareCareers({ skills, industries, preparation, pay, goal, seated }) {
    const eligible = catalog.filter(role =>
      (!industries.length || industries.includes(role.industry)) && careerMatchesGoal(role, {goal, seated})
    );
    const ranked = eligible.map(role => evaluateCareer(role, {skills, preparation, pay})).sort((a, b) => b.score - a.score || b.role.hourly - a.role.hourly || a.role.code.localeCompare(b.role.code));

    // Show the strongest result for each industry before filling remaining spaces.
    const industriesShown = new Set();
    const diverse = ranked.filter(({role}) => {
      if (industriesShown.has(role.industry)) return false;
      industriesShown.add(role.industry);
      return true;
    });
    if (goal === 'stay-tech') return ranked;
    if (goal === 'transfer-skills') return diverse.filter(result => result.shared.length).slice(0, 5);
    if (industries.length) return diverse.concat(ranked.filter(result => !diverse.includes(result))).slice(0, Math.max(5, industries.length));
    return diverse;
  }

  const sources = {
    jobSearch: 'https://www.careeronestop.org/Toolkit/Jobs/find-jobs-results.aspx',
    caljobs: 'https://www.caljobs.ca.gov/',
    office: 'https://edd.ca.gov/en/Office_Locator/',
    etpl: 'https://edd.ca.gov/en/jobs_and_training/eligible_training_provider_list/',
    ctb: 'https://edd.ca.gov/CTB/',
    reportTraining: 'https://edd.ca.gov/en/unemployment/how_to_report_school_or_training/',
    unemploymentContact: 'https://edd.ca.gov/contact_ui',
    workforcePhone: 'tel:+18778725627'
  };
  const resource = (label, href) => ({label, href});

  function nextSteps({goal, zip, occupation = '', occupationKeyword = '', availability = '', urgent = false, transit = false, seated = false, benefits = false, targetPay = null}) {
    const steps = [];
    const center = resource('Find your local California job center', sources.office);
    const phone = resource('Call for employment or training help at 1-877-872-5627', sources.workforcePhone);
    if (benefits || goal === 'welding') {
      steps.push({
        title: 'Training costs and WIOA funding',
        text: 'Look up the exact ' + (goal === 'welding' ? 'welding ' : '') +
          'program and provider in CalJOBS. Ask your local job center to confirm program status and whether it can fund your training before you enroll or pay.',
        links: [resource('Check the California ETPL', sources.etpl), center]
      });
    }
    if (benefits) {
      steps.push({
        title: 'Unemployment benefits while training',
        text: 'Contact EDD about California Training Benefits and your claim before enrolling. EDD determines whether benefits can continue. Report the training the week you start attending. A training listing or funding decision does not establish continued benefits.',
        links: [resource('California Training Benefits', sources.ctb), resource('How to report school or training', sources.reportTraining), resource('Contact EDD Unemployment Insurance', sources.unemploymentContact)]
      });
    }

    const focus = {
      retail: 'cashier or retail associate',
      office: 'office assistant or receptionist',
      dispatch: 'dispatcher or dispatch coordinator',
      welding: 'welder or welding helper'
    }[goal] || '';
    const searchTerm = occupation || focus || (seated ? 'production planning clerk or office assistant' : 'a job title you want to pursue');
    const jobSearch = new URL(sources.jobSearch);
    jobSearch.search = new URLSearchParams({keyword: occupationKeyword || occupation || (focus || seated ? searchTerm.split(' or ')[0] : ''), location: zip, radius: '25', curPage: '1'});
    const facts = [
      (urgent ? 'Look for paid shifts first. ' : '') + 'Search for ' + searchTerm + ' near ' + zip + '.',
      availability ? 'Ask the employer to confirm shifts within your stated availability (' + availability + ').' : '',
      transit ? 'Confirm the worksite and check the bus both ways at those shift times before applying.' : '',
      seated ? 'Ask how much of a typical shift can be done seated and which tasks require standing, walking, or lifting. You can ask about duties without sharing a diagnosis.' : '',
      targetPay === null ? '' : 'Confirm an advertised starting rate of at least $' + targetPay.toFixed(2) + ' per hour; check with the employer if the posting gives only a range or no rate.',
      urgent ? 'Apply today to one role that meets your hours and travel needs. Ask when paid work would begin.' : '',
      'No current openings are verified here. If the Job Finder is unavailable, use CalJOBS or call for help finding a local job center.'
    ];
    const jobStep = {
      title: urgent ? 'Find paid work this week' : 'Search and verify current openings',
      text: facts.filter(Boolean).join(' '),
      links: [resource('Open CareerOneStop Job Finder', jobSearch.href), resource('Search jobs in CalJOBS', sources.caljobs), center, phone]
    };
    if (urgent) steps.unshift(jobStep);
    else steps.push(jobStep);
    if (goal === 'office') {
      steps.push({
        title: 'Prepare an office-work résumé',
        text: 'Choose one office posting. From your recent work, write one bullet about a task you actually did. If you handled customer inquiries, bookings, or schedules, describe the task and its result in your own words. Add tools or numbers only when you can verify them.',
        links: []
      });
    }
    return steps;
  }

  function assessPosting({source = '', startingPay = ''}, targetPay) {
    if (!source.trim()) return {status: 'source-needed'};
    let address;
    try {
      address = new URL(source.trim());
    } catch {
      return {status: 'invalid-source'};
    }
    if (!['https:', 'http:'].includes(address.protocol) || address.username || address.password) {
      return {status: 'invalid-source'};
    }
    if (!startingPay.trim()) return {status: 'pay-unconfirmed', source: address.href};
    const rate = Number(startingPay);
    if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(startingPay.trim()) || rate < 1) {
      return {status: 'invalid-pay', source: address.href};
    }
    const status = targetPay === null ? 'pay-recorded' : rate >= targetPay ? 'meets-target' : 'below-target';
    return {status, source: address.href, rate};
  }

  function trainingUrl(role, zip) {
    if (!/^\d{5}$/.test(zip)) throw new TypeError('Training searches require a five-digit ZIP code.');
    const url = new URL('https://www.careeronestop.org/Toolkit/Training/find-local-training-results.aspx');
    url.search = new URLSearchParams({keyword: role.training, location: zip, radius: '25', schoolprogram: 'p'});
    return url.href;
  }

  return {catalog, presets, skillLabels, compareCareers, evaluateCareer, careerMatchesGoal, trainingUrl, nextSteps, assessPosting};
})();


