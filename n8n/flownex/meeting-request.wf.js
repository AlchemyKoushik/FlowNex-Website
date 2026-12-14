import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

const webhook = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: 'Meeting Request Webhook',
    parameters: { httpMethod: 'POST', path: 'flownex/meeting-request', responseMode: 'responseNode', options: { binaryPropertyName: 'voiceRecording' } }
  }
});

const normalize = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Validate Request',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const SECRET = '__FLOWNEX_N8N_WEBHOOK_SECRET__';
const TEAM = 'Asia/Kolkata';
const SLOT = 60, OPEN = 600, CLOSE = 1140;
const input = $input.first();
const req = input.json;
const headers = req.headers || {};
const b = req.body || {};
const fail = (statusCode, error, message, details) => [{ json: { valid: false, statusCode, response: { success: false, error, message, details } } }];
if ((headers['x-flownex-webhook-secret'] || '') !== SECRET) return fail(401, 'unauthorized', 'Unauthorized.');
const s = (k) => String(b[k] ?? '').trim();
const leadId = s('leadId') || ('FN-' + Date.now());
const name = s('name'), email = s('email').toLowerCase(), date = s('preferredDate'), time = s('preferredTime'), timezone = s('timezone'), problem = s('problem');
const hasAudio = !!(input.binary && Object.keys(input.binary).length);
const details = {};
if (name.length < 2 || name.length > 120) details.name = 'Name must be 2-120 characters.';
if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254) details.email = 'Email must be valid.';
if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) details.preferredDate = 'Date must use YYYY-MM-DD.';
if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(time)) details.preferredTime = 'Time must use HH:mm.';
try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }); if (!timezone) details.timezone = 'Timezone is required.'; } catch { details.timezone = 'Timezone must be a valid IANA timezone.'; }
if (!problem && !hasAudio) details.problem = 'Describe the problem or attach a voice note.';
if (problem.length > 4000) details.problem = 'Problem must be 4000 characters or fewer.';
let start;
if (!Object.keys(details).length) {
  start = DateTime.fromISO(date + 'T' + time, { zone: timezone });
  if (!start.isValid) details.preferredTime = 'That local time does not exist.';
  else if (start.toMillis() <= Date.now()) details.preferredTime = 'Requested time is in the past.';
}
if (Object.keys(details).length) return fail(422, 'validation_error', 'The meeting request contains invalid fields.', details);
const end = start.plus({ minutes: SLOT });
const st = start.setZone(TEAM), en = end.minus({ milliseconds: 1 }).setZone(TEAM);
const inHours = st.toISODate() === en.toISODate() && st.hour * 60 + st.minute >= OPEN && en.hour * 60 + en.minute < CLOSE;
const z = (d) => d.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
const reportBody = '<?xml version="1.0" encoding="utf-8"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data><c:expand start="' + z(start) + '" end="' + z(end) + '"/></c:calendar-data></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="' + z(start) + '" end="' + z(end) + '"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>';
const uidBase = leadId.toLowerCase().replace(/[^a-z0-9-]/g, '');
return [{ json: {
  valid: true, leadId, name, email, date, time, timezone, problem, hasAudio, inHours,
  teamTimezone: TEAM, startMs: start.toMillis(), endMs: end.toMillis(),
  startUtc: start.toUTC().toISO(), endUtc: end.toUTC().toISO(), startIST: st.toISO(),
  startZ: z(start), endZ: z(end), reportBody,
  eventUid: uidBase + '@flownex-solutions.com', eventFile: uidBase + '.ics'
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
  config: {
    name: 'Recheck Koushik Calendar',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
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
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const readManoj = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Recheck Manoj Calendar',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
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
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const pickHosts = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Pick Hosts',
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
      if (s.dt.isValid && endMs > s.dt.toMillis()) out.push({ start: s.dt.toMillis(), end: endMs, uid: (ev.match(/^UID:(.*)$/m) || [])[1] });
    }
  }
  return out;
}
const BASE = 'https://workspace.flownex-solutions.com/remote.php/dav/calendars/flownex-automation/';
const all = [
  { name: 'Koushik', fullName: 'Koushik Bhandary', email: 'koushik@flownex-solutions.com', uid: 'Koushik Bhandary', calendarUrl: BASE + 'personal_shared_by_Koushik%20Bhandary/', busy: parseBusy($('Recheck Koushik Calendar').first().json.data) },
  { name: 'Manoj', fullName: 'Manoj Sharma', email: 'manoj@flownex-solutions.com', uid: 'Manoj Sharma', calendarUrl: BASE + 'personal_shared_by_Manoj%20Sharma/', busy: parseBusy($('Recheck Manoj Calendar').first().json.data) },
];
// An event with this request's own UID (a retry of the same submission) does not count as busy.
const free = req.inHours ? all.filter(h => !h.busy.some(b => b.uid !== req.eventUid && req.startMs < b.end && req.endMs > b.start)) : [];
return [{ json: { ...req, hasHosts: free.length > 0, hosts: free.map(({ busy, ...h }) => h) } }];`
    }
  }
});

const hasHosts = ifElse({
  version: 2.2,
  config: {
    name: 'Anyone Free?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.hasHosts }}'), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const createRoom = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Create Talk Room',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
      method: 'POST',
      url: 'https://workspace.flownex-solutions.com/ocs/v2.php/apps/spreed/api/v4/room',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'nextCloudApi',
      sendHeaders: true,
      specifyHeaders: 'keypair',
      headerParameters: { parameters: [{ name: 'OCS-APIRequest', value: 'true' }, { name: 'Accept', value: 'application/json' }] },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ roomType: 3, roomName: ("FlowNex x " + $json.name).slice(0, 255) }) }}'),
      options: {}
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const hostItems = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'One Item Per Host',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const token = $('Create Talk Room').first().json.ocs.data.token;
const req = $('Pick Hosts').first().json;
return req.hosts.map(h => ({ json: { ...h, token } }));`
    }
  }
});

