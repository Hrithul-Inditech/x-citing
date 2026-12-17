/**
 * Secret Santa mailer: emails people when the colleague they drew changes their gift tag.
 *
 * This doesn't run on the website. It lives in a Google Apps Script project (see README, "Turn on
 * update emails") and looks at the database every 5 minutes. That keeps every pick secret: the
 * browser of the person changing their tag never learns that anyone is following it.
 *
 * Script property needed: SERVICE_ACCOUNT = the whole private key file from the Firebase console.
 */
const SENDER = 'X-citing Carnival Secret Santa';
const QUIET = 2 * 60 * 1000;            // wait until someone has stopped editing for this long, so ten edits make one email
const LOOK_BACK = 3 * 24 * 3600 * 1000; // only tags saved this recently are read, which keeps within the free database limits

/** Run this once by hand. It remembers every tag as it is now, then starts the 5-minute check. */
function setup() {
  const db = connect_();
  const props = PropertiesService.getScriptProperties();
  const tags = db.query('wishes', 'updated', 'GREATER_THAN_OR_EQUAL', {integerValue: '0'});
  tags.forEach(t => props.setProperty('tag_' + t.id, JSON.stringify(fingerprint_(t.data))));
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'checkTags').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkTags').timeBased().everyMinutes(5).create();
  console.log('Ready. Tags remembered: ' + tags.length + '. Emails left today: ' + MailApp.getRemainingDailyQuota());
}

/** Runs every 5 minutes. */
function checkTags() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // the previous check is still running
  try {
    const db = connect_(), props = PropertiesService.getScriptProperties(), now = Date.now();
    db.query('wishes', 'updated', 'GREATER_THAN_OR_EQUAL', {integerValue: String(now - LOOK_BACK)}).forEach(t => {
      const age = now - t.data.updated;
      if (age >= 0 && age < QUIET) return;
      const key = 'tag_' + t.id, saved = props.getProperty(key) || JSON.stringify(fingerprint_({})); // a new tag starts out empty
      const before = JSON.parse(saved), after = fingerprint_(t.data);
      if (JSON.stringify(after) === saved) return;
      // Their Santa picked them from the list (user id), or typed their email before they had a tag
      const ids = [t.id, db.emailOf(t.id)].filter(Boolean).map(v => ({stringValue: v}));
      const santas = db.query('watches', 'who', 'IN', {arrayValue: {values: ids}});
      if (santas.length > MailApp.getRemainingDailyQuota()) return console.warn('Out of emails for today; trying again later.');
      // Remembered before sending: if something breaks, an email is missed rather than repeated every 5 minutes
      props.setProperty(key, JSON.stringify(after));
      santas.forEach(s => {
        // The log names nobody, so reading it doesn't give a Secret Santa away
        try { MailApp.sendEmail(Object.assign({to: s.data.email, name: SENDER}, message_(t.data, before, after, s.data.site))); }
        catch (err) { console.error('An email could not be sent: ' + err); }
      });
    });
  } finally { lock.releaseLock(); }
}

// ---- what changed ----
const wishes_ = tag => (Array.isArray(tag.items) ? tag.items : []).filter(it => it && it.title);

/** A short fingerprint of a tag. The order of the wishes and the person's name don't count as changes. */
function fingerprint_(tag) {
  const items = wishes_(tag), top = items.filter(it => it.top)[0];
  return {
    w: items.map(it => hash_([it.title, it.note, it.price, it.link])).sort(),
    t: top ? hash_([top.title]) : '',
    h: tag.hints ? hash_([tag.hints]) : ''
  };
}
function hash_(parts) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(parts), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes).slice(0, 10);
}

