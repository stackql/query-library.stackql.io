---
title: CloudFront distribution viewer TLS policy and key exchange
description: Returns the viewer TLS configuration of one CloudFront distribution - security policy, minimum TLS version, certificate source and whether hybrid post-quantum key exchange is offered.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [cloudfront]
tags: [aws, cloudfront, security, cspm, compliance, encryption, network, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key exchange, X25519MLKEM768, tls 1.3, security policy, viewer certificate, minimum protocol version, cdn, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - what tls policy does my cloudfront distribution use
  - does my cloudfront distribution support post-quantum key exchange
  - crypto inventory of a cloudfront distribution
  - which minimum tls version does cloudfront allow for my distribution
  - is my cloudfront distribution still allowing tls 1.0
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["cloudfront:GetDistribution"]
params:
  - name: distribution_id
    type: identifier
    required: true
    description: CloudFront distribution id, for example from awscc.cloudfront.distributions_list_only
    example: EDFDVBD6EXAMPLE
outputs:
  - name: provider
    type: string
    description: Always aws; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Distribution ARN
  - name: location
    type: string
    description: Always global; CloudFront is not regional
  - name: protocol_type
    type: string
    description: Always tls
  - name: policy
    type: string
    description: Viewer security policy (MinimumProtocolVersion) exactly as reported, for example TLSv1.2_2021
  - name: domain_name
    type: string
    description: The distribution's cloudfront.net domain name
  - name: state
    type: string
    description: Deployment status of the distribution, as reported
  - name: default_certificate
    type: string
    description: true when the distribution uses the default cloudfront.net certificate
  - name: acm_certificate_arn
    type: string
    description: ACM certificate attached for custom domain names; null when none
  - name: ssl_support_method
    type: string
    description: sni-only, vip or static-ip; null on the default certificate
  - name: min_version
    type: string
    description: Lowest protocol version the policy allows - SSLv3, 1.0, 1.1, 1.2 or 1.3; null when the policy is not recognised
  - name: crypto_class
    type: string
    description: hybrid for every security policy CloudFront documents, review when the policy is null or not recognised
cost:
  fan_out: none
  expensive: false
  notes: One GetDistribution call
related:
  - aws/elbv2/ssl-policies-crypto-inventory
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Returns the viewer-facing TLS configuration of a single CloudFront
distribution: the security policy it enforces, the lowest protocol version
that policy accepts, the certificate it presents and whether hybrid
post-quantum key exchange is on offer. It reports what the distribution
configuration states and does not assess any algorithm.

## Query

```sql
SELECT
'aws' as provider,
'protocol' as asset_type,
arn as asset_id,
'global' as location,
'tls' as protocol_type,
json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') as policy,
domain_name,
status as state,
json_extract(distribution_config, '$.ViewerCertificate.CloudFrontDefaultCertificate') as default_certificate,
json_extract(distribution_config, '$.ViewerCertificate.ACMCertificateArn') as acm_certificate_arn,
json_extract(distribution_config, '$.ViewerCertificate.SSLSupportMethod') as ssl_support_method,
CASE
WHEN json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'SSLv3' THEN 'SSLv3'
WHEN json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1_2016' THEN '1.0'
WHEN json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.1_2016' THEN '1.1'
WHEN json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2018' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2019' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2021' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2025' THEN '1.2'
WHEN json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.3_2025' THEN '1.3'
ELSE NULL END as min_version,
CASE
WHEN json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'SSLv3' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1_2016' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.1_2016' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2018' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2019' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2021' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.2_2025' OR json_extract(distribution_config, '$.ViewerCertificate.MinimumProtocolVersion') = 'TLSv1.3_2025' THEN 'hybrid'
ELSE 'review' END as crypto_class
FROM aws.cloudfront.distributions
WHERE region = 'us-east-1'
AND id = '{{distribution_id}}';
```

## Notes

This is a detail query by distribution id because the provider's native
distribution list does not unwrap the list response; get the ids first with a
standalone select of id from awscc.cloudfront.distributions_list_only where
region is us-east-1 (that resource cannot be joined). The region predicate
stays us-east-1 for every distribution. policy is the MinimumProtocolVersion
field of the viewer certificate, which CloudFront uses as the security policy
name, and min_version maps the nine documented policy names to their protocol
floor. The CloudFront documentation states that it supports hybrid key
exchange with X25519MLKEM768 and SecP256r1MLKEM768 on TLS 1.3 only and that
every security policy supports TLS 1.3, so crypto_class is hybrid for each
known policy and review for a null or unknown one. hybrid means a hybrid group
is offered, not that a given viewer negotiates it - that depends on the
client, and a policy with a floor below 1.3 also accepts connections that use
a classical group. A distribution on the default cloudfront.net certificate
reports TLSv1, which is what the verified distribution returned. No CNSA
classification is given: the NSA Cybersecurity Advisory Immediate Actions to
Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) names TLS
1.3 as the target, with TLS 1.2 under CNSA 1.0 where 1.3 is not possible, and
points to RFC 10024 for hybrid key exchange without naming a group. Not
visible here: the connection from CloudFront to the origin (origin protocol
policy and origin TLS versions sit under Origins in distribution_config), the
key algorithm of the attached certificate (see
aws/acm/certificates-crypto-inventory), key groups used for signed URLs and
cookies, field-level encryption keys, and which group a connection negotiated.
Verified with stackql v1.2.1028 and aws provider v26.08.00444.
