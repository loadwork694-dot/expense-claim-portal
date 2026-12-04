const test = require('node:test');
const assert = require('node:assert/strict');
const { claimAccessFilter } = require('./companyAccess');

test('employee claim access is limited to their company and own claims', () => {
  assert.deepEqual(claimAccessFilter({
    id: 'employee-1',
    role: 'Employee',
    companyId: 'company-1'
  }), {
    companyId: 'company-1',
    employee: 'employee-1'
  });
});

test('reviewer claim access remains company-scoped', () => {
  assert.deepEqual(claimAccessFilter({
    id: 'manager-1',
    role: 'Manager',
    companyId: 'company-1'
  }), {
    companyId: 'company-1'
  });
});
