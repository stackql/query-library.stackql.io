---
title: Application Gateway TLS policies and protocol floor
description: Inventories the application gateways in a subscription with each gateway's TLS policy type, policy name, minimum protocol version and cipher suites, for a protocol floor and key exchange review.
verb: select
status: draft
providers: [azure]
services: [network]
tags: [azure, network, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ssl policy, tls policy, minimum protocol version, tls 1.3, application gateway, cipher suites, predefined policy, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which application gateways allow tls 1.0
  - crypto inventory of azure application gateways
  - what tls policy do my application gateways use
  - list application gateway ssl policies
  - which application gateways use a custom tls policy
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: ["Microsoft.Network/applicationGateways/read"]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Subscription whose application gateways are inventoried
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
    description: Resource id of the application gateway
  - name: location
    type: string
    description: Azure region of the gateway
  - name: protocol_type
    type: string
    description: Always tls
  - name: name
    type: string
    description: Application gateway name
  - name: policy_type
    type: string
    description: TLS policy type - Predefined, Custom or CustomV2; null when no policy is set on the gateway
  - name: policy
    type: string
    description: Predefined policy name, for example AppGwSslPolicy20220101; null for a custom policy or when none is set
  - name: default_predefined_ssl_policy
    type: string
    description: Default predefined policy Azure applies to the gateway when none is set, as reported
  - name: versions_raw
    type: string
    description: minProtocolVersion of a custom policy exactly as reported - TLSv1_0, TLSv1_1, TLSv1_2 or TLSv1_3; null otherwise
  - name: min_version
    type: string
    description: Lowest TLS version of a custom policy - 1.0, 1.1, 1.2 or 1.3; null for a predefined or default policy (read it from the policy name)
  - name: cipher_suites
    type: string
    description: Cipher suites of a custom policy, as returned; null otherwise
  - name: state
    type: string
    description: Operational state of the gateway
  - name: crypto_class
    type: string
    description: Always review; the control plane states the policy but not the key exchange groups it offers
cost:
  fan_out: subscription
  expensive: false
  notes: One application gateways list call for the subscription, paginated
related:
  - azure/sql/servers-crypto-inventory
  - azure/key_vault/keys-crypto-inventory
  - aws/elbv2/listeners-crypto-inventory
---

Inventories the application gateways in one subscription with the TLS policy
each one applies to client connections. It returns the policy type, the
predefined policy name or the custom minimum protocol version, and the default
policy Azure applies when none is set.

## Query

```sql
SELECT
'azure' as provider,
'protocol' as asset_type,
id as asset_id,
location,
'tls' as protocol_type,
name,
json_extract(ssl_policy, '$.policyType') as policy_type,
json_extract(ssl_policy, '$.policyName') as policy,
default_predefined_ssl_policy,
json_extract(ssl_policy, '$.minProtocolVersion') as versions_raw,
CASE
WHEN json_extract(ssl_policy, '$.minProtocolVersion') = 'TLSv1_0' THEN '1.0'
WHEN json_extract(ssl_policy, '$.minProtocolVersion') = 'TLSv1_1' THEN '1.1'
WHEN json_extract(ssl_policy, '$.minProtocolVersion') = 'TLSv1_2' THEN '1.2'
WHEN json_extract(ssl_policy, '$.minProtocolVersion') = 'TLSv1_3' THEN '1.3'
ELSE NULL END as min_version,
json_extract(ssl_policy, '$.cipherSuites') as cipher_suites,
operational_state as state,
'review' as crypto_class
FROM azure.network.application_gateways
WHERE subscription_id = '{{subscription_id}}';
```

## Notes

A gateway's TLS policy is one of three things: a predefined policy named in
policy, a custom policy with its own minimum protocol version and cipher
suites, or nothing, in which case Azure applies a default that depends on the
API version the gateway was created with (the Application Gateway TLS policy
overview gives a floor of 1.2 for API versions from 2023-02-01 and 1.0 before
that). min_version is derived only for a custom policy, from its
minProtocolVersion; for a predefined or default policy it is null and the
floor has to be read from the policy name in the Azure documentation, because
this entry does not encode that table. crypto_class is review on every row, by
design: the control plane states the policy and cipher suites but not the key
exchange groups, so this entry does not claim a gateway is classical or
hybrid. No CNSA verdict is given: the NSA Cybersecurity Advisory Immediate
Actions to Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026)
names TLS 1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not
possible, and points to RFC 10024 for hybrid key exchange without naming a
group. Not visible here: per-listener SSL profiles that override the gateway
policy (the ssl_profiles column of the same resource), the listener
certificates and their keys, the connection from the gateway to its backends,
Azure Front Door and API Management (different resources), and what a client
actually negotiated. Status is draft: there are no Azure credentials in the
verification environment, so the query was planned by stackql, which resolved
every selected column against the provider schema, but stopped at
authentication and has never been executed; the values the CASE branches on
come from the provider schema. The JSON paths into ssl_policy use the property
names of the Azure REST API and have not been observed through the provider.
Written against stackql v1.2.1028 and azure provider v26.07.00420.
