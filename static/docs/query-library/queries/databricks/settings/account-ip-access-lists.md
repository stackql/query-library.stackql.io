---
title: Databricks account console IP access lists
description: Lists the IP allow and block lists on the Databricks account console with one row per address or CIDR range; requires the Enterprise pricing tier.
verb: select
status: draft
providers: [databricks_account]
services: [settings]
tags: [databricks, settings, security, network, views]
keywords: [ip access list, ip allowlist, ip blocklist, account console access, cidr]
intent_keywords:
  - list databricks account ip access lists
  - which ip addresses can reach the databricks account console
  - databricks account ip allowlist
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: list_id
    type: string
    description: IP access list id
  - name: label
    type: string
    description: List label
  - name: list_type
    type: string
    description: ALLOW or BLOCK
  - name: enabled
    type: string
    description: Whether the list is enforced
  - name: ip_address
    type: string
    description: One IP address or CIDR range from the list
  - name: updated_by
    type: string
    description: Last editor
  - name: updated_at
    type: string
    description: Last update time
cost:
  fan_out: account
  expensive: false
related:
  - databricks/settings/network-policies
  - databricks/settings/network-connectivity-configs
---

Lists the IP access lists that guard the Databricks account console, one row
per address or CIDR range, with whether each list allows or blocks and
whether it is enforced. Workspace IP access lists are a separate,
per-workspace setting.

## Query

```sql
SELECT
list_id,
label,
list_type,
enabled,
ip_address,
updated_by,
updated_at
FROM databricks_account.settings.vw_ip_access_list_addresses
WHERE account_id = '{{account_id}}';
```

## Notes

Draft: the verification account is on the Premium tier and the call returns
HTTP 403 PERMISSION_DENIED with the message that the account does not have
one of the required pricing tiers ENTERPRISE or DEDICATED, so no rows have
been checked. Treat that 403 as a plan limitation, not a credential problem.
The view joins each list to its ip_addresses array, so a list with no
addresses does not appear. A disabled list is stored but not enforced, so
filter on enabled when answering which addresses can actually reach the
console, and remember that an address in a BLOCK list is excluded even when an
ALLOW list includes it.
