---
title: Load balancer TLS listeners with security policy and key exchange
description: Inventories the HTTPS and TLS listeners on Application and Network Load Balancers in a region with each listener's security policy, certificates and whether the policy offers hybrid post-quantum key exchange.
verb: select
status: draft
providers: [aws]
services: [elbv2]
tags: [aws, elbv2, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, tls 1.3, ssl policy, security policy, alb, nlb, https listener, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which load balancer listeners use a post-quantum tls policy
  - crypto inventory of aws load balancer listeners
  - which alb listeners are not on a pq security policy
  - list tls security policies in use on my load balancers
  - which https listeners still use an old ssl policy
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["elasticloadbalancing:DescribeLoadBalancers", "elasticloadbalancing:DescribeListeners"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose load balancer listeners are inventoried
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
    description: Listener ARN
  - name: location
    type: string
    description: Region the load balancer lives in
  - name: protocol_type
    type: string
    description: Always tls
  - name: policy
    type: string
    description: Security policy name on the listener; look it up in aws/elbv2/ssl-policies-crypto-inventory for its protocol versions
  - name: load_balancer_name
    type: string
    description: Name of the load balancer the listener belongs to
  - name: scheme
    type: string
    description: internet-facing or internal
  - name: load_balancer_type
    type: string
    description: application or network
  - name: listener_protocol
    type: string
    description: HTTPS or TLS
  - name: port
    type: integer
    description: Listener port
  - name: certificates
    type: string
    description: Default certificate of the listener, as returned
  - name: crypto_class
    type: string
    description: hybrid when the policy name marks a hybrid post-quantum policy, classical-public-key for any other predefined ELBSecurityPolicy name, review when the policy is null or not a predefined name
cost:
  fan_out: region
  expensive: false
  notes: One DescribeLoadBalancers call plus one DescribeListeners call per load balancer in the region
related:
  - aws/elbv2/ssl-policies-crypto-inventory
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Inventories the TLS-terminating listeners on Application and Network Load
Balancers in one region and names the security policy each one negotiates
with. A listener carries only a policy name, so this result says which
policies are in use and whether each is one of the hybrid post-quantum
policies; the policy catalogue entry says what protocol versions a name
allows.

## Query

```sql
SELECT
'aws' as provider,
'protocol' as asset_type,
l.listener_arn as asset_id,
lb.region as location,
'tls' as protocol_type,
l.ssl_policy as policy,
lb.load_balancer_name,
lb.scheme,
lb.type as load_balancer_type,
l.protocol as listener_protocol,
l.port,
l.certificates,
CASE
WHEN l.ssl_policy IS NULL THEN 'review'
WHEN instr(l.ssl_policy, '-PQ-') > 0 THEN 'hybrid'
WHEN substr(l.ssl_policy, 1, 18) = 'ELBSecurityPolicy-' THEN 'classical-public-key'
ELSE 'review' END as crypto_class
FROM aws.elbv2.load_balancers lb
INNER JOIN aws.elbv2.listeners l ON l.LoadBalancerArn = lb.load_balancer_arn AND l.region = lb.region
WHERE lb.region = '{{region}}'
AND l.protocol IN ('HTTPS', 'TLS');
```

## Notes

DescribeListeners needs a load balancer ARN, so the query joins the load
balancer list to the listener list: the join key is the native request field
LoadBalancerArn and the listener side needs its own region predicate. Only
HTTPS and TLS listeners are returned, because HTTP, TCP and UDP listeners have
no security policy. crypto_class is derived from the policy name. The Elastic
Load Balancing documentation states that security policies with PQ in their
names offer hybrid post-quantum key exchange on TLS 1.3 connections only, so a
PQ-named policy is hybrid, any other name beginning with ELBSecurityPolicy- is
classical-public-key, and a null or unrecognised policy is review. The match
is on the name pattern and not on a list of names, so a predefined policy AWS
adds after this entry was written is classified by the same rule without
having been seen. hybrid means the policy offers a hybrid group, not that a
given connection negotiates one - that depends on the client, and the
negotiated group is recorded in the load balancer's connection logs, not in
the control plane. The lowest protocol version is not derived here; match
policy to asset_id in aws/elbv2/ssl-policies-crypto-inventory for the versions
each policy allows. No CNSA classification is given: the NSA Cybersecurity
Advisory Immediate Actions to Push Toward Post-Quantum (PP-26-4956, version
1.0, December 2026) names TLS 1.3 as the target, with TLS 1.2 under CNSA 1.0
where 1.3 is not possible, and points to RFC 10024 for hybrid key exchange
without naming a group. Not visible here: Classic Load Balancers (a different
resource, aws.elb), additional certificates beyond the default one, the key
algorithm of the certificate (see aws/acm/certificates-crypto-inventory),
mutual TLS trust stores, the connection from the load balancer to its targets,
and TLS terminated on instances or in containers behind a TCP listener. Status
is draft: the query executed cleanly with zero rows because the verification
account has no load balancers, so the listener columns were checked against
the provider schema only and no policy value was observed. Run with stackql
v1.2.1028 and aws provider v26.08.00444.
