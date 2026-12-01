const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.NODE_ENV = 'test';
const collaboration = require('../src/services/collaboration.service');
const collaborationRepo = require('../src/repositories/collaboration.repository');
const devices = require('../src/repositories/devices.repository');
const { requireActiveDevice } = require('../src/services/device-access.service');
const { updatePreferencesSchema } = require('../src/schemas/users.schemas');

test('organization mutations require an administrator and workspace links require membership', async (t) => {
    const role = t.mock.method(collaborationRepo, 'getOrganizationMemberRole', async () => 'member');
    const add = t.mock.method(collaborationRepo, 'addOrganizationMember', async () => ({ role: 'member' }));
    const remove = t.mock.method(collaborationRepo, 'removeOrganizationMember', async () => {});

    await assert.rejects(collaboration.addOrganizationMember('org', 'member', 'target', 'member'), { status: 403 });
    await assert.rejects(collaboration.removeOrganizationMember('org', 'member', 'target'), { status: 403 });
    assert.equal(add.mock.callCount(), 0);
    assert.equal(remove.mock.callCount(), 0);
    role.mock.mockImplementation(async () => null);
    await assert.rejects(collaboration.createWorkspace('outsider', { name: 'Notes', organizationId: 'org' }), { status: 403 });

    role.mock.mockImplementation(async () => 'admin');
    assert.deepEqual(await collaboration.addOrganizationMember('org', 'admin', 'target', 'member'), { role: 'member' });
    assert.deepEqual(await collaboration.removeOrganizationMember('org', 'admin', 'target'), { success: true });
});

test('an invitation response delegates the authenticated account to the atomic repository operation', async (t) => {
    const respond = t.mock.method(collaborationRepo, 'respondToInvitation', async () => null);
    await assert.rejects(collaboration.acceptInvitation('fixture', 'account'), { status: 400 });
    assert.equal(respond.mock.calls[0].arguments[0].userId, 'account');
    respond.mock.mockImplementation(async () => ({ workspace_id: 'workspace', role: 'viewer' }));
    assert.deepEqual(await collaboration.acceptInvitation('fixture', 'account'), { workspaceId: 'workspace', role: 'viewer' });
});

test('device attribution requires ownership and an active device', async (t) => {
    const get = t.mock.method(devices, 'findById', async () => ({ user_id: 'another-account' }));
    await assert.rejects(requireActiveDevice('account', 'device'), { status: 403 });
    get.mock.mockImplementation(async () => ({ user_id: 'account', revoked_at: new Date() }));
    await assert.rejects(requireActiveDevice('account', 'device'), { status: 403 });
    get.mock.mockImplementation(async () => ({ user_id: 'account', revoked_at: null }));
    await requireActiveDevice('account', 'device');
});

test('preferences still accept nested JSON after upgrading the validator', () => {
    const body = { preferences: { theme: 'dark', reminders: { enabled: true } } };
    assert.deepEqual(updatePreferencesSchema.parse(body), body);
});
