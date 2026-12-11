---
title: ELB TLS security policies with protocol floor and hybrid key exchange
description: Lists the predefined Elastic Load Balancing TLS security policies available in a region with each policy's protocol versions, minimum TLS version, TLS 1.3 support and whether it offers hybrid post-quantum key exchange.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [elbv2]
tags: [aws, elbv2, security, cspm, compliance, encryption, network, reference, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, X25519MLKEM768, tls 1.3, ssl policy, security policy, load balancer, CNSA 2.0, CBOM]
intent_keywords:
  - which elb security policies support post-quantum key exchange
  - do we support hybrid key exchange on aws load balancers
  - which load balancer policies still allow tls 1.0
  - list elb tls security policies
  - which elb ssl policies are tls 1.3 only
  - what tls versions does an elb security policy allow
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["elasticloadbalancing:DescribeSSLPolicies"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose policy catalogue is listed
    example: us-east-1
outputs:
  - name: provider
    type: string
    description: Always aws; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Security policy name
  - name: location
    type: string
    description: Region the catalogue was read from
  - name: protocol_type
    type: string
    description: Always tls
  - name: policy
    type: string
    description: Security policy name, the value a listener's ssl_policy refers to
  - name: versions_raw
    type: string
    description: Protocol versions the policy allows, as returned - a JSON object whose member key holds a list of versions, or one quoted version when there is only one
  - name: min_version
    type: string
    description: Lowest TLS version the policy allows - 1.0, 1.1, 1.2 or 1.3; null when no known version is present
  - name: tls_1_3_offered
    type: string
    description: true when the policy allows TLS 1.3, false when it does not; null when the version list is null
  - name: supported_load_balancer_types
    type: string
    description: Load balancer types the policy can be attached to (application, network)
  - name: crypto_class
    type: string
    description: Key establishment the policy offers - hybrid when it offers hybrid post-quantum key exchange, classical-public-key otherwise, review when that cannot be determined
cost:
  fan_out: none
  expensive: false
  notes: One DescribeSSLPolicies call; the catalogue is AWS-defined and the same for every account in the region
related:
  - aws/kms/keys-crypto-inventory
  - aws/ec2/regions-enabled
  - aws/elbv2/listeners-crypto-inventory
---

Lists the predefined TLS security policies Elastic Load Balancing offers in a
region, with the lowest protocol version each one accepts and whether it
offers hybrid post-quantum key exchange. This is the lookup behind any
listener inventory: a listener carries only a policy name, and this result
says what that name allows. It describes the catalogue of policies available,
not which policies your listeners use.

## Query

```sql
SELECT
'aws' as provider,
'protocol' as asset_type,
name as asset_id,
region as location,
'tls' as protocol_type,
name as policy,
ssl_protocols as versions_raw,
CASE
WHEN instr(ssl_protocols, '"TLSv1"') > 0 THEN '1.0'
WHEN instr(ssl_protocols, '"TLSv1.1"') > 0 THEN '1.1'
WHEN instr(ssl_protocols, '"TLSv1.2"') > 0 THEN '1.2'
WHEN instr(ssl_protocols, '"TLSv1.3"') > 0 THEN '1.3'
ELSE NULL END as min_version,
CASE
WHEN ssl_protocols IS NULL THEN NULL
WHEN instr(ssl_protocols, '"TLSv1.3"') > 0 THEN 'true'
ELSE 'false' END as tls_1_3_offered,
supported_load_balancer_types,
CASE
WHEN name IS NULL OR ssl_protocols IS NULL THEN 'review'
WHEN instr(name, '-PQ-') > 0 AND instr(ssl_protocols, '"TLSv1.3"') > 0 THEN 'hybrid'
WHEN instr(name, '-PQ-') > 0 THEN 'review'
ELSE 'classical-public-key' END as crypto_class
FROM aws.elbv2.ssl_policies
WHERE region = '{{region}}';
```

## Notes

DescribeSSLPolicies returns the policy name, its cipher list and its protocol
versions, but not the TLS 1.3 key exchange groups, so crypto_class is derived
from the policy name. The Elastic Load Balancing documentation states that
security policies with PQ in their names offer hybrid post-quantum key
exchange with the X25519MLKEM768, SecP256r1MLKEM768 and SecP384r1MLKEM1024
groups, on TLS 1.3 connections only, and that a client connecting to such a
policy with TLS 1.2 uses a classical group. The classification follows that
statement: a PQ-named policy that allows TLS 1.3 is hybrid, any other policy
is classical-public-key, and a PQ-named policy without TLS 1.3 or a row with
a null name or version list is review. The rule is on the name pattern and
not on a list of names, so a policy AWS adds after this entry was written is
classified by the same rule without having been seen. hybrid means the policy offers a
hybrid group, not that a given connection negotiates one - that depends on
the client, and many PQ policies also accept TLS 1.2. Which group was
negotiated is recorded per connection in the load balancer's connection
logs, not in the control plane. No CNSA classification is given: the NSA
advisory of
December 2026 (PP-26-4956, version 1.0) points to RFC 10024 for hybrid key
exchange without naming a group, and a policy name containing CNSA2 or
RFC9151 is AWS's label, reported here as part of the name only. min_version
reads the version list as text because the provider returns a JSON object
whose member key holds a list for several versions and a single quoted string
for one, for example {"member":"TLSv1.3"}; the versions are quoted in both
shapes, and the quoted match on TLSv1 does not match TLSv1.1. The comparisons use instr because LIKE is not
supported in the select list of a provider query. The ciphers column of the
same resource carries the cipher suites per policy when they are needed.
Not visible here: which listeners use each policy (see
aws/elbv2/listeners-crypto-inventory), Classic Load Balancer policies (a
different resource, aws.elb.load_balancer_policies), the TLS policies of
CloudFront and API Gateway (separate entries), and TLS terminated on
instances or in containers. Live verification covered the 48 policies of one
region: 15 PQ-named policies, all of which allow TLS 1.3 and returned hybrid,
and 33 others, with floors from 1.0 to 1.3 and both version list shapes; no
row had a null name or version list. Verified with stackql v1.2.1028 and aws
provider v26.08.00444.
