---
title: GitHub organization security settings vs CIS supply chain controls
description: Checks a GitHub organization's 2FA requirement, base repository permission and repository creation policy against CIS Software Supply Chain controls, with raw values and PASS/FAIL verdicts.
verb: select
status: draft
providers: [github]
services: [orgs]
tags: [github, orgs, security, cspm, compliance, cis, mfa, supply-chain]
keywords: [cis benchmark, two factor, 2fa enforcement, base permissions, repository creation, org security posture]
intent_keywords:
  - does my github org require 2fa
  - check github organization settings against cis
  - audit github org security posture
  - can members create public repos in my github org
  - what is the default repository permission for my org
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: org
    type: identifier
    required: true
    description: GitHub organization login
    example: stackql
outputs:
  - name: login
    type: string
    description: Organization login
  - name: two_factor_requirement_enabled
    type: boolean
    description: True when the org requires two-factor authentication for everyone with access
  - name: default_repository_permission
    type: string
    description: Base permission for members on org repositories (read, write, admin or none)
  - name: members_can_create_repositories
    type: boolean
    description: Whether members can create repositories at all
  - name: members_can_create_public_repositories
    type: boolean
    description: Whether members can create public repositories
  - name: members_can_change_repo_visibility
    type: boolean
    description: Whether repository admins can change visibility
  - name: members_can_delete_repositories
    type: boolean
    description: Whether repository admins can delete repositories
  - name: members_can_invite_outside_collaborators
    type: boolean
    description: Whether members can invite outside collaborators
  - name: web_commit_signoff_required
    type: boolean
    description: Whether commits made through the web UI require sign-off
  - name: cis_require_mfa
    type: string
    description: PASS when the organization requires 2FA ("Ensure the organization is requiring members to use MFA")
  - name: cis_strict_base_permissions
    type: string
    description: PASS when the base permission is read or none ("Ensure strict base permissions are set for repositories")
  - name: cis_limit_repo_creation
    type: string
    description: PASS when members cannot create repositories ("Ensure repository creation is limited to specific members")
cost:
  fan_out: none
  expensive: false
---

Assesses one GitHub organization against the organization-level controls of
the CIS Software Supply Chain Security benchmark in a single call: the 2FA
requirement, strict base repository permissions and limiting repository
creation. Each control returns a PASS/FAIL verdict with the raw settings
alongside as audit evidence, plus the related member-privilege settings a
reviewer usually asks about next.

## Query

```sql
SELECT
login,
two_factor_requirement_enabled,
default_repository_permission,
members_can_create_repositories,
members_can_create_public_repositories,
members_can_change_repo_visibility,
members_can_delete_repositories,
members_can_invite_outside_collaborators,
web_commit_signoff_required,
CASE WHEN two_factor_requirement_enabled = 1 OR two_factor_requirement_enabled = 'true' THEN 'PASS' ELSE 'FAIL' END as cis_require_mfa,
CASE WHEN default_repository_permission = 'read' OR default_repository_permission = 'none' THEN 'PASS' ELSE 'FAIL' END as cis_strict_base_permissions,
CASE WHEN members_can_create_repositories = 0 OR members_can_create_repositories = 'false' THEN 'PASS' ELSE 'FAIL' END as cis_limit_repo_creation
FROM github.orgs.orgs
WHERE org = '{{org}}';
```

## Notes

These settings are only returned to an organization owner: GitHub documents
that the authenticated user must be an owner to see the full organization
details, and a personal access token (classic) needs the admin:org scope.
Called as a non-owner the security fields come back null and every verdict
reads FAIL, so confirm the caller is an owner before reporting findings. The
verdict columns quote the control wording of the CIS Software Supply Chain
Security benchmark (CIS publishes a GitHub edition under that program);
control numbers differ between guide versions, so cite controls by wording.
CIS treats repository creation as limited to specific members, so a FAIL on
cis_limit_repo_creation can be acceptable where creation is restricted to
private repositories (members_can_create_public_repositories false) by
policy - report it with that context. The 2FA requirement covers members,
outside collaborators and billing managers; it does not prove that
phishing-resistant methods are in use. Boolean columns compare as 1 and 0
on the default SQLite backend; matching both 1 and 'true' keeps the checks
robust across backends. Write these checks as OR comparisons: the stackql
parser rejects IN lists inside CASE expressions.
