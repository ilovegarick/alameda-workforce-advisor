'use strict';

const WorkforceEmployerFeeds = (() => {
const roster = [
  ["One Medical","Healthcare","greenhouse","onemedical",["www.onemedical.com","onemedical.com"]],
  ["LifeStance Health","Healthcare","lever","lifestance",[]],
  ["Included Health","Healthcare","lever","includedhealth",[]],
  ["DoorDash","Logistics","greenhouse","doordashusa",[]],
  ["Flexport","Logistics","greenhouse","flexport",["www.flexport.com","flexport.com"]],
  ["Weee!","Logistics","greenhouse","weee",[]],
  ["Sila","Manufacturing","greenhouse","silananotechnologies",[]],
  ["Fictiv","Manufacturing","greenhouse","fictiv",[]],
  ["Lucid Motors","Manufacturing","greenhouse","lucidmotors",["lucidmotors.com","www.lucidmotors.com"]],
  ["Fivetran","Technology","greenhouse","fivetran",["www.fivetran.com","fivetran.com"]],
  ["Databricks","Technology","greenhouse","databricks",["databricks.com","www.databricks.com"]],
  ["Nuro","Technology","greenhouse","nuro",[]],
  ["Sonic","IT","greenhouse","sonic",[]],
  ["Okta","IT","greenhouse","okta",[]],
  ["Cloudflare","IT","greenhouse","cloudflare",[]]
].map(([name, sector, provider, id, hosts]) => ({name, sector, provider, id, hosts}));
const sectors = [...new Set(roster.map(board => board.sector))];

const eastBay = /^(Alameda|Albany|Alamo|Antioch|Berkeley|Brentwood|Castro Valley|Clayton|Concord|Crockett|Danville|Discovery Bay|Dublin|El Cerrito|El Sobrante|Emeryville|Fremont|Hayward|Hercules|Kensington|Lafayette|Livermore|Martinez|Moraga|Newark|Oakland|Oakley|Orinda|Piedmont|Pinole|Pittsburg|Pleasant Hill|Pleasanton|Richmond|Rodeo|San Leandro|San Lorenzo|San Pablo|San Ramon|Sunol|Union City|Walnut Creek)\s*,\s*(?:CA|California)\b/i;

function feedUrl(board) {
  return board.provider === 'lever'
    ? new URL('https://api.lever.co/v0/postings/' + board.id + '?mode=json')
    : new URL('https://boards-api.greenhouse.io/v1/boards/' + board.id + '/jobs');
}

function boardLink(board) {
  return board.provider === 'lever'
    ? 'https://jobs.lever.co/' + board.id
    : 'https://job-boards.greenhouse.io/' + board.id;
}

function postingUrl(raw, board) {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const namespace = url.pathname.split('/')[1];
    const isAts = board.provider === 'lever'
      ? url.hostname === 'jobs.lever.co'
      : ['boards.greenhouse.io','job-boards.greenhouse.io'].includes(url.hostname);
    if (!(isAts && namespace === board.id) && !board.hosts.includes(url.hostname)) return null;
    url.protocol = 'https:';
    return url.href;
  } catch {
    return null;
  }
}

function normalizeBoard(board, body) {
  const lever = board.provider === 'lever';
  const rows = lever ? body : body?.jobs;
  if (!Array.isArray(rows)) throw new Error('Unexpected feed shape');
  const seen = new Set();
  const jobs = rows.flatMap(row => {
    if (!row || (lever && row.workplaceType === 'remote')) return [];
    const title = lever ? row.text : row.title;
    const url = postingUrl(lever ? row.hostedUrl : row.absolute_url, board);
    if (typeof title !== 'string' || !title.trim() || !url || seen.has(url)) return [];
    const parts = lever ? [row.categories?.location, ...(Array.isArray(row.categories?.allLocations) ? row.categories.allLocations : [])] : [row.location?.name];
    const locations = [...new Set(parts.filter(part => typeof part === 'string').flatMap(part => part.split(/\s*;\s*|\s+\/\s+|\s+\|\s+/)))];
    const matches = locations.map(location => eastBay.exec(location.trim())).filter(Boolean);
    if (!matches.length) return [];
    const cities = [...new Set(matches.map(match => match[1] + ', CA'))];
    seen.add(url);
    return [{
      title: title.trim().slice(0, 160), company: board.name, sector: board.sector,
      location: cities.join('; '), multiLocation: locations.length > 1, url
    }];
  });
  return {total: rows.length, jobs};
}

async function readBoardJson(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let bytes = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) return JSON.parse(chunks.join('') + decoder.decode());
    bytes += value.length;
    if (bytes > 20 * 1024 * 1024) {
      await reader.cancel();
      throw new Error('Feed too large');
    }
    chunks.push(decoder.decode(value,{stream:true}));
  }
}

async function auditBoard(board, upstream = fetch) {
  const response = await upstream(feedUrl(board), {
    headers: {Accept: 'application/json'}, mode:'cors', credentials:'omit', referrerPolicy:'no-referrer',
    signal: AbortSignal.timeout(7000), redirect:'error'
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Feed returned HTTP ' + response.status);
  }
  return normalizeBoard(board, await readBoardJson(response));
}

const words = value => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

function createEmployerSearch({boards = roster, upstream = fetch, now = Date.now} = {}) {
  let cached;
  let pending;
  async function refresh() {
    const feeds = await Promise.allSettled(boards.map(board => auditBoard(board, upstream)));
    const live = feeds.filter(feed => feed.status === 'fulfilled').map(feed => feed.value.jobs);
    return {boards: live, retrievedAt: new Date(now()).toISOString(), expires: now() + (live.length === boards.length ? 300000 : 60000)};
  }

  return async ({keyword, sector}) => {
    if (!cached || cached.expires <= now()) {
      pending ||= refresh().then(result => { cached = result; }).finally(() => { pending = undefined; });
      await pending;
    }
    const terms = words(keyword);
    const groups = cached.boards.map(board => board.filter(job => {
      const haystack = new Set(words([job.title, job.company, job.location, job.sector].join(' ')));
      return (!sector || sector === job.sector) && terms.every(word => haystack.has(word));
    }));
    const count = groups.reduce((sum, group) => sum + group.length, 0);
    const jobs = [];
    for (let i = 0; jobs.length < Math.min(30, count); i++) {
      for (const group of groups) {
        if (group[i] && jobs.length < 30) jobs.push(group[i]);
      }
    }
    return {jobs, matches: count, feedsAvailable: cached.boards.length, feedsTotal: boards.length,
      retrievedAt: cached.retrievedAt, source: 'Selected East Bay employers'};
  };
}

return {roster, sectors, feedUrl, boardLink, normalizeBoard, auditBoard, createEmployerSearch};
})();