const addHost = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Add Host To Talk Room',
    parameters: {
      method: 'POST',
      url: expr('https://workspace.flownex-solutions.com/ocs/v2.php/apps/spreed/api/v4/room/{{ $json.token }}/participants'),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'nextCloudApi',
      sendHeaders: true,
      specifyHeaders: 'keypair',
      headerParameters: { parameters: [{ name: 'OCS-APIRequest', value: 'true' }, { name: 'Accept', value: 'application/json' }] },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ newParticipant: $json.uid, source: "users" }) }}'),
      options: { response: { response: { neverError: true } } }
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const buildEvents = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Calendar Events',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const req = $('Pick Hosts').first().json;
const token = $('Create Talk Room').first().json.ocs.data.token;
const talkUrl = 'https://workspace.flownex-solutions.com/call/' + token;
const esc = (t) => String(t).replace(/\\\\/g, '\\\\\\\\').replace(/;/g, '\\\\;').replace(/,/g, '\\\\,').replace(/\\r?\\n/g, '\\\\n');
const fold = (l) => { const out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = ' ' + l.slice(74); } out.push(l); return out.join('\\r\\n'); };
const hostNames = req.hosts.map(h => h.fullName).join(' & ');
// The emailed copy goes to the visitor: no host names or addresses in it (the founders keep their names off the site).
const description = (forEmail) => 'FlowNex discovery call with ' + req.name + ' (' + req.email + ')\\n' +
  'Join: ' + talkUrl + '\\n' +
  'Client timezone: ' + req.timezone + '\\n' +
  (forEmail ? '' : 'FlowNex host(s): ' + hostNames + '\\n') +
  'Reference: ' + req.leadId + '\\n\\n' +
  'What they shared:\\n' + (req.problem || '(no written description)') +
  (req.hasAudio ? '\\n\\nA voice note was also recorded on the website.' : '');
