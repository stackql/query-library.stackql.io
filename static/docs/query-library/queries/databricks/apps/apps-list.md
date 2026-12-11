---
title: Databricks Apps in a workspace with status and resources
description: Lists the Databricks Apps in a workspace with app and compute state, service principal, deployment and source, plus the jobs, warehouses, secrets and other resources each app is granted.
verb: select
status: draft
providers: [databricks_workspace]
services: [apps]
tags: [databricks, apps, inventory, security, views]
keywords: [databricks apps, app service principal, app resources, app deployment, app compute]
intent_keywords:
  - list databricks apps
  - which databricks apps are running
  - what resources can my databricks app access
  - which service principal does a databricks app use
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
outputs:
  - name: name
    type: string
    description: App name
  - name: url
    type: string
    description: App URL
  - name: app_state
    type: string
    description: RUNNING, DEPLOYING, CRASHED or UNAVAILABLE
  - name: compute_state
    type: string
    description: ACTIVE, STARTING, STOPPING, STOPPED, UPDATING, DELETING or ERROR
  - name: compute_size
    type: string
    description: Compute size of the app
  - name: service_principal_name
    type: string
    description: Service principal the app runs as
  - name: service_principal_client_id
    type: string
    description: OAuth client id of that service principal
  - name: active_deployment_id
    type: string
    description: Deployment currently serving the app
  - name: active_deployment_source_path
    type: string
    description: Workspace path the active deployment was built from
  - name: git_repo_url
    type: string
    description: Git repository, when the app deploys from Git
  - name: creator
    type: string
    description: Creator
  - name: update_time
    type: string
    description: Last update time
cost:
  fan_out: account
  expensive: false
  notes: One call per workspace; sweep an account by repeating per deployment_name
related:
  - databricks/iam/account-service-principals
  - databricks/iam/object-permissions
---

Lists the Databricks Apps in one workspace with the state of the app and its
compute, the service principal each app runs as, and the active deployment.
Each app carries a service principal of its own, and the resources section
lists what the app is granted, so the pair answers both "what apps exist"
and "what can each app reach".

## Query

```sql
SELECT
name,
url,
app_state,
compute_state,
compute_size,
service_principal_name,
service_principal_client_id,
active_deployment_id,
active_deployment_source_path,
git_repo_url,
creator,
update_time
FROM databricks_workspace.apps.vw_apps
WHERE deployment_name = '{{deployment_name}}';
```

## Resources granted to each app

```sql
SELECT
app_name,
resource_name,
resource_type,
job_id,
job_permission,
sql_warehouse_id,
sql_warehouse_permission,
serving_endpoint_name,
serving_endpoint_permission,
secret_scope,
secret_key,
secret_permission,
database_instance,
database_name,
database_permission,
genie_space_id,
genie_space_permission,
uc_securable_name,
uc_securable_type,
uc_securable_permission
FROM databricks_workspace.apps.vw_app_resources
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

Draft: neither verification workspace has an app, so both views ran without
error and returned no rows, and the column mapping has not been checked
against a live app. A workspace with no apps logs "error processing response:
unknown key apps" with exit status 0, which is the empty-list signal. The
resource view joins each app to its resources array, so an app with no
resources does not appear there, and resource_type is derived from which
resource block is present (JOB, SQL_WAREHOUSE, SERVING_ENDPOINT, SECRET,
EXPERIMENT, DATABASE, GENIE_SPACE, UC_SECURABLE, or UNKNOWN for any other
kind). vw_apps also carries pending_deployment_id and pending_deployment_state
for a deployment in progress, and app and compute status messages.
deployment_name is the workspace host prefix; set DATABRICKS_CLOUD to azure or
gcp outside AWS.
