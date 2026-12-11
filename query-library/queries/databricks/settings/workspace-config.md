---
title: Databricks workspace configuration settings
description: Lists the workspace configuration keys that are set on a Databricks workspace - token policy, downloads, exports, DBFS browser, verbose audit logs and view ACLs - as key and value rows.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [settings, settingsv2]
tags: [databricks, settings, security, cspm, compliance, views]
keywords: [workspace conf, workspace settings, token lifetime, results download, export notebook, verbose audit logs, dbfs browser, admin console settings]
intent_keywords:
  - show databricks workspace settings
  - is verbose audit logging enabled in databricks
  - what is the max token lifetime in my databricks workspace
  - can users download results in databricks
  - databricks workspace security configuration
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
outputs:
  - name: key
    type: string
    description: Workspace configuration key, for example maxTokenLifetimeDays or enableVerboseAuditLogs
  - name: value
    type: string
    description: Value of the key, as a string
cost:
  fan_out: account
  expensive: false
  notes: One call per workspace; sweep an account by repeating per deployment_name
related:
  - databricks/iam/object-permissions
  - databricks/provisioning/workspaces-list
---

Lists the workspace configuration settings that carry a value on one
Databricks workspace, one row per key. These are the admin console switches
that matter in a security review - personal access token policy and maximum
lifetime, results download and notebook export, the DBFS file browser,
verbose audit logs, workspace and cluster view ACLs and the Git folder
allowlist.

## Query

```sql
SELECT
key,
value
FROM databricks_workspace.settings.vw_all_settings
WHERE deployment_name = '{{deployment_name}}';
```

## Specific keys

To read a few keys as columns, name them in keys:

```sql
SELECT
enableTokensConfig,
maxTokenLifetimeDays,
enableResultsDownloading,
enableExportNotebook
FROM databricks_workspace.settings.workspace_config
WHERE keys = 'enableTokensConfig,maxTokenLifetimeDays,enableResultsDownloading,enableExportNotebook'
AND deployment_name = '{{deployment_name}}';
```

## Settings catalogue (settings v2)

The newer settings API lists every setting the workspace exposes, with a
description:

```sql
SELECT
name,
description,
docs_link,
type
FROM databricks_workspace.settingsv2.workspace_settings_v2
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

The view requests a fixed list of workspace configuration keys and returns
only the keys that have a value, so a key missing from the result is unset and
running on its platform default; 13 and 18 keys came back on the two verified
workspaces. Prefer the view to a hand-built key list: the workspace_config
call rejects the whole request with HTTP 400 "Invalid keys" if any requested
key is unknown - heapAnalyticsAdminConsent is rejected today - so a long
handwritten list breaks when Databricks retires a key, while keys that are
valid but unset come back as null. Values are strings, including true, false
and numbers such as maxTokenLifetimeDays. The settings v2 catalogue returned
over 360 settings per workspace, mostly feature and connector toggles; read
the current value of one with
databricks_workspace.settingsv2.workspace_settings_v2 filtered on name, where
the effective_ columns hold the value in force. deployment_name is the
workspace host prefix; set DATABRICKS_CLOUD to azure or gcp outside AWS.