const stamp = DateTime.utc().toFormat("yyyyMMdd'T'HHmmss'Z'");
const vevent = (forEmail) => {
  const sa = forEmail ? '' : ';SCHEDULE-AGENT=CLIENT';
  const lines = [
    'BEGIN:VEVENT',
    'UID:' + req.eventUid,
    'DTSTAMP:' + stamp,
    'DTSTART:' + req.startZ,
    'DTEND:' + req.endZ,
    'SUMMARY:' + esc('FlowNex x ' + req.name + ' - Discovery Call'),
    'LOCATION:' + esc(talkUrl),
    'URL:' + talkUrl,
    'DESCRIPTION:' + esc(description(forEmail)),
    'ORGANIZER;CN=FlowNex:mailto:team@flownex-solutions.com',
    'ATTENDEE;CN=' + esc(req.name) + ';CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE' + sa + ':mailto:' + req.email,
    ...(forEmail ? [] : req.hosts).map(h => 'ATTENDEE;CN=' + esc(h.fullName) + ';CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED' + sa + ':mailto:' + h.email),
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'SEQUENCE:0',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:FlowNex call in 15 minutes', 'TRIGGER:-PT15M', 'END:VALARM',
    'END:VEVENT'
  ];
  return lines;
};
const calendar = (method, forEmail) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FlowNex//Meeting Scheduler//EN', 'CALSCALE:GREGORIAN', ...(method ? ['METHOD:' + method] : []), ...vevent(forEmail), 'END:VCALENDAR'].map(fold).join('\\r\\n') + '\\r\\n';
const calendarIcs = calendar(null, false);
return req.hosts.map(h => ({ json: { host: h.name, url: h.calendarUrl + req.eventFile, ics: calendarIcs, talkUrl, emailIcs: calendar('REQUEST', true) } }));`
    }
  }
});

const saveEvent = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Save Event To Host Calendar',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
      method: 'PUT',
      url: expr('{{ $json.url }}'),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'nextCloudApi',
      sendBody: true,
      contentType: 'raw',
      rawContentType: 'text/calendar; charset=utf-8',
      body: expr('{{ $json.ics }}'),
      options: { response: { response: { responseFormat: 'text' } } }
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const prepareEmail = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Prepare Invite Email',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const req = $('Pick Hosts').first().json;
const ev = $('Build Calendar Events').first().json;
const TEMPLATE = Buffer.from('PCFET0NUWVBFIGh0bWw+PGh0bWwgbGFuZz0iZW4iPjxoZWFkPgogIDxtZXRhIGNoYXJzZXQ9InV0Zi04Ij4KICA8bWV0YSBuYW1lPSJ2aWV3cG9ydCIgY29udGVudD0id2lkdGg9ZGV2aWNlLXdpZHRoLCBpbml0aWFsLXNjYWxlPTEuMCI+CiAgPHRpdGxlPllvdSdyZSBib29rZWQg4oCUIEZsb3dOZXg8L3RpdGxlPgo8L2hlYWQ+Cjxib2R5IHN0eWxlPSJtYXJnaW46IDBweDsgcGFkZGluZzogMHB4OyBiYWNrZ3JvdW5kLWNvbG9yOiByZ2IoMjQ1LCAyNDUsIDI0NCk7IGZvbnQtZmFtaWx5OiAtYXBwbGUtc3lzdGVtLCBCbGlua01hY1N5c3RlbUZvbnQsICZxdW90O1NlZ29lIFVJJnF1b3Q7LCBSb2JvdG8sIEhlbHZldGljYSwgQXJpYWwsIHNhbnMtc2VyaWY7IC13ZWJraXQtZm9udC1zbW9vdGhpbmc6IGFudGlhbGlhc2VkOyBjb2xvcjogcmdiKDI0LCAyNCwgMjcpOyI+CiAgPHRhYmxlIHJvbGU9InByZXNlbnRhdGlvbiIgd2lkdGg9IjEwMCUiIGNlbGxwYWRkaW5nPSIwIiBjZWxsc3BhY2luZz0iMCIgYm9yZGVyPSIwIiBzdHlsZT0iYmFja2dyb3VuZC1jb2xvcjojZjVmNWY0O3BhZGRpbmc6NDBweCAxNnB4OyI+CiAgICA8dGJvZHk+PHRyPgogICAgICA8dGQgYWxpZ249ImNlbnRlciI+CiAgICAgICAgPCEtLSBNYWluIENvbnRhaW5lciAtLT4KICAgICAgICA8dGFibGUgcm9sZT0icHJlc2VudGF0aW9uIiB3aWR0aD0iMTAwJSIgY2VsbHBhZGRpbmc9IjAiIGNlbGxzcGFjaW5nPSIwIiBib3JkZXI9IjAiIHN0eWxlPSJtYXgtd2lkdGg6NTYwcHg7YmFja2dyb3VuZC1jb2xvcjojZmZmZmZmO2JvcmRlcjoxcHggc29saWQgI2U0ZTRlNztib3JkZXItcmFkaXVzOjhweDtvdmVyZmxvdzpoaWRkZW47Ij4KICAgICAgICAgIAogICAgICAgICAgPCEtLSBUb3AgQWNjZW50IEJhciAtLT4KICAgICAgICAgIDx0Ym9keT48dHI+CiAgICAgICAgICAgIDx0ZCBzdHlsZT0iaGVpZ2h0OjNweDtiYWNrZ3JvdW5kLWNvbG9yOiNmZjJhNmQ7Zm9udC1zaXplOjA7bGluZS1oZWlnaHQ6MDsiPiZuYnNwOzwvdGQ+CiAgICAgICAgICA8L3RyPgoKICAgICAgICAgIDwhLS0gSGVhZGVyIC0tPgogICAgICAgICAgPHRyPgogICAgICAgICAgICA8dGQgc3R5bGU9InBhZGRpbmc6MjhweCAzNnB4IDIwcHg7Ym9yZGVyLWJvdHRvbToxcHggc29saWQgI2Y0ZjRmNTsiPgogICAgICAgICAgICAgIDx0YWJsZSByb2xlPSJwcmVzZW50YXRpb24iIHdpZHRoPSIxMDAlIiBjZWxscGFkZGluZz0iMCIgY2VsbHNwYWNpbmc9IjAiIGJvcmRlcj0iMCI+CiAgICAgICAgICAgICAgICA8dGJvZHk+PHRyPgogICAgICAgICAgICAgICAgICA8dGQgYWxpZ249ImxlZnQiIHN0eWxlPSJmb250LWZhbWlseTogJnF1b3Q7U3BhY2UgR3JvdGVzayZxdW90OywgSW50ZXIsIC1hcHBsZS1zeXN0ZW0sIEJsaW5rTWFjU3lzdGVtRm9udCwgJnF1b3Q7U2Vnb2UgVUkmcXVvdDssIHNhbnMtc2VyaWY7IGZvbnQtc2l6ZTogMjBweDsgZm9udC13ZWlnaHQ6IDgwMDsgbGV0dGVyLXNwYWNpbmc6IC0wLjAyZW07IGNvbG9yOiByZ2IoOSwgOSwgMTEpOyI+CiAgICAgICAgICAgICAgICAgICAgRkxPVzxzcGFuIHN0eWxlPSJjb2xvcjojZmYyYTZkOyI+TkVYPC9zcGFuPgogICAgICAgICAgICAgICAgICA8L3RkPgogICAgICAgICAgICAgICAgICA8dGQgYWxpZ249InJpZ2h0IiBzdHlsZT0iZm9udC1zaXplOjEycHg7Zm9udC13ZWlnaHQ6NTAwO2NvbG9yOiM3MTcxN2E7bGV0dGVyLXNwYWNpbmc6MC4wMmVtOyI+CiAgICAgICAgICAgICAgICAgICAgQ2FsbCBDb25maXJtZWQKICAgICAgICAgICAgICAgICAgPC90ZD4KICAgICAgICAgICAgICAgIDwvdHI+CiAgICAgICAgICAgICAgPC90Ym9keT48L3RhYmxlPgogICAgICAgICAgICA8L3RkPgogICAgICAgICAgPC90cj4KCiAgICAgICAgICA8IS0tIEdyZWV0aW5nIC0tPgogICAgICAgICAgPHRyPgogICAgICAgICAgICA8dGQgc3R5bGU9InBhZGRpbmc6MzJweCAzNnB4IDI0cHg7Ij4KICAgICAgICAgICAgICA8aDEgc3R5bGU9Im1hcmdpbjowIDAgMTBweDtmb250LXNpemU6MjJweDtmb250LXdlaWdodDo2MDA7bGluZS1oZWlnaHQ6MS4zO2xldHRlci1zcGFjaW5nOi0wLjAyZW07Y29sb3I6IzA5MDkwYjsiPgogICAgICAgICAgICAgICAgWW91J3JlIGJvb2tlZCwge3tmaXJzdF9uYW1lfX0uCiAgICAgICAgICAgICAgPC9oMT4KICAgICAgICAgICAgICA8cCBzdHlsZT0ibWFyZ2luOjA7Zm9udC1zaXplOjE1cHg7bGluZS1oZWlnaHQ6MS42O2NvbG9yOiM1MjUyNWI7Ij4KICAgICAgICAgICAgICAgIFRoYW5rcyBmb3IgcmVhY2hpbmcgb3V0LiBIZXJlIGFyZSB0aGUgZGV0YWlscyBmb3IgeW91ciB1cGNvbWluZyBjYWxsIHdpdGggRmxvd05leC4KICAgICAgICAgICAgICA8L3A+CiAgICAgICAgICAgIDwvdGQ+CiAgICAgICAgICA8L3RyPgoKICAgICAgICAgIDwhLS0gTWVldGluZyBEZXRhaWxzIC0tPgogICAgICAgICAgPHRyPgogICAgICAgICAgICA8dGQgc3R5bGU9InBhZGRpbmc6MCAzNnB4IDI4cHg7Ij4KICAgICAgICAgICAgICA8dGFibGUgcm9sZT0icHJlc2VudGF0aW9uIiB3aWR0aD0iMTAwJSIgY2VsbHBhZGRpbmc9IjAiIGNlbGxzcGFjaW5nPSIwIiBib3JkZXI9IjAiIHN0eWxlPSJib3JkZXItdG9wOjFweCBzb2xpZCAjZTRlNGU3O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlNGU0ZTc7Ij4KICAgICAgICAgICAgICAgIDx0Ym9keT48dHI+CiAgICAgICAgICAgICAgICAgIDx0ZCBzdHlsZT0icGFkZGluZzoxNHB4IDA7d2lkdGg6ODhweDt2ZXJ0aWNhbC1hbGlnbjp0b3A7Zm9udC1zaXplOjEycHg7Zm9udC13ZWlnaHQ6NjAwO3RleHQtdHJhbnNmb3JtOnVwcGVyY2FzZTtsZXR0ZXItc3BhY2luZzowLjA2ZW07Y29sb3I6IzcxNzE3YTsiPgogICAgICAgICAgICAgICAgICAgIFdoZW4KICAgICAgICAgICAgICAgICAgPC90ZD4KICAgICAgICAgICAgICAgICAgPHRkIHN0eWxlPSJwYWRkaW5nOjE0cHggMDt2ZXJ0aWNhbC1hbGlnbjp0b3A7Zm9udC1zaXplOjE0cHg7bGluZS1oZWlnaHQ6MS41O2NvbG9yOiMwOTA5MGI7Ij4KICAgICAgICAgICAgICAgICAgICA8c3Ryb25nIHN0eWxlPSJmb250LXdlaWdodDo2MDA7Ij57e21lZXRpbmdfZGF0ZX19PC9zdHJvbmc+PGJyPgogICAgICAgICAgICAgICAgICAgIHt7bWVldGluZ190aW1lfX0gPHNwYW4gc3R5bGU9ImNvbG9yOiM3MTcxN2E7Ij4oe3t0aW1lem9uZX19KTwvc3Bhbj4KICAgICAgICAgICAgICAgICAgICB7e2lzdF9ibG9ja319CiAgICAgICAgICAgICAgICAgIDwvdGQ+CiAgICAgICAgICAgICAgICA8L3RyPgogICAgICAgICAgICAgICAgPHRyPgogICAgICAgICAgICAgICAgICA8dGQgc3R5bGU9InBhZGRpbmc6MTRweCAwO2JvcmRlci10b3A6MXB4IHNvbGlkICNmNGY0ZjU7d2lkdGg6ODhweDt2ZXJ0aWNhbC1hbGlnbjp0b3A7Zm9udC1zaXplOjEycHg7Zm9udC13ZWlnaHQ6NjAwO3RleHQtdHJhbnNmb3JtOnVwcGVyY2FzZTtsZXR0ZXItc3BhY2luZzowLjA2ZW07Y29sb3I6IzcxNzE3YTsiPgogICAgICAgICAgICAgICAgICAgIFdpdGgKICAgICAgICAgICAgICAgICAgPC90ZD4KICAgICAgICAgICAgICAgICAgPHRkIHN0eWxlPSJwYWRkaW5nOjE0cHggMDtib3JkZXItdG9wOjFweCBzb2xpZCAjZjRmNGY1O3ZlcnRpY2FsLWFsaWduOnRvcDtmb250LXNpemU6MTRweDtsaW5lLWhlaWdodDoxLjU7Y29sb3I6IzA5MDkwYjsiPgogICAgICAgICAgICAgICAgICAgIHt7aG9zdF9uYW1lc319CiAgICAgICAgICAgICAgICAgIDwvdGQ+CiAgICAgICAgICAgICAgICA8L3RyPgogICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgPC90Ym9keT48L3RhYmxlPgogICAgICAgICAgICA8L3RkPgogICAgICAgICAgPC90cj4KCiAgICAgICAgICA8IS0tIFByaW1hcnkgQ1RBIC0tPgogICAgICAgICAgPHRyPgogICAgICAgICAgICA8dGQgc3R5bGU9InBhZGRpbmc6MCAzNnB4IDI4cHg7IiBhbGlnbj0ibGVmdCI+CiAgICAgICAgICAgICAgPHRhYmxlIHJvbGU9InByZXNlbnRhdGlvbiIgY2VsbHBhZGRpbmc9IjAiIGNlbGxzcGFjaW5nPSIwIiBib3JkZXI9IjAiPgogICAgICAgICAgICAgICAgPHRib2R5Pjx0cj4KICAgICAgICAgICAgICAgICAgPHRkIHN0eWxlPSJiYWNrZ3JvdW5kLWNvbG9yOiByZ2IoMjU1LCA0MiwgMTA5KTsgYm9yZGVyLXJhZGl1czogNnB4OyI+CiAgICAgICAgICAgICAgICAgICAgPGEgaHJlZj0ie3t0YWxrX3VybH19IiBzdHlsZT0iZGlzcGxheTppbmxpbmUtYmxvY2s7cGFkZGluZzoxMnB4IDI0cHg7Zm9udC1zaXplOjE0cHg7Zm9udC13ZWlnaHQ6NjAwO2NvbG9yOiNmZmZmZmY7dGV4dC1kZWNvcmF0aW9uOm5vbmU7bGV0dGVyLXNwYWNpbmc6MC4wMWVtOyI+CiAgICAgICAgICAgICAgICAgICAgICBKT0lOIFRIRSBDQUxMPC9hPjwvdGQ+CiAgICAgICAgICAgICAgICA8L3RyPgogICAgICAgICAgICAgIDwvdGJvZHk+PC90YWJsZT4KICAgICAgICAgICAgICA8cCBzdHlsZT0ibWFyZ2luOjEycHggMCAwO2ZvbnQtc2l6ZToxM3B4O2xpbmUtaGVpZ2h0OjEuNTtjb2xvcjojNzE3MTdhOyI+CiAgICAgICAgICAgICAgICBPcGVucyBpbiB5b3VyIGJyb3dzZXIgLSBubyBhY2NvdW50IG9yIGRvd25sb2FkIG5lZWRlZC48YnI+CiAgICAgICAgICAgICAgICA8YSBocmVmPSJ7e3RhbGtfdXJsfX0iIHN0eWxlPSJjb2xvcjojNTI1MjViO3RleHQtZGVjb3JhdGlvbjp1bmRlcmxpbmU7d29yZC1icmVhazpicmVhay1hbGw7Ij57e3RhbGtfdXJsfX08L2E+CiAgICAgICAgICAgICAgPC9wPgogICAgICAgICAgICA8L3RkPgogICAgICAgICAgPC90cj4KCiAgICAgICAgICA8IS0tIFdoYXQgWW91IFNoYXJlZCAtLT4KICAgICAgICAgIDx0cj4KICAgICAgICAgICAgPHRkIHN0eWxlPSJwYWRkaW5nOjAgMzZweCAyOHB4OyI+CiAgICAgICAgICAgICAgPGRpdiBzdHlsZT0iZm9udC1zaXplOjExcHg7Zm9udC13ZWlnaHQ6NjAwO3RleHQtdHJhbnNmb3JtOnVwcGVyY2FzZTtsZXR0ZXItc3BhY2luZzowLjA2ZW07Y29sb3I6IzcxNzE3YTttYXJnaW4tYm90dG9tOjhweDsiPgogICAgICAgICAgICAgICAgV2hhdCB5b3Ugc2hhcmVkCiAgICAgICAgICAgICAgPC9kaXY+CiAgICAgICAgICAgICAgPGRpdiBzdHlsZT0icGFkZGluZzoxNHB4IDE2cHg7YmFja2dyb3VuZC1jb2xvcjojZmFmYWZhO2JvcmRlci1sZWZ0OjJweCBzb2xpZCAjZTRlNGU3O2ZvbnQtc2l6ZToxNHB4O2xpbmUtaGVpZ2h0OjEuNjtjb2xvcjojM2YzZjQ2OyI+CiAgICAgICAgICAgICAgICB7e3Byb2JsZW19fQogICAgICAgICAgICAgIDwvZGl2PgogICAgICAgICAgICA8L3RkPgogICAgICAgICAgPC90cj4KCiAgICAgICAgICA8IS0tIEZvb3RlciAtLT4KICAgICAgICAgIDx0cj4KICAgICAgICAgICAgPHRkIHN0eWxlPSJwYWRkaW5nOjIwcHggMzZweCAyOHB4O2JhY2tncm91bmQtY29sb3I6I2ZhZmFmYTtib3JkZXItdG9wOjFweCBzb2xpZCAjZjRmNGY1O2ZvbnQtc2l6ZToxM3B4O2xpbmUtaGVpZ2h0OjEuNjtjb2xvcjojNzE3MTdhOyI+CiAgICAgICAgICAgICAgQSBjYWxlbmRhciBpbnZpdGUgaXMgYXR0YWNoZWQgc28geW91IGNhbiBhZGQgdGhpcyB0byB5b3VyIGNhbGVuZGFyIGluIG9uZSBjbGljay48L3RkPjwvdHI+PC90Ym9keT48L3RhYmxlPgogICAgICA8L3RkPgogICAgPC90cj4KICA8L3Rib2R5PjwvdGFibGU+CgoKCjwvYm9keT48L2h0bWw+', 'base64').toString('utf8');
const h = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const first = req.name.split(/\\s+/)[0];
const local = DateTime.fromMillis(req.startMs, { zone: req.timezone });
const localEnd = DateTime.fromMillis(req.endMs, { zone: req.timezone });
const ist = DateTime.fromMillis(req.startMs, { zone: 'Asia/Kolkata' });
const istEnd = DateTime.fromMillis(req.endMs, { zone: 'Asia/Kolkata' });
const isIst = req.timezone === 'Asia/Kolkata' || req.timezone === 'Asia/Calcutta';
const hostNames = 'The FlowNex team';
const problemText = req.problem ? (req.problem.length > 700 ? req.problem.slice(0, 700) + '...' : req.problem) : '';
const values = {
  first_name: h(first),
  meeting_date: h(local.toFormat('cccc, d LLLL yyyy')),
  meeting_time: h(local.toFormat('h:mm a') + ' - ' + localEnd.toFormat('h:mm a')),
  timezone: h(req.timezone.replace(/_/g, ' ')),
  ist_block: isIst ? '' : '<div style="margin-top:3px;font-size:13px;color:#71717a;">' + h(ist.toFormat('h:mm a') + ' - ' + istEnd.toFormat('h:mm a') + ' IST, ' + ist.toFormat('ccc d LLL')) + '</div>',
  host_names: h(hostNames),
  talk_url: h(ev.talkUrl),
  problem: problemText ? h(problemText).replace(/\\r?\\n/g, '<br>') : '<em>Shared as a voice note.</em>',
};
let html = TEMPLATE;
for (const [k, v] of Object.entries(values)) html = html.split('{{' + k + '}}').join(v);
const text = 'Your meeting is booked, ' + first + '.\\n\\nWhen: ' + local.toFormat('cccc, d LLLL yyyy, h:mm a') + ' (' + req.timezone + ')' + (isIst ? '' : '\\n      ' + ist.toFormat('h:mm a') + ' IST') + '\\nWith: ' + hostNames + '\\nJoin: ' + ev.talkUrl + '\\n\\nOpens in your browser, no account or download needed.\\nA calendar invite is attached.\\nNeed a different time? Reply to this email.';
return [{
  json: {
    to: req.email,
    bcc: req.hosts.map(x => x.email).join(','),
    subject: 'Confirmed: FlowNex call on ' + local.toFormat('ccc d LLL, h:mm a') + ' (' + local.toFormat('ZZZZ') + ')',
    html, text, talkUrl: ev.talkUrl
  },
  binary: { invite: { data: Buffer.from(ev.emailIcs, 'utf8').toString('base64'), mimeType: 'text/calendar', fileName: 'invite.ics', fileExtension: 'ics' } }
}];`
    }
  }
});

