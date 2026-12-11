---
title: Load balancer HTTPS proxies with SSL policy and default TLS floor
description: Inventories target HTTPS proxies in a project across all regions with each proxy's SSL policy, certificates and QUIC setting, and the documented TLS floor that applies when no SSL policy is attached.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [google]
services: [compute]
tags: [google, compute, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, X25519MLKEM768, tls 1.3, ssl policy, application load balancer, target https proxy, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of google cloud load balancers
  - which google load balancers have no ssl policy
  - which https proxies use post-quantum key exchange
  - list target https proxies and their ssl policies
  - which google load balancers still allow tls 1.0
auth: [GOOGLE_CREDENTIALS]
permissions: ["compute.targetHttpsProxies.list"]
params:
  - name: project
    type: identifier
    required: true
    description: Project whose target HTTPS proxies are inventoried
    example: stackql-demo
outputs:
  - name: provider
    type: string
    description: Always google; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Self link of the target HTTPS proxy
  - name: location
    type: string
    description: Region URL of a regional proxy; null for a global proxy
  - name: protocol_type
    type: string
    description: Always tls
  - name: name
    type: string
    description: Target HTTPS proxy name
  - name: policy
    type: string
    description: URL of the attached SSL policy; null when none is attached
  - name: certificates
    type: string
    description: URLs of the attached SSL certificates, as returned
  - name: certificate_map
    type: string
    description: Certificate Manager certificate map URL; null when not used
  - name: quic_override
    type: string
    description: QUIC setting - NONE, ENABLE or DISABLE
  - name: tls_early_data
    type: string
    description: TLS 1.3 early data setting as reported; null when not set
  - name: server_tls_policy
    type: string
    description: Server TLS policy URL used for mutual TLS; null when not set
  - name: min_version
    type: string
    description: 1.0 when no SSL policy is attached - the documented default, not a value the API returns; null when a policy is attached (read it from the policy)
  - name: crypto_class
    type: string
    description: Always review; a proxy names an SSL policy or none and does not itself state the key exchange on offer
cost:
  fan_out: project
  expensive: false
  notes: One aggregated list call for the project, paginated
related:
  - google/compute/ssl-policy-crypto-inventory
  - google/cloudkms/crypto-keys-crypto-inventory
  - aws/elbv2/listeners-crypto-inventory
---

Inventories the target HTTPS proxies behind Application Load Balancers in one
project, across global and regional scopes, and shows which SSL policy governs
each one. A proxy without a policy runs on Google's documented defaults, of
which this entry reports the protocol floor; a proxy with a policy points at
the policy that decides its protocol floor and key exchange.

## Query

```sql
SELECT
'google' as provider,
'protocol' as asset_type,
selfLink as asset_id,
region as location,
'tls' as protocol_type,
name,
sslPolicy as policy,
sslCertificates as certificates,
certificateMap as certificate_map,
quicOverride as quic_override,
tlsEarlyData as tls_early_data,
serverTlsPolicy as server_tls_policy,
CASE
WHEN sslPolicy IS NULL THEN '1.0'
ELSE NULL END as min_version,
'review' as crypto_class
FROM google.compute.target_https_proxies
WHERE project = '{{project}}';
```

## Notes

min_version follows the Google Cloud SSL policies documentation, which states
that a target proxy with no SSL policy behaves as if it had the COMPATIBLE
profile with a minimum TLS version of 1.0. So a proxy without a policy is
reported with a floor of 1.0; that is the documented default and not a value
the API returns. A proxy with a policy has a null min_version because the
policy sets the floor. crypto_class is review on every row, by design. Where a
policy is attached the policy decides and can defer the hybrid key exchange;
look a global policy up by name with
google/compute/ssl-policy-crypto-inventory. Where none is attached, the same
documentation states that post-quantum key exchange with X25519MLKEM768, a
hybrid of classical and post-quantum algorithms, has been enabled by default
since October 2026 on all load balancers that support SSL policies, but the
proxy resource has no field that states it, and this entry does not report
hybrid on the strength of an absent value. A regional proxy names a regional
SSL policy, which that entry cannot look up: it reads global policies only,
because the provider has no get by name for regional ones. No CNSA
classification is given: the NSA Cybersecurity Advisory Immediate Actions to
Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) names TLS
1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not possible, and
points to RFC 10024 for hybrid key exchange without naming a group. Not
visible here: target SSL proxies and their policies (a different resource),
the key algorithm of the attached certificates, the connection from the load
balancer to its backends (the documentation states post-quantum key exchange
applies to the client side only), passthrough load balancers where TLS ends on
the backend, and which group a connection negotiated. Live verification
covered one global proxy with an SSL policy attached, which returned review
and a null min_version; a proxy without a policy was not observed, so the 1.0
floor rests on the documentation. Verified with stackql v1.2.1028 and google
provider v26.08.00446.
