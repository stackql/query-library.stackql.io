---
title: Databricks account service principals
description: Lists the service principals in a Databricks account with application id and active state, plus the account roles each one holds.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [iam]
tags: [databricks, iam, identity, security, inventory, views]
keywords: [service principal, application id, machine identity, oauth client, automation identity]
intent_keywords:
  - list databricks service principals
  - which databricks service principals are active
  - which databricks service principals are account admins
  - databricks machine identities
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: id
    type: string
    description: Numeric account-level id, used by workspace assignments and access details
  - name: displayName
    type: string
    description: Service principal name
  - name: applicationId
    type: string
    description: Application id (GUID), the OAuth client id the principal authenticates with
  - name: active
    type: string
    description: true when the principal can authenticate
  - name: externalId
    type: string
    description: Identity provider id when provisioned through SCIM, otherwise null
cost:
  fan_out: account
  expensive: false
related:
  - databricks/iam/account-roles
  - databricks/iam/rule-set-grants
  - databricks/iam/workspace-service-principals
---

Lists the service principals in a Databricks account - the non-human
identities used by automation, CI pipelines and integrations. Each one
authenticates with OAuth machine-to-machine credentials, so an active
principal with a broad role is a standing credential worth reviewing.

## Query

```sql
SELECT
id,
displayName,
applicationId,
active,
externalId
FROM databricks_account.iam.account_service_principals
WHERE account_id = '{{account_id}}';
```

## Account roles per service principal

```sql
SELECT
id,
displayName,
applicationId,
active,
role
FROM databricks_account.iam.vw_account_service_principal_roles
WHERE account_id = '{{account_id}}';
```

## Notes

The principal carries two ids: id is the numeric account id that workspace
assignments and workspace access details refer to, and applicationId is the
GUID used as the OAuth client id (the value of DATABRICKS_CLIENT_ID when the
principal runs stackql). The role view has one row per role and omits
principals with no account role, so use the base query for the full
inventory. Who may use or manage a given service principal is not on the
principal itself: it is a grant rule in the principal's rule set, read with
databricks/iam/rule-set-grants.