const sendEmail = node({
  type: 'n8n-nodes-base.emailSend',
  version: 2.1,
  config: {
    name: 'Send Invite Email',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
      resource: 'email',
      operation: 'send',
      fromEmail: 'FlowNex <team@flownex-solutions.com>',
      toEmail: expr('{{ $json.to }}'),
      subject: expr('{{ $json.subject }}'),
      emailFormat: 'both',
      text: expr('{{ $json.text }}'),
      html: expr('{{ $json.html }}'),
      options: { appendAttribution: false, bccEmail: expr('{{ $json.bcc }}'), replyTo: 'team@flownex-solutions.com', fileAttachments: 'invite' }
    },
    credentials: { smtp: { id: 'flownexSmtpTeam01', name: 'FlowNex SMTP (team@)' } }
  }
});

const respondOk = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Respond Scheduled',
    parameters: {
      respondWith: 'json',
      responseBody: expr("{{ { success: true, duplicate: false, leadId: $('Pick Hosts').first().json.leadId, status: 'INVITE_SENT', meetingStatus: 'INVITE_SENT', invitationStatus: 'PENDING', meetingLink: $('Prepare Invite Email').first().json.talkUrl, calendarEventId: $('Pick Hosts').first().json.eventUid, meetingStartIST: $('Pick Hosts').first().json.startIST, message: 'Meeting booked and invite sent.' } }}"),
      options: { responseCode: 200 }
    }
  }
});

const respondConflict = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Respond Slot Taken',
    parameters: {
      respondWith: 'json',
      responseBody: expr("{{ { success: false, error: 'slot_unavailable', message: 'That time was just taken. Please check availability again.', details: {} } }}"),
      options: { responseCode: 409 }
    }
  }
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
export default workflow('flownex-meeting-request', 'FlowNex - Meeting Request', { settings: { executionOrder: 'v1', errorWorkflow: 'aG5Lq6gDSOgXuhay', saveDataErrorExecution: 'all' } })
  .add(webhook)
  .to(normalize)
  .to(isValid
    .onTrue(readKoushik.to(readManoj.to(pickHosts.to(hasHosts
      .onTrue(createRoom.to(hostItems.to(addHost.to(buildEvents.to(saveEvent.to(prepareEmail.to(sendEmail.to(respondOk))))))))
      .onFalse(respondConflict)))))
    .onFalse(respondInvalid));
