import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoute, resolveLocation } from './routes.ts';

test('buildRoute generates semantic URLs for Quick Create and legacy links', () => {
  assert.equal(buildRoute('projects', { new: true }), '/projects/new');
  assert.equal(buildRoute('create_boq', { new: true }), '/boqs/new');
  assert.equal(buildRoute('quotations', { new: true }), '/quotations/new');
  assert.equal(buildRoute('project_expenses', { new: true }), '/expenses/new');
  assert.equal(buildRoute('payables'), '/payables');
  assert.equal(buildRoute('receivables'), '/receivables');
  assert.equal(buildRoute('project_workspace', { projectId: 'prj-1', tab: 'BOQ' }), '/projects/prj-1?tab=BOQ');
  assert.equal(buildRoute('create_boq', { boqId: 'boq-1', versionId: 'ver-2' }), '/boqs/boq-1?versionId=ver-2');
});

test('resolveLocation resolves Quick Create, detail params, and pages cleanly', () => {
  assert.deepEqual(resolveLocation('/', ''), { activePage: 'dashboard', isNew: false });
  assert.deepEqual(resolveLocation('/projects/new', ''), { activePage: 'projects', isNew: true });
  assert.deepEqual(resolveLocation('/projects/p-42', ''), {
    activePage: 'project_workspace',
    projectId: 'p-42',
    isNew: false,
  });
  assert.deepEqual(resolveLocation('/boqs/new', ''), { activePage: 'create_boq', isNew: true });
  assert.deepEqual(resolveLocation('/create-boq', ''), { activePage: 'create_boq', isNew: true });
  assert.deepEqual(resolveLocation('/boqs/b-99', ''), {
    activePage: 'create_boq',
    boqId: 'b-99',
    isNew: false,
  });
  assert.deepEqual(resolveLocation('/boqs', ''), { activePage: 'all_boqs', isNew: false });
  assert.deepEqual(resolveLocation('/quotations/new', ''), { activePage: 'quotations', isNew: true });
  assert.deepEqual(resolveLocation('/quotations/q-7', ''), {
    activePage: 'quotations',
    quotationId: 'q-7',
    isNew: false,
  });
  assert.deepEqual(resolveLocation('/expenses/new', ''), { activePage: 'project_expenses', isNew: true });
  assert.deepEqual(resolveLocation('/clients', '?new=1'), { activePage: 'clients', isNew: true });
});
