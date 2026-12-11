---
title: API Gateway custom domain TLS policies and key exchange
description: Inventories API Gateway REST API custom domain names in a region with each domain's TLS security policy, minimum TLS version, certificate and whether the policy offers hybrid post-quantum key exchange.
verb: select
status: draft
providers: [aws]
services: [apigateway]
tags: [aws, apigateway, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, tls 1.3, security policy, custom domain, rest api, api gateway, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which api gateway domains use a post-quantum tls policy
  - crypto inventory of api gateway custom domains
  - which api gateway custom domains still allow tls 1.0
  - list api gateway domain name security policies
  - what tls policy is on my api gateway custom domain
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["apigateway:GET"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose API Gateway custom domain names are inventoried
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
    description: Custom domain name ARN
  - name: location
    type: string
    description: Region the custom domain name is defined in
  - name: protocol_type
    type: string
    description: Always tls
  - name: policy
    type: string
    description: Security policy exactly as reported, for example TLS_1_2 or SecurityPolicy_TLS13_1_2_PQ_2025_09
  - name: domain_name
    type: string
    description: The custom domain name
  - name: domain_name_status
    type: string
    description: Status of the custom domain name, as reported
  - name: endpoint_configuration
    type: string
    description: Endpoint types of the domain (EDGE, REGIONAL or PRIVATE), as returned
  - name: endpoint_access_mode
    type: string
    description: Endpoint access mode as reported; null when not set
  - name: certificate_arn
    type: string
    description: ACM certificate of an edge-optimized domain; null otherwise
  - name: regional_certificate_arn
    type: string
    description: ACM certificate of a regional domain; null otherwise
  - name: min_version
    type: string
    description: Lowest TLS version the policy allows - 1.0, 1.2 or 1.3; null when the policy is not recognised
  - name: crypto_class
    type: string
    description: hybrid for the policies with PQ in their name, classical-public-key for the other documented policies, review when the policy is null or not recognised
cost:
  fan_out: region
  expensive: false
  notes: One GetDomainNames call for the region
related:
  - aws/elbv2/ssl-policies-crypto-inventory
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Inventories the custom domain names of API Gateway REST APIs in one region
with the TLS security policy each one enforces. The policy name fixes the
lowest protocol version clients may use and, for the policies with PQ in their
name, the offer of hybrid post-quantum key exchange.

## Query

```sql
SELECT
'aws' as provider,
'protocol' as asset_type,
domain_name_arn as asset_id,
region as location,
'tls' as protocol_type,
security_policy as policy,
domainName as domain_name,
domain_name_status,
endpoint_configuration,
endpoint_access_mode,
certificate_arn,
regional_certificate_arn,
CASE
WHEN security_policy = 'TLS_1_0' THEN '1.0'
WHEN security_policy = 'TLS_1_2' OR security_policy = 'SecurityPolicy_TLS13_1_2_2021_06' OR security_policy = 'SecurityPolicy_TLS13_1_2_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_2_PFS_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_2_FIPS_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_2_FIPS_PFS_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS12_PFS_2025_EDGE' OR security_policy = 'SecurityPolicy_TLS12_2018_EDGE' THEN '1.2'
WHEN security_policy = 'SecurityPolicy_TLS13_1_3_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_3_FIPS_2025_09' OR security_policy = 'SecurityPolicy_TLS13_2025_EDGE' THEN '1.3'
ELSE NULL END as min_version,
CASE
WHEN security_policy = 'SecurityPolicy_TLS13_1_2_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_2_PFS_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_2_FIPS_PQ_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_2_FIPS_PFS_PQ_2025_09' THEN 'hybrid'
WHEN security_policy = 'TLS_1_0' OR security_policy = 'TLS_1_2' OR security_policy = 'SecurityPolicy_TLS13_1_2_2021_06' OR security_policy = 'SecurityPolicy_TLS13_1_3_2025_09' OR security_policy = 'SecurityPolicy_TLS13_1_3_FIPS_2025_09' OR security_policy = 'SecurityPolicy_TLS13_2025_EDGE' OR security_policy = 'SecurityPolicy_TLS12_PFS_2025_EDGE' OR security_policy = 'SecurityPolicy_TLS12_2018_EDGE' THEN 'classical-public-key'
ELSE 'review' END as crypto_class
FROM aws.apigateway.domain_names
WHERE region = '{{region}}';
```

## Notes

Both verdict columns branch on the security policy name. The API Gateway
documentation lists the legacy policies TLS_1_0 and TLS_1_2 and the enhanced
policies whose names begin with SecurityPolicy_, and states that policies
containing PQ in the title use post-quantum cryptography to implement hybrid
key exchange. So the four PQ policies are hybrid, the other eight documented
policies are classical-public-key, and a null policy or a name this entry does
not list is review with a null min_version, never a passing value. hybrid
means the policy offers a hybrid group, not that a given client negotiates
one. No CNSA verdict is given: the NSA Cybersecurity Advisory Immediate
Actions to Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026)
names TLS 1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not
possible, and points to RFC 10024 for hybrid key exchange without naming a
group. Not visible here: the default execute-api endpoint of each API, which
is not a custom domain name; HTTP and WebSocket API custom domains (a
different resource, aws.apigatewayv2); the key algorithm of the attached
certificate (see aws/acm/certificates-crypto-inventory); mutual TLS
truststores; and the connection from API Gateway to its integrations. A region
with no custom domain names can log "error processing response: unknown key"
to stderr with a clean exit; that line is benign. Status is draft: the query
executed cleanly with zero rows because the verification account has no custom
domain names, so no policy value was observed and the CASE branches rest on
the documented policy list. Run with stackql v1.2.1028 and aws provider
v26.08.00444.
