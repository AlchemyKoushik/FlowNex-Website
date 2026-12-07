import { workflow, node, trigger, expr } from '@n8n/workflow-sdk';

// Live as "FlowNex - Error Alert" (aG5Lq6gDSOgXuhay). Set as errorWorkflow on the Availability and
// Meeting Request workflows: production failures email both founders from team@.

const onError = trigger({
  type: 'n8n-nodes-base.errorTrigger',
  version: 1,
  config: { name: 'On Scheduler Error' }
});

const build = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Alert',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const e = $input.first().json;
const ex = e.execution || {};
const wf = e.workflow || {};
const h = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const when = DateTime.now().setZone('Asia/Kolkata').toFormat('d LLL yyyy, h:mm a') + ' IST';
const msg = (ex.error && (ex.error.message || ex.error.description)) || 'Unknown error';
const html = '<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:14px;color:#18181b;line-height:1.6">' +
  '<div style="border-left:3px solid #ff2a6d;padding-left:12px;margin-bottom:16px"><strong>FlowNex automation failed</strong><br>' + h(when) + '</div>' +
  '<p><strong>Workflow:</strong> ' + h(wf.name) + '<br><strong>Failed step:</strong> ' + h(ex.lastNodeExecuted) + '<br><strong>Error:</strong> ' + h(msg) + '</p>' +
  (ex.url ? '<p><a href="' + h(ex.url) + '" style="color:#ff2a6d">Open the failed run in n8n</a> (shows the visitor details and what already happened)</p>' : '') +
  '<p style="color:#71717a">If this was a booking, check whether the calendar event and Talk room were created, then email the visitor from team@ if they did not get their invite.</p></div>';
return [{ json: { subject: 'Automation failed: ' + (wf.name || 'FlowNex workflow') + ' (' + (ex.lastNodeExecuted || 'unknown step') + ')', html } }];`
    }
  }
});

const send = node({
  type: 'n8n-nodes-base.emailSend',
  version: 2.1,
  config: {
    name: 'Email Founders',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 5000,
    parameters: {
      resource: 'email',
      operation: 'send',
      fromEmail: 'FlowNex Alerts <team@flownex-solutions.com>',
      toEmail: 'koushik@flownex-solutions.com, manoj@flownex-solutions.com',
      subject: expr('{{ $json.subject }}'),
      emailFormat: 'html',
      html: expr('{{ $json.html }}'),
      options: { appendAttribution: false }
    },
    credentials: { smtp: { id: 'flownexSmtpTeam01', name: 'FlowNex SMTP (team@)' } }
  }
});

export default workflow('flownex-error-alert', 'FlowNex - Error Alert')
  .add(onError)
  .to(build)
  .to(send);
