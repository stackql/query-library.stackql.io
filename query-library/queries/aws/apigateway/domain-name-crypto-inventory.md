---
title: API Gateway custom domain TLS policy and key exchange
description: Returns the TLS configuration of one API Gateway REST API custom domain name - security policy, minimum TLS version, certificate and whether the policy offers hybrid post-quantum key exchange.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [apigateway]
tags: [aws, apigateway, security, cspm, compliance, encryption, network, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, tls 1.3, security policy, custom domain, rest api, api gateway, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - what tls policy is on my api gateway custom domain
  - does my api gateway custom domain use a post-quantum tls policy
  - crypto inventory of api gateway custom domains
  - does my api gateway custom domain still allow tls 1.0
  - which security policy does my api gateway domain name use
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["apigateway:GET"]
params:
  - name: region
    type: identifier
    required: true
    description: Region the custom domain name is defined in
    example: us-east-1
  - name: domain_name
    type: string
    required: true
    pattern: "^[A-Za-z0-9*.-]+$"
    description: Custom domain name to look up, for example from awscc.apigateway.domain_names_list_only
    example: api.example.com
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
  fan_out: none
  expensive: false
  notes: One GetDomainName call
related:
  - aws/elbv2/ssl-policies-crypto-inventory
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Returns the TLS security policy that one API Gateway REST API custom domain
name enforces. The policy name fixes the lowest protocol version clients may
use and, for the policies with PQ in their name, the offer of hybrid
post-quantum key exchange.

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
WHERE region = '{{region}}'
AND domain_name = '{{domain_name}}';
```

## Notes

This is a detail query by domain name because the provider cannot list custom
domain names: with aws provider v26.08.00444 the list call reads the response
under a key the API does not return, so a query without the domain name exits
cleanly with zero rows and the stderr line error processing response: unknown
key items_, whatever the region holds. Do not read that as a region with no
custom domains. Take the names from awscc.apigateway.domain_names_list_only
for the region, which is a Cloud Control list call, and run this entry once
per name; a name that does not exist returns a 404. Both derived columns
branch on the security policy name. The API Gateway documentation lists the
legacy policies TLS_1_0 and TLS_1_2 and the enhanced policies whose names
begin with SecurityPolicy_, and states that policies containing PQ in the
title use post-quantum cryptography to implement hybrid key exchange. So the
four PQ policies are hybrid, the other eight documented policies are
classical-public-key, and a null policy or a name this entry does not list is
review with a null min_version, never a passing value. hybrid means the policy
offers a hybrid group, not that a given client negotiates one. No CNSA
classification is given: the NSA Cybersecurity Advisory Immediate Actions to
Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) names TLS
1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not possible, and
points to RFC 10024 for hybrid key exchange without naming a group. Not
visible here: the default execute-api endpoint of each API, which is not a
custom domain name; HTTP and WebSocket API custom domains (a different
resource, aws.apigatewayv2); the key algorithm of the attached certificate
(see aws/acm/certificates-crypto-inventory); mutual TLS truststores; and the
connection from API Gateway to its integrations. Live verification covered one
regional domain on SecurityPolicy_TLS13_1_2_PQ_2025_09, which returned hybrid
with a floor of 1.2; the other policy names rest on the documented policy
list. Verified with stackql v1.2.1028 and aws provider v26.08.00444.
