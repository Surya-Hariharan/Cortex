const { z } = require('zod');

const createFriendRequestSchema = z.object({
    addresseeEmail: z.string().email(),
});

const respondFriendRequestSchema = z.object({
    accept: z.boolean(),
});

const createWorkspaceSchema = z.object({
    name: z.string().min(1),
    kind: z.enum(['notebook', 'project']).default('notebook'),
    organizationId: z.string().uuid().optional(),
});

const updateWorkspaceSchema = z.object({
    name: z.string().min(1).optional(),
});

const createInvitationSchema = z.object({
    inviteeEmail: z.string().email(),
    role: z.enum(['editor', 'viewer']).default('viewer'),
});

const updateMemberRoleSchema = z.object({
    role: z.enum(['owner', 'editor', 'viewer']),
});

const createOrganizationSchema = z.object({
    name: z.string().min(1),
});

const addOrganizationMemberSchema = z.object({
    userId: z.string().uuid(),
    role: z.enum(['admin', 'member']).default('member'),
});

module.exports = {
    createFriendRequestSchema,
    respondFriendRequestSchema,
    createWorkspaceSchema,
    updateWorkspaceSchema,
    createInvitationSchema,
    updateMemberRoleSchema,
    createOrganizationSchema,
    addOrganizationMemberSchema,
};
