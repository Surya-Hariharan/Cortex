-- The compatibility API owns authorization for these tables. Keep direct
-- clients behind RLS and preserve the server database role's existing grants.
REVOKE ALL PRIVILEGES ON TABLE
    public.friend_requests,
    public.organizations,
    public.organization_members,
    public.workspaces,
    public.notebook_permissions,
    public.collaboration_invites
FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS friend_requests_participant ON public.friend_requests;
DROP POLICY IF EXISTS organizations_member ON public.organizations;
DROP POLICY IF EXISTS organization_members_self_org ON public.organization_members;
DROP POLICY IF EXISTS workspaces_member ON public.workspaces;
DROP POLICY IF EXISTS notebook_permissions_member ON public.notebook_permissions;
DROP POLICY IF EXISTS collaboration_invites_workspace_member ON public.collaboration_invites;
