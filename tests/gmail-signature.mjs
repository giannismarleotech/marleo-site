import assert from 'node:assert/strict';
import {brandedMail,withSignature,withTextSignature,GMAIL_SIGNATURE,withMarketingSignature,withMarketingText} from '../supabase/functions/_shared/marleo-brand.mjs';
const html=brandedMail('Test','Hallo, dit is een test.');
for(const value of ['Giannis Baert','Founder','tel:+32456920025','mailto:giannis@marleo.tech','AI systems','Custom CRM','IT engineering','marleo-email-logo-light-20261209.png'])assert.ok(html.includes(value));
assert.equal((withSignature(html).match(/data-marleo-signature/g)||[]).length,1);
assert.ok(withSignature('<html><body>Hallo</body></html>').includes(GMAIL_SIGNATURE+'</div></body>'));
assert.equal(withTextSignature(withTextSignature('Hallo')),withTextSignature('Hallo'));
console.log('11 Gmail signature checks passed.');

const campaign=withMarketingSignature(html);
assert.doesNotMatch(campaign,/Giannis|Founder|456.?92|giannis@/i);
assert.match(campaign,/data-marleo-signature="company"/);
assert.equal(withMarketingSignature(campaign),campaign);
assert.doesNotMatch(withMarketingText(withTextSignature('Hallo')),/Giannis|456.?92|giannis@/i);
assert.equal(withMarketingText(withMarketingText('Hallo')),withMarketingText('Hallo'));
assert.doesNotMatch(brandedMail('Campagne','Hallo',{marketing:true}),/Giannis|Founder|456.?92|giannis@/i);
console.log('Campaign company identity, idempotency and separate personal signature passed.');
