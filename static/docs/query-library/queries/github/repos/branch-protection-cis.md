---
title: GitHub branch protection vs CIS supply chain controls
description: Checks the protection rules on one repository branch against CIS Software Supply Chain branch protection controls - review approvals, stale review dismissal, admin enforcement, signed commits, linear history, force push and deletion.
verb: select
status: draft
providers: [github]
services: [repos]
tags: [github, repos, security, cspm, compliance, cis, branch-protection, supply-chain]
keywords: [cis benchmark, branch protection, required reviews, enforce admins, signed commits, force push, code review policy]
intent_keywords:
  - is my main branch protected
  - check branch protection against cis
  - does the default branch require two approvals
  - are force pushes allowed on main
  - audit github branch protection rules
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: owner
    type: identifier
    required: true
    description: Repository owner (organization or user login)
    example: stackql
  - name: repo
    type: identifier
    required: true
    description: Repository name
    example: stackql
  - name: branch
    type: string
    required: false
    default: main
    description: Branch to assess, normally the default branch
    example: main
outputs:
  - name: required_approving_review_count
    type: integer
    description: Approvals required before merge, null when pull request reviews are not required
  - name: dismiss_stale_reviews
    type: boolean
    description: Whether new commits dismiss existing approvals
  - name: require_code_owner_reviews
    type: boolean
    description: Whether code owner review is required
  - name: enforce_admins
    type: boolean
    description: Whether the rules apply to administrators
  - name: required_signatures
    type: boolean
    description: Whether signed commits are required
  - name: required_linear_history
    type: boolean
    description: Whether merge commits are blocked
  - name: allow_force_pushes
    type: boolean
    description: Whether force pushes are allowed
  - name: allow_deletions
    type: boolean
    description: Whether the branch can be deleted
  - name: cis_two_approvals
    type: string
    description: PASS when at least two approvals are required ("Ensure any change to code receives approval of two strongly authenticated users")
  - name: cis_dismiss_stale_approvals
    type: string
    description: PASS when stale approvals are dismissed ("Ensure previous approvals are dismissed when updates are introduced to a code change proposal")
  - name: cis_enforce_admins
    type: string
    description: PASS when rules apply to admins ("Ensure branch protection rules are enforced on administrators")
  - name: cis_signed_commits
    type: string
    description: PASS when signed commits are required ("Ensure verifying signed commits of new changes before merging")
  - name: cis_linear_history
    type: string
    description: PASS when linear history is required ("Ensure linear history is required")
  - name: cis_deny_force_push
    type: string
    description: PASS when force pushes are denied ("Ensure force pushes code to branches is denied")
  - name: cis_deny_deletion
    type: string
    description: PASS when branch deletion is denied ("Ensure branch deletions are denied")
cost:
  fan_out: none
  expensive: false
  notes: One request per branch; sweeping an organization costs one call per repository
related:
  - github/repos/org-repos-list
  - github/orgs/org-security-settings-cis
---

Assesses the classic branch protection rule on one branch, normally the
default branch, against the branch protection controls of the CIS Software
Supply Chain Security benchmark. Each control returns a PASS/FAIL verdict
alongside the raw setting as audit evidence.

## Query

```sql
SELECT
json_extract(required_pull_request_reviews, '$.required_approving_review_count') as required_approving_review_count,
json_extract(required_pull_request_reviews, '$.dismiss_stale_reviews') as dismiss_stale_reviews,
json_extract(required_pull_request_reviews, '$.require_code_owner_reviews') as require_code_owner_reviews,
json_extract(enforce_admins, '$.enabled') as enforce_admins,
json_extract(required_signatures, '$.enabled') as required_signatures,
json_extract(required_linear_history, '$.enabled') as required_linear_history,
json_extract(allow_force_pushes, '$.enabled') as allow_force_pushes,
json_extract(allow_deletions, '$.enabled') as allow_deletions,
CASE WHEN json_extract(required_pull_request_reviews, '$.required_approving_review_count') >= 2 THEN 'PASS' ELSE 'FAIL' END as cis_two_approvals,
CASE WHEN json_extract(required_pull_request_reviews, '$.dismiss_stale_reviews') = 1 THEN 'PASS' ELSE 'FAIL' END as cis_dismiss_stale_approvals,
CASE WHEN json_extract(enforce_admins, '$.enabled') = 1 THEN 'PASS' ELSE 'FAIL' END as cis_enforce_admins,
CASE WHEN json_extract(required_signatures, '$.enabled') = 1 THEN 'PASS' ELSE 'FAIL' END as cis_signed_commits,
CASE WHEN json_extract(required_linear_history, '$.enabled') = 1 THEN 'PASS' ELSE 'FAIL' END as cis_linear_history,
CASE WHEN json_extract(allow_force_pushes, '$.enabled') = 0 THEN 'PASS' ELSE 'FAIL' END as cis_deny_force_push,
CASE WHEN json_extract(allow_deletions, '$.enabled') = 0 THEN 'PASS' ELSE 'FAIL' END as cis_deny_deletion
FROM github.repos.branch_protection
WHERE owner = '{{owner}}'
AND repo = '{{repo}}'
AND branch = '{{branch}}';
```

## Notes

GitHub answers 404 Not Found both when the branch has no classic protection
rule and when the caller lacks admin access to the repository (an
unauthenticated call always gets 404), so an empty result is a failing
finding only once admin access is confirmed. This query reads classic branch
protection only; repository rulesets are a separate mechanism and a branch
governed solely by a ruleset also returns no rows here, so check rulesets
before reporting an unprotected branch. Protected branches on private repositories
need a paid GitHub plan. The verdict columns quote the control wording of
the CIS Software Supply Chain Security benchmark (CIS publishes a GitHub
edition under that program); control numbers differ between guide versions,
so cite controls by wording. A null required_approving_review_count means
pull request reviews are not required, which fails the two-approval check.
To sweep an organization, list repositories with github/repos/org-repos-list
and run this once per repository against its default_branch. json_extract
returns booleans as 1 and 0 on the default SQLite backend.
