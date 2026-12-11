---
title: Global SSL policy TLS floor and post-quantum key exchange
description: Returns one global Compute Engine SSL policy by name with its profile, minimum TLS version, enabled features and post-quantum key exchange setting, classified as hybrid or classical public-key.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [google]
services: [compute]
tags: [google, compute, security, cspm, compliance, encryption, network, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, X25519MLKEM768, tls 1.3, ssl policy, minimum tls version, load balancer, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - what does my google ssl policy allow
  - does my google ssl policy enable post-quantum key exchange
  - what is the minimum tls version of a google ssl policy
  - crypto inventory of a google cloud ssl policy
  - is post-quantum key exchange deferred on my ssl policy
auth: [GOOGLE_CREDENTIALS]
permissions: ["compute.sslPolicies.get"]
params:
  - name: project
    type: identifier
    required: true
    description: Project that owns the SSL policy
    example: stackql-demo
  - name: ssl_policy
    type: identifier
    required: true
    description: Name of the global SSL policy, the last segment of a proxy's policy URL
    example: my-ssl-policy
outputs:
  - name: provider
    type: string
    description: Always google; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Self link of the SSL policy
  - name: location
    type: string
    description: Always global; regional SSL policies are a different resource
  - name: protocol_type
    type: string
    description: Always tls
  - name: policy
    type: string
    description: SSL policy name
  - name: profile
    type: string
    description: COMPATIBLE, MODERN, RESTRICTED, FIPS_202205 or CUSTOM
  - name: versions_raw
    type: string
    description: minTlsVersion exactly as reported - TLS_1_0, TLS_1_1, TLS_1_2 or TLS_1_3
  - name: min_version
    type: string
    description: Lowest TLS version the policy allows - 1.0, 1.1, 1.2 or 1.3; null when not recognised
  - name: key_exchange_raw
    type: string
    description: postQuantumKeyExchange exactly as reported - DEFAULT, ENABLED or DEFERRED; null when the API does not return it
  - name: enabled_features
    type: string
    description: Cipher suites and features the policy enables, as returned
  - name: custom_features
    type: string
    description: Features listed on a CUSTOM profile; null otherwise
  - name: crypto_class
    type: string
    description: hybrid when post-quantum key exchange is ENABLED or DEFAULT, classical-public-key when DEFERRED, review when the setting is null or not recognised
cost:
  fan_out: none
  expensive: false
  notes: One get call for the named policy
related:
  - google/compute/https-proxies-crypto-inventory
  - google/cloudkms/crypto-keys-crypto-inventory
  - aws/elbv2/ssl-policies-crypto-inventory
---

Returns a single global SSL policy by name: the profile and minimum TLS
version it enforces on the load balancers it is attached to, and its
post-quantum key exchange setting. It is the lookup behind the HTTPS proxy
inventory, which names a policy but does not say what the policy allows.

## Query

```sql
SELECT
'google' as provider,
'protocol' as asset_type,
selfLink as asset_id,
'global' as location,
'tls' as protocol_type,
name as policy,
profile,
minTlsVersion as versions_raw,
CASE
WHEN minTlsVersion = 'TLS_1_0' THEN '1.0'
WHEN minTlsVersion = 'TLS_1_1' THEN '1.1'
WHEN minTlsVersion = 'TLS_1_2' THEN '1.2'
WHEN minTlsVersion = 'TLS_1_3' THEN '1.3'
ELSE NULL END as min_version,
postQuantumKeyExchange as key_exchange_raw,
enabledFeatures as enabled_features,
customFeatures as custom_features,
CASE
WHEN postQuantumKeyExchange = 'ENABLED' OR postQuantumKeyExchange = 'DEFAULT' THEN 'hybrid'
WHEN postQuantumKeyExchange = 'DEFERRED' THEN 'classical-public-key'
ELSE 'review' END as crypto_class
FROM google.compute.ssl_policies
WHERE project = '{{project}}'
AND sslPolicy = '{{ssl_policy}}';
```

## Notes

This is a detail query by policy name because the provider cannot list SSL
policies: the resource has two list methods that both need only a project, and
the planner reports that several select methods are satisfiable and returns
nothing, so only the get by name works. Take the name from the policy column
of google/compute/https-proxies-crypto-inventory. crypto_class follows the
Google Cloud SSL policies documentation: ENABLED and DEFAULT mean the load
balancer uses X25519MLKEM768, a hybrid of classical and post-quantum
algorithms, with clients that advertise support for it, and DEFERRED disallows
it until October 2027. A null or unrecognised setting is review, never a
passing value. The API omits the field on a policy created without it, so such
a policy shows review even though the documented default is enabled; read
key_exchange_raw before acting on that row. hybrid means the group is offered
on TLS 1.3, not that a given connection negotiates it; a policy with a floor
below 1.3 also accepts connections that use a classical group. No CNSA
classification is given: the NSA Cybersecurity Advisory Immediate Actions to
Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) names TLS
1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not possible, and
points to RFC 10024 for hybrid key exchange without naming a group. Not
visible here: regional SSL policies (the provider has no get by name for
them), which proxies use the policy, the certificates on those proxies, and
the connection from the load balancer to its backends. Live verification
covered two policies on the MODERN profile with a TLS 1.2 floor: one created
without the setting, which returned no value, and one set to DEFERRED. The
ENABLED and DEFAULT branches rest on the provider schema enum and the
documentation. Verified with stackql v1.2.1028 and google provider
v26.08.00446.
