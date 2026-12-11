---
title: Databricks OAuth app integrations and token lifetimes
description: Lists the published and custom OAuth app integrations enabled in a Databricks account with their access token, refresh token and session lifetimes.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [oauth2]
tags: [databricks, oauth2, security, identity, sso, views]
keywords: [oauth app integration, published app, custom app, refresh token ttl, token lifetime, third party apps]
intent_keywords:
  - which oauth apps are enabled in databricks
  - databricks oauth token lifetime settings
  - list databricks custom app integrations
  - which third party tools can log in to databricks
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: name
    type: string
    description: Application name, for example Tableau or Databricks SQL JDBC
  - name: app_id
    type: string
    description: Id of the published application
  - name: integration_id
    type: string
    description: Id of the integration in this account
  - name: access_token_ttl_minutes
    type: string
    description: Access token lifetime in minutes
  - name: refresh_token_ttl_minutes
    type: string
    description: Refresh token lifetime in minutes
  - name: session_lifetime_minutes
    type: string
    description: Absolute session lifetime in minutes
  - name: single_use_refresh_tokens
    type: string
    description: 1 when refresh tokens are rotated on every use, 0 otherwise
  - name: create_time
    type: string
    description: When the integration was enabled, as an ISO 8601 timestamp
cost:
  fan_out: account
  expensive: false
related:
  - databricks/oauth2/federation-policies
  - databricks/iam/account-service-principals
---

Lists the OAuth app integrations enabled in a Databricks account. Published
integrations are the Databricks-catalogued clients - BI tools, drivers, the
CLI and mobile app - and custom integrations are OAuth clients the account
registered itself. Each carries a token access policy, and the lifetimes it
sets decide how long a login from that application stays valid.

## Query

```sql
SELECT
name,
app_id,
integration_id,
access_token_ttl_minutes,
refresh_token_ttl_minutes,
session_lifetime_minutes,
single_use_refresh_tokens,
create_time
FROM databricks_account.oauth2.vw_published_app_integrations
WHERE account_id = '{{account_id}}';
```

## Custom app integrations

```sql
SELECT
name,
integration_id,
client_id,
confidential,
creator_username,
redirect_urls,
scopes,
user_authorized_scopes,
access_token_ttl_minutes,
refresh_token_ttl_minutes,
session_lifetime_minutes,
single_use_refresh_tokens,
create_time
FROM databricks_account.oauth2.vw_custom_app_integrations
WHERE account_id = '{{account_id}}';
```

## Notes

The lifetimes are the token access policy on each integration; long refresh
token or session lifetimes widen the window a stolen token stays usable, so
compare them against your session policy. single_use_refresh_tokens comes back
as 1 or 0. create_time is an ISO 8601 string here rather than epoch
milliseconds. For custom integrations, redirect_urls and scopes are JSON
arrays and are the fields to review: a confidential client with a broad scope
and an unexpected redirect URL is the risky combination. The custom view ran
without error and returned no rows in the verification account, which has no
custom integrations; an empty list logs "error processing response: unknown
key apps" with exit status 0, which is not a failure.
