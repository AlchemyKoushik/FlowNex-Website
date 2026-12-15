import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

// "FlowNex - Lead Log". Called by the website (lib/flow/lead-log.ts) in the background after a booking succeeds.
// Voice note: saved to Nextcloud (flownex-automation: /Voice Notes/<leadId>.webm) with a public share link.
// Every booking: one row in the leads Google Sheet (service account), matched on "Lead ID" so retries don't duplicate.
// Auth: Header Auth credential "Header Auth account" (x-flownex-webhook-secret), created by the user.
// Sheet: "FlowNex Lead Sheet" / Sheet1, which keeps the legacy Alchemy header row. "Meeting ID" and "Calendar Event ID"
// stay empty on purpose: Alchemy's old "FlowNex - Meeting Status" poller reads this sheet and only acts on rows that have one.

const webhook = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: 'Lead Log Webhook',
    parameters: {
      httpMethod: 'POST',
      path: 'flownex/lead-log',
      authentication: 'headerAuth',
      responseMode: 'onReceived',
      options: { binaryPropertyName: 'voiceRecording' }
    },
    credentials: { httpHeaderAuth: { id: '2ELhtsfyUws59Hcs', name: 'Header Auth account' } }
  }
});

const readLead = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Read Lead',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const input = $input.first();
const b = input.json.body || {};
const s = (k) => String(b[k] ?? '').trim();
const leadId = s('leadId');
if (!/^FN-\\d{4}-\\d{6}$/.test(leadId)) throw new Error('Lead Log: missing or invalid leadId');
// The webhook stores an upload as voiceRecording0, voiceRecording1...: take whichever file arrived.
const files = input.binary || {};
const fileKey = Object.keys(files)[0];
const hasAudio = !!fileKey;
const ist = (iso) => iso ? DateTime.fromISO(iso).setZone('Asia/Kolkata').toFormat('d LLL yyyy, h:mm a') : '';
return [{ json: {
  leadId, hasAudio,
  name: s('name'), email: s('email'),
  date: s('preferredDate'), time: s('preferredTime'), timezone: s('timezone'),
  meetingIST: ist(s('startUtc')), meetingEndIST: ist(s('endUtc')),
  // The website only logs a booking after Meeting Request succeeded, and that happens only once the invite email is sent.
  invitationStatus: 'SENT',
  submittedIST: DateTime.now().setZone('Asia/Kolkata').toFormat('d LLL yyyy, h:mm a'),
  problemType: s('problemType') || (hasAudio ? 'Voice' : 'Text'),
  problem: s('problem'),
  meetingLink: s('meetingLink'),
  voicePath: '/Voice Notes/' + leadId + '.webm'
}, binary: hasAudio ? { voiceRecording: files[fileKey] } : undefined }];`
    }
  }
});

const hasVoice = ifElse({
  version: 2.2,
  config: {
    name: 'Has Voice Note?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr('{{ $json.hasAudio }}'), rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const ensureFolder = node({
  type: 'n8n-nodes-base.nextCloud',
  version: 1,
  config: {
    name: 'Ensure Voice Notes Folder',
    onError: 'continueRegularOutput',
    parameters: { resource: 'folder', operation: 'create', path: '/Voice Notes' },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const restore = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Back To Lead',
    parameters: { mode: 'runOnceForAllItems', jsCode: `return $('Read Lead').all();` }
  }
});

const upload = node({
  type: 'n8n-nodes-base.nextCloud',
  version: 1,
  config: {
    name: 'Upload Voice Note',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
      resource: 'file',
      operation: 'upload',
      path: expr('{{ $json.voicePath }}'),
      binaryDataUpload: true,
      binaryPropertyName: 'voiceRecording'
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const share = node({
  type: 'n8n-nodes-base.nextCloud',
  version: 1,
  config: {
    name: 'Share Voice Note',
    retryOnFail: true,
    maxTries: 2,
    parameters: {
      resource: 'file',
      operation: 'share',
      path: expr("{{ $('Read Lead').first().json.voicePath }}"),
      shareType: 3,
      options: { permissions: 1 }
    },
    credentials: { nextCloudApi: { id: 'flownexNcCred001', name: 'FlowNex Nextcloud (flownex-automation)' } }
  }
});

const buildRow = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Sheet Row',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const lead = $('Read Lead').first().json;
let voice = '', voiceUrl = '';
if (lead.hasAudio) {
  const r = $input.first().json;
  const share = (r.ocs && r.ocs.data) || r;
  voiceUrl = share.url || '';
  if (!voiceUrl || !/^[A-Za-z0-9]+$/.test(share.token || '')) throw new Error('Lead Log: Nextcloud share returned no link');
  // Nextcloud's own share page can't play audio-only .webm, so "Listen" opens the website's private player.
  voice = '=HYPERLINK("https://www.flownex-solutions.com/listen/' + share.token + '","Listen")';
}
const now = DateTime.now().setZone('Asia/Kolkata').toFormat('d LLL yyyy, h:mm a');
return [{ json: {
  'Lead ID': lead.leadId,
  'Name': lead.name,
  'Email': lead.email,
  'Preferred Date': lead.date,
  'Preferred Time': lead.time,
  'Client Timezone': lead.timezone,
  'Timezone': 'Asia/Kolkata',
  'Requested Time IST': lead.meetingIST,
  'Problem': lead.problem.replace(/^[=+\\-@]/, "'$&"),
  'Voice Recs': voice,
  'Voice File Link': voiceUrl,
  'Meeting Status': 'SCHEDULED',
  'Meeting Link': lead.meetingLink,
  'Meeting Start': lead.meetingIST,
  'Meeting End': lead.meetingEndIST,
  'Invitation Status': lead.invitationStatus,
  'Overall Lead Status': 'MEETING_SCHEDULED',
  'Created At': lead.submittedIST,
  'Updated At': now
} }];`
    }
  }
});

const sheet = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Add Lead To Sheet',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 5000,
    parameters: {
      resource: 'sheet',
      operation: 'appendOrUpdate',
      authentication: 'serviceAccount',
      documentId: { __rl: true, mode: 'id', value: '1r3dBdS3yrOraTzPaid2vYA6haiBb5eNzGvifL41t7WE', cachedResultName: 'FlowNex Lead Sheet' },
      sheetName: { __rl: true, mode: 'list', value: 'gid=0', cachedResultName: 'Sheet1' },
      columns: {
        mappingMode: 'autoMapInputData',
        value: {},
        matchingColumns: ['Lead ID'],
        schema: [{ id: 'Lead ID', displayName: 'Lead ID', required: false, defaultMatch: true, display: true, type: 'string', canBeUsedToMatch: true }]
      },
      options: { cellFormat: 'USER_ENTERED', handlingExtraData: 'ignoreIt' }
    },
    credentials: { googleApi: { id: 'kH4yjfNFMOGm4VcW', name: "Koushik's GSA for GSheet Actions" } }
  }
});

export default workflow('flownex-lead-log', 'FlowNex - Lead Log')
  .add(webhook)
  .to(readLead)
  .to(hasVoice
    .onTrue(ensureFolder.to(restore.to(upload.to(share.to(buildRow.to(sheet))))))
    .onFalse(buildRow));
