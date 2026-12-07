import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

const NC = { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } };

const webhook = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: 'Availability Webhook',
    parameters: { httpMethod: 'POST', path: 'flownex/availability', responseMode: 'responseNode', options: {} }
  }
});

const validate = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Validate Request',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const SECRET = '__FLOWNEX_N8N_WEBHOOK_SECRET__';
const TEAM = 'Asia/Kolkata';
const SLOT = 60, STEP = 30, OPEN = 600, CLOSE = 1140, MAX_ALT = 6;
const req = $input.first().json;
const headers = req.headers || {};
const b = req.body || {};
const fail = (statusCode, error, message, details) => [{ json: { valid: false, statusCode, response: { success: false, error, message, details } } }];
if ((headers['x-flownex-webhook-secret'] || '') !== SECRET) return fail(401, 'unauthorized', 'Unauthorized.');
const date = String(b.date ?? b.preferredDate ?? '').trim();
const time = String(b.time ?? b.preferredTime ?? '').trim();
const timezone = String(b.timezone ?? '').trim();
const details = {};
if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) details.date = 'Date must use YYYY-MM-DD.';
if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(time)) details.time = 'Time must use HH:mm.';
try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }); if (!timezone) details.timezone = 'Timezone is required.'; } catch { details.timezone = 'Timezone must be a valid IANA timezone.'; }
let start;
if (!Object.keys(details).length) {
  start = DateTime.fromISO(date + 'T' + time, { zone: timezone });
  if (!start.isValid) details.time = 'That local time does not exist.';
  else if (start.toMillis() <= Date.now()) details.time = 'Requested time is in the past.';
}
if (Object.keys(details).length) return fail(422, 'validation_error', 'The availability request contains invalid fields.', details);
const end = start.plus({ minutes: SLOT });
const dayStart = DateTime.fromISO(date + 'T00:00', { zone: timezone });
const dayEnd = dayStart.plus({ days: 1 });
const z = (d) => d.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
const reportBody = '<?xml version="1.0" encoding="utf-8"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data><c:expand start="' + z(dayStart) + '" end="' + z(dayEnd) + '"/></c:calendar-data></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="' + z(dayStart) + '" end="' + z(dayEnd) + '"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>';
return [{ json: {
  valid: true, date, time, timezone, teamTimezone: TEAM, slotMinutes: SLOT, stepMinutes: STEP, open: OPEN, close: CLOSE, maxAlternatives: MAX_ALT,
  startMs: start.toMillis(), endMs: end.toMillis(), dayStartMs: dayStart.toMillis(), dayEndMs: dayEnd.toMillis(),
  startUtc: start.toUTC().toISO(), endUtc: end.toUTC().toISO(),
  startIST: start.setZone(TEAM).toISO(), endIST: end.setZone(TEAM).toISO(),
  reportBody
} }];`
    }
  }
});

const isValid = ifElse({
  version: 2.2,
  config: {
    name: 'Request Valid?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.valid }}'), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});



const readKoushik = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: { name: 'Read Koushik Calendar', retryOnFail: true, maxTries: 2, parameters: {
  method: 'REPORT',
  url: 'https://workspace.flownex-solutions.com/remote.php/dav/calendars/flownex-automation/personal_shared_by_Koushik%20Bhandary/',
  authentication: 'predefinedCredentialType',
  nodeCredentialType: 'nextCloudApi',
  sendHeaders: true,
  specifyHeaders: 'keypair',
  headerParameters: { parameters: [{ name: 'Depth', value: '1' }] },
  sendBody: true,
  contentType: 'raw',
  rawContentType: 'application/xml; charset=utf-8',
  body: expr("{{ $('Validate Request').first().json.reportBody }}"),
  options: { webdavMethods: true, response: { response: { responseFormat: 'text' } } }
}, credentials: NC }
});

const readManoj = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: { name: 'Read Manoj Calendar', retryOnFail: true, maxTries: 2, parameters: {
  method: 'REPORT',
  url: 'https://workspace.flownex-solutions.com/remote.php/dav/calendars/flownex-automation/personal_shared_by_Manoj%20Sharma/',
  authentication: 'predefinedCredentialType',
  nodeCredentialType: 'nextCloudApi',
  sendHeaders: true,
  specifyHeaders: 'keypair',
  headerParameters: { parameters: [{ name: 'Depth', value: '1' }] },
  sendBody: true,
  contentType: 'raw',
  rawContentType: 'application/xml; charset=utf-8',
  body: expr("{{ $('Validate Request').first().json.reportBody }}"),
  options: { webdavMethods: true, response: { response: { responseFormat: 'text' } } }
}, credentials: NC }
});

const compute = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Compute Availability',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const req = $('Validate Request').first().json;
const TEAM = req.teamTimezone;
function durMs(v) { const m = String(v).match(/P(?:(\\d+)W)?(?:(\\d+)D)?(?:T(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?)?/); if (!m) return 0; return ((+m[1]||0)*7*86400 + (+m[2]||0)*86400 + (+m[3]||0)*3600 + (+m[4]||0)*60 + (+m[5]||0)) * 1000; }
function parseBusy(xml) {
  const out = [];
  if (typeof xml !== 'string') return out;
  const blocks = xml.match(/<[^>]*calendar-data[^>]*>[\\s\\S]*?<\\/[^>]*calendar-data>/g) || [];
  for (const blk of blocks) {
    let ics = blk.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#13;/g, '').replace(/&#xD;/gi, '').replace(/&amp;/g, '&');
    ics = ics.replace(/\\r?\\n[ \\t]/g, '');
    for (const part of ics.split('BEGIN:VEVENT').slice(1)) {
      const ev = part.split('END:VEVENT')[0];
      if (/^TRANSP:TRANSPARENT/m.test(ev) || /^STATUS:CANCELLED/m.test(ev)) continue;
      const line = (k) => { const m = ev.match(new RegExp('^' + k + '([;:][^\\\\r\\\\n]*)$', 'm')); return m ? m[1] : null; };
      const parse = (v) => {
        const val = v.slice(v.lastIndexOf(':') + 1).trim();
        const tz = (v.match(/TZID=([^;:]+)/) || [])[1];
        if (/^\\d{8}$/.test(val)) return { dt: DateTime.fromFormat(val, 'yyyyMMdd', { zone: TEAM }), allDay: true };
        if (val.endsWith('Z')) return { dt: DateTime.fromFormat(val, "yyyyMMdd'T'HHmmss'Z'", { zone: 'utc' }), allDay: false };
        return { dt: DateTime.fromFormat(val, "yyyyMMdd'T'HHmmss", { zone: tz || TEAM }), allDay: false };
      };
      const ds = line('DTSTART'); if (!ds) continue;
      const s = parse(ds);
      const de = line('DTEND'), du = line('DURATION');
      let endMs;
      if (de) endMs = parse(de).dt.toMillis();
      else if (du) endMs = s.dt.toMillis() + durMs(du);
      else endMs = s.allDay ? s.dt.plus({ days: 1 }).toMillis() : s.dt.toMillis();
      if (s.dt.isValid && endMs > s.dt.toMillis()) out.push({ start: s.dt.toMillis(), end: endMs });
    }
  }
  return out;
}
const hosts = [
  { name: 'Koushik', busy: parseBusy($('Read Koushik Calendar').first().json.data) },
  { name: 'Manoj', busy: parseBusy($('Read Manoj Calendar').first().json.data) },
];
const slotMs = req.slotMinutes * 60000;
const freeHosts = (s) => hosts.filter(h => !h.busy.some(b => s < b.end && s + slotMs > b.start)).map(h => h.name);
const inHours = (s) => {
  const st = DateTime.fromMillis(s, { zone: TEAM });
  const en = DateTime.fromMillis(s + slotMs - 1, { zone: TEAM });
  const sm = st.hour * 60 + st.minute, em = en.hour * 60 + en.minute;
  return st.toISODate() === en.toISODate() && sm >= req.open && em < req.close;
};
const requestedHosts = inHours(req.startMs) ? freeHosts(req.startMs) : [];
const available = requestedHosts.length > 0;
const candidates = [];
const minStart = Date.now() + 30 * 60000;
for (let s = req.dayStartMs; s < req.dayEndMs; s += req.stepMinutes * 60000) {
  if (s === req.startMs || s < minStart || !inHours(s)) continue;
  const fh = freeHosts(s);
  if (fh.length) candidates.push({ s, fh });
}
const alternatives = candidates
  .sort((a, b) => Math.abs(a.s - req.startMs) - Math.abs(b.s - req.startMs))
  .slice(0, req.maxAlternatives)
  .sort((a, b) => a.s - b.s)
  .map(({ s, fh }) => {
    const local = DateTime.fromMillis(s, { zone: req.timezone });
    return { time: local.toFormat('HH:mm'), label: local.toFormat('h:mm a'), hosts: fh, startIST: DateTime.fromMillis(s, { zone: TEAM }).toFormat('h:mm a') };
  });
const who = requestedHosts.length === 2 ? 'Koushik and Manoj are' : requestedHosts[0] + ' is';
return [{ json: {
  success: true,
  available,
  hosts: requestedHosts,
  requested: { startUtc: req.startUtc, endUtc: req.endUtc, startIST: req.startIST, endIST: req.endIST },
  requestedTimeIST: req.startIST,
  alternatives: available ? [] : alternatives.map(a => a.time),
  alternativeDetails: available ? [] : alternatives,
  message: available ? who + ' free at that time.' : 'That time is not available.'
} }];`
    }
  }
});

const respondResult = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: { name: 'Respond Availability', parameters: { respondWith: 'json', responseBody: expr('{{ $json }}'), options: { responseCode: 200 } } }
});

const respondInvalid = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Respond Invalid',
    parameters: {
      respondWith: 'json',
      responseBody: expr("{{ $('Validate Request').first().json.response }}"),
      options: { responseCode: expr("{{ $('Validate Request').first().json.statusCode }}") }
    }
  }
});


// Live workflow settings: errorWorkflow = aG5Lq6gDSOgXuhay (FlowNex - Error Alert), saveDataErrorExecution = all.
export default workflow('flownex-availability', 'FlowNex - Availability Check', { settings: { executionOrder: 'v1', errorWorkflow: 'aG5Lq6gDSOgXuhay', saveDataErrorExecution: 'all' } })
  .add(webhook)
  .to(validate)
  .to(isValid
    .onTrue(readKoushik.to(readManoj.to(compute.to(respondResult))))
    .onFalse(respondInvalid));
