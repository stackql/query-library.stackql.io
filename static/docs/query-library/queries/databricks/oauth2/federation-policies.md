---
title: Databricks OAuth token federation policies
description: Lists the account-wide OAuth token federation policies in a Databricks account with the issuer, subject, audiences and key source each one trusts.
verb: select
status: draft
providers: [databricks_account]
services: [oauth2]
tags: [databricks, oauth2, security, identity, federation, views]
keywords: [token federation, workload identity federation, oidc issuer, federation policy, github actions oidc]
intent_keywords:
  - list databricks federation policies
  - which identity providers can issue tokens for databricks
  - databricks workload identity federation configuration
  - what oidc issuers does databricks trust
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: policy_id
    type: string
    description: Federation policy id
  - name: name
    type: string
    description: Full resource name of the policy
  - name: description
    type: string
    description: Policy description
  - name: oidc_issuer
    type: string
    description: Token issuer the policy trusts
  - name: oidc_subject_claim
    type: string
    description: Token claim the subject is read from; sub when unset
  - name: oidc_audiences
    type: string
    description: JSON array of accepted audiences; the account id when unset
  - name: oidc_jwks_uri
    type: string
    description: URI the signing keys are fetched from; null when keys come from the issuer's well-known endpoint
  - name: create_time
    type: string
    description: Creation time
  - name: update_time
    type: string
    description: Last update time
cost:
  fan_out: account
  expensive: false
related:
  - databricks/oauth2/app-integrations
  - databricks/iam/account-service-principals
---

Lists the account-wide OAuth token federation policies in a Databricks
account. A federation policy lets tokens from an external identity provider -
an IdP, or a CI system that issues OIDC tokens - be exchanged for Databricks
tokens, so each policy is a trust relationship worth reviewing: a token from
that issuer that matches the policy is accepted in place of a Databricks
login.

## Query

```sql
SELECT
policy_id,
name,
description,
oidc_issuer,
oidc_subject_claim,
oidc_audiences,
oidc_jwks_uri,
create_time,
update_time
FROM databricks_account.oauth2.vw_federation_policies
WHERE account_id = '{{account_id}}';
```

## Notes

Draft: the verification account has no account federation policy, so the view
ran without error but returned no rows, and the column mapping has not been
checked against a live policy. An empty list logs "error processing response:
unknown key policies" with exit status 0, which is the empty-list signal.
Account federation policies never carry a fixed subject - the API accepts a
subject only on service principal policies - so the view's oidc_subject column
is null here and the subject is taken from the token claim named in
oidc_subject_claim, sub when unset. When audiences is unset the accepted
audience defaults to the Databricks account id. jwks_uri and the view's
oidc_jwks_json are normally null, meaning keys are fetched from the issuer's
well-known endpoint; a value in either pins the signing keys and is worth
confirming. Policies scoped to one service principal are a separate resource,
databricks_account.oauth2.service_principal_federation_policy, which requires
service_principal_id.
