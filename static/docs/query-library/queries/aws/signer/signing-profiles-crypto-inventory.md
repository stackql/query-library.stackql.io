---
title: AWS Signer signing profiles with platform signature algorithms
description: Inventories AWS Signer signing profiles in a region with each profile's platform, status, signing material and the platform's default and allowed signature and hash algorithms.
verb: select
status: draft
providers: [aws]
services: [signer]
tags: [aws, signer, security, compliance, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, code signing, signing profile, signature algorithm, ECDSA, RSA, lambda code signing, container image signing, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of aws signer signing profiles
  - which signature algorithm do my code signing profiles use
  - list aws signer signing profiles and their platforms
  - which signing profiles are not post-quantum
  - what algorithm signs my lambda code
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["signer:ListSigningProfiles", "signer:GetSigningPlatform"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose AWS Signer signing profiles are inventoried
    example: us-east-1
outputs:
  - name: provider
    type: string
    description: Always aws; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Signing profile ARN
  - name: location
    type: string
    description: Region the signing profile lives in
  - name: profile_name
    type: string
    description: Signing profile name
  - name: profile_version
    type: string
    description: Current version of the signing profile
  - name: state
    type: string
    description: Profile status - Active, Canceled or Revoked
  - name: platform_id
    type: string
    description: Signing platform the profile uses
  - name: signing_material
    type: string
    description: ACM certificate used for signing when the platform needs one, as returned; null otherwise
  - name: signature_validity_period
    type: string
    description: Validity period of signatures made with the profile, as returned
  - name: algorithm_raw
    type: string
    description: Default signature algorithm of the profile's platform - ECDSA or RSA
  - name: allowed_algorithms
    type: string
    description: Signature algorithms the platform lets a profile choose, as a JSON list
  - name: hash_algorithm
    type: string
    description: Default hash algorithm of the profile's platform
  - name: algorithm
    type: string
    description: Normalised default signature algorithm - EC or RSA; null when not recognised
  - name: crypto_class
    type: string
    description: classical-public-key when the platform default is ECDSA or RSA; review when it is null or not recognised
  - name: cnsa_suite
    type: string
    description: Always review; Signer does not report the key size or curve
cost:
  fan_out: region
  expensive: false
  notes: One ListSigningProfiles call plus one GetSigningPlatform call per profile
related:
  - aws/signer/signing-platforms-crypto-inventory
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Inventories the AWS Signer signing profiles in one region and attaches the
signature and hash algorithms of the platform each profile signs on. It
answers which code signing configurations exist and what kind of signature
they produce.

## Query

```sql
SELECT
'aws' as provider,
'related-crypto-material' as asset_type,
p.arn as asset_id,
p.region as location,
p.profileName as profile_name,
p.profile_version,
p.status as state,
p.platform_id,
p.signing_material,
p.signature_validity_period,
json_extract(pl.signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') as algorithm_raw,
json_extract(pl.signing_configuration, '$.encryptionAlgorithmOptions.allowedValues') as allowed_algorithms,
json_extract(pl.signing_configuration, '$.hashAlgorithmOptions.defaultValue') as hash_algorithm,
CASE
WHEN json_extract(pl.signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'ECDSA' THEN 'EC'
WHEN json_extract(pl.signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'RSA' THEN 'RSA'
ELSE NULL END as algorithm,
CASE
WHEN json_extract(pl.signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'ECDSA' OR json_extract(pl.signing_configuration, '$.encryptionAlgorithmOptions.defaultValue') = 'RSA' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
'review' as cnsa_suite
FROM aws.signer.signing_profiles p
INNER JOIN aws.signer.signing_platforms pl ON pl.platform_id = p.platform_id AND pl.region = p.region
WHERE p.region = '{{region}}';
```

## Notes

The profile list does not carry an algorithm, so the query joins each profile
to its signing platform: the p side is the profile list and the pl side issues
one platform lookup per profile, keyed on the platform id. algorithm_raw is
therefore the platform default. A profile can override it with another value
from allowed_algorithms, and the list call does not return overrides, so on a
platform that allows both ECDSA and RSA the default may not be what the
profile signs with; both values are classical-public-key either way. A null or
unrecognised default returns review, never a passing value. cnsa_suite is
review on every row because Signer reports neither the key size nor the curve.
Not visible here: per-profile algorithm overrides (GetSigningProfile per
profile), the key behind the signing certificate (see
aws/acm/certificates-crypto-inventory when signing_material names one),
signing jobs and the artifacts they signed, and signatures made outside AWS
Signer. Status is draft: the query executed cleanly with zero rows because the
verification account has no signing profiles, so the join was not exercised
with data; the platform lookup and its algorithm values were observed in the
platform catalogue entry. Run with stackql v1.2.1028 and aws provider
v26.08.00444.
