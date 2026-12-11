---
title: KMS key algorithms for cryptographic inventory
description: Inventories every KMS key in a region with its key spec, usage, state and origin, normalised algorithm and parameter set, and a classification as post-quantum, classical public-key or symmetric, plus its CNSA suite listing.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [kms]
tags: [aws, kms, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, ML-DSA, CNSA 2.0, CBOM, cryptographic bill of materials, key spec, asymmetric keys, RSA, elliptic curve]
intent_keywords:
  - crypto inventory of aws kms keys
  - which kms keys are not post-quantum
  - where are we using rsa in kms
  - list kms key algorithms and key specs
  - cnsa 2.0 check for kms keys
  - list aws kms keys for a cbom
  - which kms keys are asymmetric
  - post-quantum readiness inventory of aws kms keys
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["kms:ListKeys", "kms:DescribeKey"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose KMS keys are inventoried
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
    description: Key ARN
  - name: location
    type: string
    description: Region the key lives in
  - name: algorithm_raw
    type: string
    description: KeySpec exactly as KMS reports it, for example RSA_2048 or SYMMETRIC_DEFAULT
  - name: algorithm
    type: string
    description: Normalised algorithm - AES, RSA, EC, EdDSA, SM2, HMAC, ML-DSA or ML-KEM; null when the key spec is not recognised, and for SYMMETRIC_DEFAULT in a China Region
  - name: parameter_set_identifier
    type: string
    description: Key size in bits or the ML-DSA or ML-KEM parameter set; null for elliptic curve, Edwards curve and SM2 keys
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve and Edwards keys (P-256, P-384, P-521, secp256k1, Ed25519); null otherwise
  - name: key_usage
    type: string
    description: KeyUsage as reported, for example ENCRYPT_DECRYPT, SIGN_VERIFY, KEY_AGREEMENT or GENERATE_VERIFY_MAC
  - name: state
    type: string
    description: KeyState as reported, for example Enabled, Disabled or PendingDeletion
  - name: origin
    type: string
    description: Source of the key material - AWS_KMS, EXTERNAL, AWS_CLOUDHSM or EXTERNAL_KEY_STORE
  - name: key_manager
    type: string
    description: CUSTOMER for customer managed keys, AWS for AWS managed keys
  - name: creation_date
    type: string
    description: Key creation time in UTC
  - name: expiration_date
    type: string
    description: Expiry of imported key material as epoch seconds; null when the material does not expire
  - name: crypto_class
    type: string
    description: pqc, classical-public-key, symmetric, or review when the key spec is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-2.0, cnsa-1.0 or not-listed against the NSA advisory appendix tables; review when the key spec is null or not recognised, and for SYMMETRIC_DEFAULT in a China Region
cost:
  fan_out: region
  expensive: false
  notes: One ListKeys call plus one DescribeKey call per key in the region, AWS managed keys included
related:
  - aws/elbv2/ssl-policies-crypto-inventory
  - aws/ec2/regions-enabled
  - aws/ec2/ebs-default-encryption-cis
  - aws/acm/certificates-crypto-inventory
  - aws/ec2/key-pairs-crypto-inventory
  - google/cloudkms/crypto-keys-crypto-inventory
---

Inventories the KMS keys in one region as the starting point of a
control-plane cryptographic inventory for AWS. Each key returns the key spec
KMS reports next to a normalised algorithm, parameter set and curve, then two
separate classifications: whether the key is post-quantum, classical
public-key or symmetric, and whether its algorithm and parameter appear in
the CNSA 2.0 or CNSA 1.0 tables published with the NSA advisory of December 2026. It reports what the control plane states and does not assess
the strength of any algorithm.

## Query

```sql
SELECT
'aws' as provider,
'related-crypto-material' as asset_type,
d.arn as asset_id,
l.region as location,
d.key_spec as algorithm_raw,
CASE
WHEN d.key_spec = 'SYMMETRIC_DEFAULT' AND substr(l.region, 1, 3) <> 'cn-' THEN 'AES'
WHEN d.key_spec = 'RSA_2048' OR d.key_spec = 'RSA_3072' OR d.key_spec = 'RSA_4096' THEN 'RSA'
WHEN d.key_spec = 'ECC_NIST_P256' OR d.key_spec = 'ECC_NIST_P384' OR d.key_spec = 'ECC_NIST_P521' OR d.key_spec = 'ECC_SECG_P256K1' THEN 'EC'
WHEN d.key_spec = 'ECC_NIST_EDWARDS25519' THEN 'EdDSA'
WHEN d.key_spec = 'SM2' THEN 'SM2'
WHEN d.key_spec = 'HMAC_224' OR d.key_spec = 'HMAC_256' OR d.key_spec = 'HMAC_384' OR d.key_spec = 'HMAC_512' THEN 'HMAC'
WHEN d.key_spec = 'ML_DSA_44' OR d.key_spec = 'ML_DSA_65' OR d.key_spec = 'ML_DSA_87' THEN 'ML-DSA'
WHEN d.key_spec = 'ML_KEM_512' OR d.key_spec = 'ML_KEM_768' OR d.key_spec = 'ML_KEM_1024' THEN 'ML-KEM'
ELSE NULL END as algorithm,
CASE
WHEN d.key_spec = 'SYMMETRIC_DEFAULT' AND substr(l.region, 1, 3) <> 'cn-' THEN '256'
WHEN d.key_spec = 'RSA_2048' THEN '2048'
WHEN d.key_spec = 'RSA_3072' THEN '3072'
WHEN d.key_spec = 'RSA_4096' THEN '4096'
WHEN d.key_spec = 'HMAC_224' THEN '224'
WHEN d.key_spec = 'HMAC_256' THEN '256'
WHEN d.key_spec = 'HMAC_384' THEN '384'
WHEN d.key_spec = 'HMAC_512' THEN '512'
WHEN d.key_spec = 'ML_DSA_44' THEN '44'
WHEN d.key_spec = 'ML_DSA_65' THEN '65'
WHEN d.key_spec = 'ML_DSA_87' THEN '87'
WHEN d.key_spec = 'ML_KEM_512' THEN '512'
WHEN d.key_spec = 'ML_KEM_768' THEN '768'
WHEN d.key_spec = 'ML_KEM_1024' THEN '1024'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN d.key_spec = 'ECC_NIST_P256' THEN 'P-256'
WHEN d.key_spec = 'ECC_NIST_P384' THEN 'P-384'
WHEN d.key_spec = 'ECC_NIST_P521' THEN 'P-521'
WHEN d.key_spec = 'ECC_SECG_P256K1' THEN 'secp256k1'
WHEN d.key_spec = 'ECC_NIST_EDWARDS25519' THEN 'Ed25519'
ELSE NULL END as elliptic_curve,
d.key_usage,
d.key_state as state,
d.origin,
d.key_manager,
strftime('%Y-%m-%dT%H:%M:%SZ', d.creation_date, 'unixepoch') as creation_date,
d.valid_to as expiration_date,
CASE
WHEN d.key_spec = 'ML_DSA_44' OR d.key_spec = 'ML_DSA_65' OR d.key_spec = 'ML_DSA_87' OR d.key_spec = 'ML_KEM_512' OR d.key_spec = 'ML_KEM_768' OR d.key_spec = 'ML_KEM_1024' THEN 'pqc'
WHEN d.key_spec = 'RSA_2048' OR d.key_spec = 'RSA_3072' OR d.key_spec = 'RSA_4096' OR d.key_spec = 'ECC_NIST_P256' OR d.key_spec = 'ECC_NIST_P384' OR d.key_spec = 'ECC_NIST_P521' OR d.key_spec = 'ECC_SECG_P256K1' OR d.key_spec = 'ECC_NIST_EDWARDS25519' OR d.key_spec = 'SM2' THEN 'classical-public-key'
WHEN d.key_spec = 'SYMMETRIC_DEFAULT' OR d.key_spec = 'HMAC_224' OR d.key_spec = 'HMAC_256' OR d.key_spec = 'HMAC_384' OR d.key_spec = 'HMAC_512' THEN 'symmetric'
ELSE 'review' END as crypto_class,
CASE
WHEN d.key_spec = 'ML_DSA_87' OR d.key_spec = 'ML_KEM_1024' OR (d.key_spec = 'SYMMETRIC_DEFAULT' AND substr(l.region, 1, 3) <> 'cn-') THEN 'cnsa-2.0'
WHEN d.key_spec = 'RSA_3072' OR d.key_spec = 'RSA_4096' OR d.key_spec = 'ECC_NIST_P384' THEN 'cnsa-1.0'
WHEN d.key_spec = 'RSA_2048' OR d.key_spec = 'ECC_NIST_P256' OR d.key_spec = 'ECC_NIST_P521' OR d.key_spec = 'ECC_SECG_P256K1' OR d.key_spec = 'ECC_NIST_EDWARDS25519' OR d.key_spec = 'SM2' OR d.key_spec = 'HMAC_224' OR d.key_spec = 'HMAC_256' OR d.key_spec = 'HMAC_384' OR d.key_spec = 'HMAC_512' OR d.key_spec = 'ML_DSA_44' OR d.key_spec = 'ML_DSA_65' OR d.key_spec = 'ML_KEM_512' OR d.key_spec = 'ML_KEM_768' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM aws.kms.keys l
INNER JOIN aws.kms.keys d ON d.KeyId = l.key_id AND d.region = l.region
WHERE l.region = '{{region}}';
```

## Notes

ListKeys returns only key ids, so the query joins the key list to itself:
the l side is the list call and the d side issues one DescribeKey per key,
which is where the key spec, usage, state and origin come from. The join key
is the native request field name KeyId, and the d side needs its own region
predicate. AWS managed keys are included and marked key_manager = AWS; add
d.key_manager = 'CUSTOMER' to the WHERE clause to leave them out. To sweep
several regions replace the region predicate with l.region IN (...).
The two classification columns answer different questions and should not be
merged.
crypto_class says what kind of cryptography the key is: pqc for the ML-DSA
and ML-KEM key specs, classical-public-key for RSA, elliptic curve, Edwards
curve and SM2 key specs (in scope for post-quantum migration whatever their
size), and symmetric for AES and HMAC keys. cnsa_suite says only whether the
algorithm and parameter are listed in the appendix of the NSA Cybersecurity
Advisory Immediate Actions to Push Toward Post-Quantum (PP-26-4956, version
1.0, December 2026): Table I, CNSA 2.0, lists ML-KEM-1024, ML-DSA-87 and
AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA on P-384 and RSA with a
3072-bit minimum modulus; everything else KMS offers is not-listed. So
RSA_3072 is classical-public-key and cnsa-1.0, RSA_2048 is
classical-public-key and not-listed, and ML_DSA_65 is pqc and not-listed.
P-521 is not-listed because neither table names it; the advisory's examples
of what an inventory should look for name elliptic curves other than P-384 or
P-521. HMAC key specs
are not-listed because the tables list hash functions but no MAC
construction. Both classifications fail closed: a null key spec or one this
entry
does not recognise returns review and a null algorithm, never a passing
value. SYMMETRIC_DEFAULT is mapped to AES-256 per the KMS key spec
reference, which also states that in the China Regions it is a 128-bit SM4
key. The tables do not list SM4, so for a region name beginning with cn- the
algorithm and parameter_set_identifier are null and cnsa_suite is review,
while crypto_class stays symmetric; that branch was not run against a China
Region. The ML_KEM key specs are taken from
the current KMS key spec reference and were not yet in the aws provider's
schema enum at the time of writing; the column passes any value through as a
string. The key spec says what the key is, not how it is used: signing,
encryption and key agreement algorithms per key are in the
signing_algorithms, encryption_algorithms and key_agreement_algorithms
columns of the same resource. Not visible here: key rotation status, aliases
and key policies (separate calls per key), how imported or externally held
key material was generated (origin EXTERNAL or EXTERNAL_KEY_STORE), data
keys and key pairs handed out by GenerateDataKey and GenerateDataKeyPair,
keys held directly in CloudHSM, and any key on a host or inside an
application. creation_date uses the embedded SQLite backend's strftime; on a
PostgreSQL backend use to_timestamp(d.creation_date). Verified with stackql
v1.2.1028 and aws provider v26.08.00444. Live verification covered the
SYMMETRIC_DEFAULT, RSA_3072, ECC_NIST_P384, ML_DSA_65 and HMAC_256 key specs;
the other key specs rest on the KMS key spec reference. An empty result means
the region has no KMS keys.
