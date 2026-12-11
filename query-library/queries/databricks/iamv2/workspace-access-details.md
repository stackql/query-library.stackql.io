---
title: Databricks workspace access details for a principal
description: Shows whether a user, group or service principal can reach a Databricks workspace, whether that access is direct or inherited through a group, and its status.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [iamv2]
tags: [databricks, iamv2, iam, identity, access]
keywords: [workspace access, direct access, indirect access, inherited access, principal access check]
intent_keywords:
  - does this user have access to my databricks workspace
  - how does a databricks user get workspace access
  - is databricks workspace access direct or through a group
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
  - name: principal_id
    type: string
    required: true
    pattern: "^[0-9]+$"
    description: Numeric id of the user, group or service principal (the id column in the account or workspace identity queries)
    example: "1234567890123456"
outputs:
  - name: principal_id
    type: string
    description: Numeric principal id
  - name: principal_type
    type: string
    description: USER, GROUP or SERVICE_PRINCIPAL
  - name: access_type
    type: string
    description: DIRECT when assigned to the workspace, INDIRECT when access comes through a group
  - name: status
    type: string
    description: ACTIVE for users and service principals; null for groups
  - name: workspace_id
    type: string
    description: Numeric workspace id
  - name: account_id
    type: string
    description: Databricks account id
cost:
  fan_out: account
  expensive: false
  notes: One call per principal and workspace
related:
  - databricks/iam/workspace-assignments
  - databricks/iam/account-users
  - databricks/iam/account-service-principals
---

Shows how one principal reaches one Databricks workspace. access_type
separates a principal assigned to the workspace directly from one that only
gets in through a group, which is what to check before removing a group
assignment or when a user's access is unexplained.

## Query

```sql
SELECT
principal_id,
principal_type,
access_type,
status,
workspace_id,
account_id
FROM databricks_workspace.iamv2.workspace_access_details
WHERE deployment_name = '{{deployment_name}}'
AND principal_id = '{{principal_id}}';
```

## Notes

Verified for a user (INDIRECT, ACTIVE), a group (DIRECT, status null) and a
service principal (DIRECT, ACTIVE). Use the base resource rather than the
provider's databricks_workspace.iamv2.vw_workspace_access_details view for
now: the view expands a permissions array, but the API's default BASIC view
does not return permissions and the FULL view is rejected with HTTP 400 "Full
view is not yet supported for GetWorkspaceAccessDetailRequest", so the view
returns no rows for any principal. The permission level itself (ADMIN or USER)
is on the workspace assignment; read it with
databricks/iam/workspace-assignments. deployment_name is the workspace host
prefix; set DATABRICKS_CLOUD to azure or gcp outside AWS.