function message_(tag, before, after, site) {
  const name = String(tag.name || 'Your colleague').replace(/\s+/g, ' ');
  const line = it => '  • ' + it.title + (it.top ? ' (top pick)' : '') + (it.price ? ', ' + it.price : '') + (it.note ? ', ' + it.note : '') + (it.link ? ' ' + it.link : '');
  const items = wishes_(tag).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0));
  const fresh = items.filter(it => before.w.indexOf(hash_([it.title, it.note, it.price, it.link])) < 0);
  const gone = before.w.length + fresh.length - after.w.length;
  const first = !before.w.length && !before.h; // nothing was on the tag before
  const other = [];
  if (gone > 0) other.push(gone === 1 ? 'One earlier wish was removed or reworded.' : gone + ' earlier wishes were removed or reworded.');
  if (after.t !== before.t) other.push(after.t ? 'They chose a different top pick.' : 'They no longer have a top pick.');
  if (after.h !== before.h) other.push(after.h ? 'Their "Good to know" hints changed.' : 'They removed their "Good to know" hints.');
  const parts = ['Ho ho ho! ' + name + (first ? ' pinned their gift tag.' : ' changed their gift tag.')];
  if (!first && fresh.length) parts.push('New on the tag:\n' + fresh.map(line).join('\n'));
  if (!first && other.length) parts.push(other.join('\n'));
  parts.push((first ? 'On the tag:\n' : 'The whole tag now:\n') + (items.length ? items.map(line).join('\n') : '  No wishes at the moment.') + (tag.hints ? '\n\nGood to know: ' + tag.hints : ''));
  if (site) parts.push('Open the board: ' + site);
  parts.push('You get these emails because you said you are Secret Santa for ' + name + '. To stop them, open the board and press "Stop the emails". ' + name + " doesn't know you follow their tag.");
  return {subject: name + (first ? ' pinned' : ' changed') + ' their Secret Santa wishlist', body: parts.join('\n\n')};
}

// ---- database and accounts (Firebase's REST interfaces) ----
function connect_() {
  const raw = PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT');
  if (!raw) throw new Error('Add the script property SERVICE_ACCOUNT first (see the README).');
  const account = JSON.parse(raw), token = token_(account);
  const post = (url, body) => fetch_(url, {method: 'post', contentType: 'application/json', headers: {Authorization: 'Bearer ' + token}, payload: JSON.stringify(body)});
  return {
    /** The work email behind a user id. The board itself never shows it. */
    emailOf: id => {
      const res = post('https://identitytoolkit.googleapis.com/v1/projects/' + account.project_id + '/accounts:lookup', {localId: [id]});
      return res.users && res.users[0].email ? res.users[0].email.toLowerCase() : null;
    },
    query: (collection, field, op, value) => {
      const res = post('https://firestore.googleapis.com/v1/projects/' + account.project_id + '/databases/(default)/documents:runQuery',
        {structuredQuery: {from: [{collectionId: collection}], where: {fieldFilter: {field: {fieldPath: field}, op: op, value: value}}}});
      return res.filter(r => r.document).map(r => ({id: r.document.name.split('/').pop(), data: plain_({mapValue: {fields: r.document.fields}})}));
    }
  };
}
function token_(account) {
  const enc = v => Utilities.base64EncodeWebSafe(v).replace(/=+$/, ''), now = Math.floor(Date.now() / 1000);
  const unsigned = enc(JSON.stringify({alg: 'RS256', typ: 'JWT'})) + '.' + enc(JSON.stringify({
    iss: account.client_email, scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  }));
  const signature = enc(Utilities.computeRsaSha256Signature(unsigned, account.private_key));
  return fetch_('https://oauth2.googleapis.com/token', {
    method: 'post', payload: {grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + signature}
  }).access_token;
}
function fetch_(url, options) {
  const res = UrlFetchApp.fetch(url, Object.assign({muteHttpExceptions: true}, options));
  if (res.getResponseCode() !== 200) throw new Error('Firebase answered ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 500));
  return JSON.parse(res.getContentText());
}
/** Firestore's typed values, such as {stringValue: 'x'}, as ordinary ones. */
function plain_(v) {
  if (v.mapValue) { const o = {}, f = v.mapValue.fields || {}; Object.keys(f).forEach(k => { o[k] = plain_(f[k]); }); return o; }
  if (v.arrayValue) return (v.arrayValue.values || []).map(plain_);
  if ('integerValue' in v || 'doubleValue' in v) return Number('integerValue' in v ? v.integerValue : v.doubleValue);
  return 'nullValue' in v ? null : Object.values(v)[0];
}
