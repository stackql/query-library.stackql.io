---
title: Databricks workspace service principals and entitlements
description: Lists the service principals in a Databricks workspace with application id, active state and each entitlement granted directly, plus their instance profile roles.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [iam]
tags: [databricks, iam, identity, security, views]
keywords: [service principal entitlements, machine identity, cluster create, workspace service principals, automation]
intent_keywords:
  - list service principals in my databricks workspace
  - which databricks service principals can create clusters
  - databricks service principal entitlements
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
outputs:
  - name: id
    type: string
    description: Numeric service principal id
  - name: displayName
    type: string
    description: Service principal name
  - name: applicationId
    type: string
    description: Application id (GUID), the OAuth client id
  - name: active
    type: string
    description: true when the principal can authenticate
  - name: entitlement
    type: string
    description: One entitlement granted directly, for example allow-cluster-create
cost:
  fan_out: account
  expensive: false
  notes: One call per workspace; sweep an account by repeating per deployment_name
related:
  - databricks/iam/account-service-principals
  - databricks/iam/workspace-groups
  - databricks/iamv2/workspace-access-details
---

Lists the service principals in one Databricks workspace with each entitlement
granted to them directly. Service principals run jobs, pipelines and
integrations unattended, so an active principal with cluster creation or
workspace access is a standing automation credential in the workspace.

## Query

```sql
SELECT
id,
displayName,
applicationId,
active,
entitlement
FROM databricks_workspace.iam.vw_service_principal_entitlements
WHERE deployment_name = '{{deployment_name}}';
```

## Instance profile roles per service principal

```sql
SELECT
id,
displayName,
applicationId,
active,
role
FROM databricks_workspace.iam.vw_service_principal_roles
WHERE deployment_name = '{{deployment_name}}';
```

## All service principals, with or without entitlements

```sql
SELECT
id,
displayName,
applicationId,
active
FROM databricks_workspace.iam.service_principals_v2
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

The entitlement view joins each principal to its entitlements array, so a
principal with no direct entitlement is absent - use the last query for the
complete list. Entitlements a principal gets through group membership are on
the group (databricks/iam/workspace-groups). The roles view lists AWS
instance profile ARNs and returned no rows on the verified workspaces.
applicationId matches the same principal in
databricks/iam/account-service-principals. deployment_name is the workspace
host prefix; set DATABRICKS_CLOUD to azure or gcp outside AWS.
