---
title: Azure SQL server minimum TLS versions
description: Inventories the Azure SQL logical servers in a subscription with each server's minimum TLS version setting, for a protocol floor review of database connections.
verb: select
status: draft
providers: [azure]
services: [sql]
tags: [azure, sql, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, minimum tls version, tls 1.2, tls 1.3, azure sql, database tls, sql server, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which azure sql servers allow tls 1.0
  - crypto inventory of azure sql servers
  - what is the minimum tls version on my azure sql servers
  - list azure sql servers without a minimum tls version
  - which azure sql servers enforce tls 1.3
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: ["Microsoft.Sql/servers/read"]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Subscription whose Azure SQL servers are inventoried
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: provider
    type: string
    description: Always azure; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Resource id of the SQL server
  - name: location
    type: string
    description: Azure region of the server
  - name: protocol_type
    type: string
    description: Always tls
  - name: name
    type: string
    description: SQL server name
  - name: fully_qualified_domain_name
    type: string
    description: Host name clients connect to
  - name: versions_raw
    type: string
    description: minimal_tls_version exactly as reported - None, 1.0, 1.1, 1.2 or 1.3
  - name: min_version
    type: string
    description: Lowest TLS version the server accepts - 1.0, 1.1, 1.2 or 1.3; null when the setting is None, null or not recognised
  - name: state
    type: string
    description: State of the server as reported
  - name: crypto_class
    type: string
    description: Always review; the control plane states the TLS floor but not the key exchange the server offers
cost:
  fan_out: subscription
  expensive: false
  notes: One servers list call for the subscription, paginated
related:
  - azure/key_vault/keys-crypto-inventory
  - azure/network/application-gateways-crypto-inventory
  - aws/rds/db-instances-crypto-inventory
---

Inventories the Azure SQL logical servers in one subscription with the minimum
TLS version each one accepts from clients. It is the protocol floor half of a
database TLS inventory and reports the setting as the control plane states it.

## Query

```sql
SELECT
'azure' as provider,
'protocol' as asset_type,
id as asset_id,
location,
'tls' as protocol_type,
name,
fully_qualified_domain_name,
minimal_tls_version as versions_raw,
CASE
WHEN minimal_tls_version = '1.0' THEN '1.0'
WHEN minimal_tls_version = '1.1' THEN '1.1'
WHEN minimal_tls_version = '1.2' THEN '1.2'
WHEN minimal_tls_version = '1.3' THEN '1.3'
ELSE NULL END as min_version,
state,
'review' as crypto_class
FROM azure.sql.servers
WHERE subscription_id = '{{subscription_id}}';
```

## Notes

min_version maps the four version values in the provider schema; the fifth
value, None, means no minimum is enforced and is returned with a null
min_version so it stands out, as does a null or unrecognised setting.
crypto_class is review on every row, by design: the setting fixes the protocol
floor only, and the control plane does not state which key exchange groups the
server offers, so this entry does not claim a server is classical or hybrid.
No CNSA verdict is given: the NSA Cybersecurity Advisory Immediate Actions to
Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) names TLS
1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not possible, and
points to RFC 10024 for hybrid key exchange without naming a group. Not
visible here: Azure SQL Managed Instance and the other Azure database services
(different resources, each with its own TLS setting), the server certificate
and its key, the transparent data encryption protector key (see
azure/key_vault/keys-crypto-inventory when it is customer managed), and what
TLS version clients actually connect with. Status is draft: there are no Azure
credentials in the verification environment, so the query was planned by
stackql, which resolved every selected column against the provider schema, but
stopped at authentication and has never been executed; the values the CASE
branches on come from the provider schema. Written against stackql v1.2.1028
and azure provider v26.07.00420.
