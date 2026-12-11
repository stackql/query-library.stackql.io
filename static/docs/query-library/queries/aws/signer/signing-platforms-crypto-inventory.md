---
title: AWS Signer platforms with signing and hash algorithms
description: Lists the AWS Signer signing platforms available in a region with each platform's default and allowed signature algorithms and hash algorithms, classified as classical public-key or review.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [signer]
tags: [aws, signer, security, compliance, reference, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, code signing, signature algorithm, ECDSA, RSA, hash algorithm, lambda code signing, container image signing, notation, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which signing algorithms does aws signer support
  - crypto inventory of aws code signing platforms
  - what algorithm does lambda code signing use
  - does aws signer support post-quantum signatures
  - list aws signer platforms and their hash algorithms
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["signer:ListSigningPlatforms"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose AWS Signer platforms are listed
    example: us-east-1
outputs:
  - name: provider
    type: string
    description: Always aws; lets results stack with other families
  - name: asset_type
    type: string
    description: Always algorithm, the CycloneDX CBOM asset type for algorithm configurations
  - name: asset_id
    type: string
    description: Signing platform id, the value a signing profile's platform_id refers to
  - name: location
    type: string
    description: Region the catalogue was read from
  - name: display_name
    type: string
    description: Platform display name
  - name: category
    type: string
    description: Platform category as reported
  - name: partner
    type: string
    description: Service or partner the platform signs for
  - name: target
    type: string
    description: Signing target of the platform as reported
  - name: algorithm_raw
    type: string
    description: Default signature algorithm of the platform exactly as reported - ECDSA or RSA
  - name: allowed_algorithms
    type: string
    description: Signature algorithms a signing profile on this platform may choose, as a JSON list
  - name: hash_algorithm
    type: string
    description: Default hash algorithm of the platform, for example SHA384
  - name: allowed_hash_algorithms
    type: string
    description: Hash algorithms a signing profile on this platform may choose, as a JSON list
  - name: algorithm
    type: string
    description: Normalised default signature algorithm - EC or RSA; null when not recognised
  - name: crypto_class
    type: string
    description: classical-public-key when the default signature algorithm is ECDSA or RSA; review when it is null or not recognised
  - name: cnsa_suite
    type: string
    description: Always review; Signer does not report the key size or curve
cost:
  fan_out: none
  expensive: false
  notes: One ListSigningPlatforms call; the catalogue is AWS-defined per region
related:
  - aws/signer/signing-profiles-crypto-inventory
  - aws/kms/keys-crypto-inventory
  - aws/acm/certificates-crypto-inventory
---

Lists the signing platforms AWS Signer offers in a region - the fixed
combinations of signature and hash algorithm behind Lambda code signing,
container image signing and IoT firmware signing. This is the lookup behind a
signing inventory: a signing profile names a platform, and this result says
which algorithms that platform signs with.

## Query

```sql
SELECT
'aws' as provider,
'algorithm' as asset_type,
platformId as asset_id,
region as location,
display_name,
category,
partner,
target,
json_extract(signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') as algorithm_raw,
json_extract(signing_configuration, '$.encryptionAlgorithmOptions.allowedValues') as allowed_algorithms,
json_extract(signing_configuration, '$.hashAlgorithmOptions.defaultValue') as hash_algorithm,
json_extract(signing_configuration, '$.hashAlgorithmOptions.allowedValues') as allowed_hash_algorithms,
CASE
WHEN json_extract(signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'ECDSA' THEN 'EC'
WHEN json_extract(signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'RSA' THEN 'RSA'
ELSE NULL END as algorithm,
CASE
WHEN json_extract(signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'ECDSA' OR json_extract(signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'RSA' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
'review' as cnsa_suite
FROM aws.signer.signing_platforms
WHERE region = '{{region}}';
```

## Notes

Signer calls the signature algorithm the encryption algorithm; its two values,
ECDSA and RSA, are both classical public-key signature algorithms, so every
platform observed is classical-public-key and in scope for post-quantum
migration. A platform whose default is null or anything else returns review,
never a passing value. crypto_class follows the platform default;
allowed_algorithms shows what a profile may override it with. cnsa_suite is
review on every row because Signer reports neither the key size nor the curve,
and the appendix tables of the NSA Cybersecurity Advisory Immediate Actions to
Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) list
algorithms by parameter (ECDSA on P-384, RSA of 3072 bits or more, ML-DSA-87),
which cannot be decided from an algorithm name alone. hash_algorithm is
reported as returned and not judged; one platform observed signs with SHA1.
This is the catalogue of platforms on offer, not what your account signs with -
see aws/signer/signing-profiles-crypto-inventory for that. Not visible here:
the signing certificate and key behind a profile (in ACM for some platforms,
held by AWS for others), signatures made outside AWS Signer, and whether
Lambda functions or registries enforce signature checks. Verified with stackql
v1.2.1028 and aws provider v26.08.00444.
