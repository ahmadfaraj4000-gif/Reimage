import { fullScaleAnswers } from '../functions/storefront/full-scale.ts';
import { strict as assert } from 'node:assert';

const sample = {
  business: 'Example', name: 'A. Test', industry: 'Fitness', location: 'Studio',
  sameContact: true, days: ['Tue', 'Wed'], time: ['Flexible'],
  talent: ['Employees', 'Business owner'], goals: ['Increase sales', 'Generate more leads'],
};
const validate = (changes = {}) => fullScaleAnswers({ ...sample, ...changes }, 'a@example.com', '8605550100');

Deno.test('uses checkout contacts, preserves multi-select answers and omits stale fields', () => {
  assert.deepEqual(validate({email:'wrong',siteName:'old',notes:'  Bring lights  ',extra:'unused'}), {
    ...sample, email:'a@example.com', phone:'8605550100', notes:'Bring lights'
  });
});
Deno.test('requires a separate filming contact only when selected', () => {
  assert.equal(validate({sameContact:false}),null);
  assert.equal(validate({sameContact:false,siteName:'Pat',sitePhone:'123'}),null);
  assert.ok(validate({sameContact:false,siteName:'Pat',sitePhone:'8605550102'}));
});
Deno.test('rejects missing, conflicting, oversized and unknown answers',()=>{
  for(const key of Object.keys(sample)) assert.equal(validate({[key]:null}),null);
  for(const invalid of [{talent:['Employees','Undecided']},{days:['Fri','Fri']},{days:['other']},
    {goals:[]},{time:['Evening','Morning']},{website:'javascript:alert(1)'},{notes:'a'.repeat(1501)},
    {industry:'Unknown'},{business:' '}]) assert.equal(validate(invalid),null);
});
