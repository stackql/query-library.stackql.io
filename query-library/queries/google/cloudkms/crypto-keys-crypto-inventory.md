---
title: Cloud KMS key algorithms for cryptographic inventory
description: Inventories every Cloud KMS key in a project across all locations and key rings with its algorithm, purpose and protection level, classified as post-quantum, hybrid, classical public-key or symmetric with a CNSA suite listing.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [google]
services: [cloudkms]
tags: [google, cloudkms, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, ML-DSA, SLH-DSA, X-Wing, cloud kms, key algorithm, asymmetric keys, RSA, elliptic curve, protection level, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of google cloud kms keys
  - which cloud kms keys are not post-quantum
  - where are we using rsa in google cloud kms
  - list cloud kms key algorithms
  - cnsa 2.0 check for google kms keys
  - list google cloud kms keys for a cbom
  - which google kms keys are asymmetric
  - post-quantum readiness inventory of google cloud kms keys
auth: [GOOGLE_CREDENTIALS]
permissions: ["cloudkms.locations.list", "cloudkms.keyRings.list", "cloudkms.cryptoKeys.list"]
params:
  - name: project
    type: identifier
    required: true
    description: Project whose Cloud KMS keys are inventoried
    example: stackql-demo
outputs:
  - name: provider
    type: string
    description: Always google; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Full resource name of the key (projects/.../locations/.../keyRings/.../cryptoKeys/...)
  - name: location
    type: string
    description: Cloud KMS location of the key, for example global or us-east1
  - name: algorithm_raw
    type: string
    description: Algorithm of the key's version template exactly as reported, for example GOOGLE_SYMMETRIC_ENCRYPTION or RSA_SIGN_PSS_3072_SHA256
  - name: algorithm
    type: string
    description: Normalised algorithm - AES, HMAC, RSA, EC, EdDSA, ML-KEM, ML-DSA, SLH-DSA or X-Wing; null when the reported algorithm is not recognised
  - name: parameter_set_identifier
    type: string
    description: Key size in bits or the post-quantum parameter set; null for elliptic curve and X-Wing keys
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve and Edwards keys (P-256, P-384, secp256k1, Ed25519); null otherwise
  - name: key_usage
    type: string
    description: Key purpose as reported, for example ENCRYPT_DECRYPT, ASYMMETRIC_SIGN, ASYMMETRIC_DECRYPT, MAC or KEY_ENCAPSULATION
  - name: protection_level
    type: string
    description: Where key operations run - SOFTWARE, HSM, HSM_SINGLE_TENANT, EXTERNAL or EXTERNAL_VPC
  - name: creation_date
    type: string
    description: Key creation time in UTC
  - name: rotation_period
    type: string
    description: Automatic rotation period in seconds; null when rotation is not scheduled
  - name: next_rotation_time
    type: string
    description: Next scheduled rotation; null when rotation is not scheduled
  - name: crypto_class
    type: string
    description: pqc, hybrid, classical-public-key or symmetric; review when the algorithm is null, unspecified or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-2.0, cnsa-1.0 or not-listed against the NSA advisory appendix tables; review when the algorithm is null, unspecified or not recognised
cost:
  fan_out: project
  expensive: false
  notes: One locations call, one key ring list call per location and one key list call per key ring
related:
  - google/kmsinventory/crypto-keys-crypto-inventory
  - google/iam/service-account-keys-user-managed
  - aws/kms/keys-crypto-inventory
---

Inventories the Cloud KMS keys in one project as the starting point of a
control-plane cryptographic inventory for Google Cloud. It walks every
location and key ring, returns the algorithm each key reports next to a
normalised algorithm, parameter set and curve, then gives two separate
classifications: what kind of cryptography the key is, and whether its
algorithm and parameter appear in the CNSA 2.0 or CNSA 1.0 tables published
with the NSA advisory of December 2026. It reports what the control plane
states and does not assess the strength of any algorithm.

## Query

```sql
WITH rings AS (
SELECT
r.projectsId as project_id,
r.locationsId as location_id,
substr(r.name, instr(r.name, '/keyRings/') + 10) as key_ring_id
FROM google.cloudkms.locations l
INNER JOIN google.cloudkms.key_rings r ON r.locationsId = l.locationId AND r.projectsId = l.projectsId
WHERE l.projectsId = '{{project}}'
), ks AS (
SELECT
k.name as asset_id,
rings.location_id as location,
json_extract(k.versionTemplate, '$.algorithm') as algorithm_raw,
k.purpose as key_usage,
json_extract(k.versionTemplate, '$.protectionLevel') as protection_level,
k.createTime as creation_date,
k.rotationPeriod as rotation_period,
k.nextRotationTime as next_rotation_time
FROM rings
INNER JOIN google.cloudkms.crypto_keys k ON k.keyRingsId = rings.key_ring_id AND k.locationsId = rings.location_id AND k.projectsId = rings.project_id
)
SELECT
'google' as provider,
'related-crypto-material' as asset_type,
asset_id,
location,
algorithm_raw,
CASE
WHEN algorithm_raw = 'GOOGLE_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'EXTERNAL_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'AES_128_GCM' OR algorithm_raw = 'AES_128_CBC' OR algorithm_raw = 'AES_128_CTR' OR algorithm_raw = 'AES_256_GCM' OR algorithm_raw = 'AES_256_CBC' OR algorithm_raw = 'AES_256_CTR' OR algorithm_raw = 'AES_256_KWP' THEN 'AES'
WHEN algorithm_raw = 'HMAC_SHA1' OR algorithm_raw = 'HMAC_SHA224' OR algorithm_raw = 'HMAC_SHA256' OR algorithm_raw = 'HMAC_SHA384' OR algorithm_raw = 'HMAC_SHA512' THEN 'HMAC'
WHEN algorithm_raw = 'EC_SIGN_P256_SHA256' OR algorithm_raw = 'EC_SIGN_P384_SHA384' OR algorithm_raw = 'EC_SIGN_SECP256K1_SHA256' OR algorithm_raw = 'KEM_ECDH_P256' OR algorithm_raw = 'KEM_ECDH_P384' THEN 'EC'
WHEN algorithm_raw = 'EC_SIGN_ED25519' THEN 'EdDSA'
WHEN algorithm_raw = 'ML_KEM_768' OR algorithm_raw = 'ML_KEM_1024' THEN 'ML-KEM'
WHEN algorithm_raw = 'KEM_XWING' THEN 'X-Wing'
WHEN algorithm_raw = 'PQ_SIGN_ML_DSA_44' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87' OR algorithm_raw = 'PQ_SIGN_ML_DSA_44_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87_EXTERNAL_MU' THEN 'ML-DSA'
WHEN algorithm_raw = 'PQ_SIGN_SLH_DSA_SHA2_128S' OR algorithm_raw = 'PQ_SIGN_HASH_SLH_DSA_SHA2_128S_SHA256' THEN 'SLH-DSA'
WHEN algorithm_raw = 'RSA_SIGN_PSS_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_2048' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_3072' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_4096' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA512' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA512' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA512' THEN 'RSA'
ELSE NULL END as algorithm,
CASE
WHEN algorithm_raw = 'GOOGLE_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'EXTERNAL_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'AES_256_GCM' OR algorithm_raw = 'AES_256_CBC' OR algorithm_raw = 'AES_256_CTR' OR algorithm_raw = 'AES_256_KWP' OR algorithm_raw = 'HMAC_SHA256' THEN '256'
WHEN algorithm_raw = 'AES_128_GCM' OR algorithm_raw = 'AES_128_CBC' OR algorithm_raw = 'AES_128_CTR' THEN '128'
WHEN algorithm_raw = 'HMAC_SHA1' THEN '160'
WHEN algorithm_raw = 'HMAC_SHA224' THEN '224'
WHEN algorithm_raw = 'HMAC_SHA384' THEN '384'
WHEN algorithm_raw = 'HMAC_SHA512' THEN '512'
WHEN algorithm_raw = 'ML_KEM_768' THEN '768'
WHEN algorithm_raw = 'ML_KEM_1024' THEN '1024'
WHEN algorithm_raw = 'PQ_SIGN_ML_DSA_44' OR algorithm_raw = 'PQ_SIGN_ML_DSA_44_EXTERNAL_MU' THEN '44'
WHEN algorithm_raw = 'PQ_SIGN_ML_DSA_65' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65_EXTERNAL_MU' THEN '65'
WHEN algorithm_raw = 'PQ_SIGN_ML_DSA_87' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87_EXTERNAL_MU' THEN '87'
WHEN algorithm_raw = 'PQ_SIGN_SLH_DSA_SHA2_128S' OR algorithm_raw = 'PQ_SIGN_HASH_SLH_DSA_SHA2_128S_SHA256' THEN 'SHA2-128s'
WHEN algorithm_raw = 'RSA_SIGN_PSS_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_2048' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA1' THEN '2048'
WHEN algorithm_raw = 'RSA_SIGN_PSS_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_3072' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA1' THEN '3072'
WHEN algorithm_raw = 'RSA_SIGN_PSS_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_4096' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA512' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA512' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA512' THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN algorithm_raw = 'EC_SIGN_P256_SHA256' OR algorithm_raw = 'KEM_ECDH_P256' THEN 'P-256'
WHEN algorithm_raw = 'EC_SIGN_P384_SHA384' OR algorithm_raw = 'KEM_ECDH_P384' THEN 'P-384'
WHEN algorithm_raw = 'EC_SIGN_SECP256K1_SHA256' THEN 'secp256k1'
WHEN algorithm_raw = 'EC_SIGN_ED25519' THEN 'Ed25519'
ELSE NULL END as elliptic_curve,
key_usage,
protection_level,
creation_date,
rotation_period,
next_rotation_time,
CASE
WHEN algorithm_raw = 'GOOGLE_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'EXTERNAL_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'AES_128_GCM' OR algorithm_raw = 'AES_128_CBC' OR algorithm_raw = 'AES_128_CTR' OR algorithm_raw = 'AES_256_GCM' OR algorithm_raw = 'AES_256_CBC' OR algorithm_raw = 'AES_256_CTR' OR algorithm_raw = 'AES_256_KWP' OR algorithm_raw = 'HMAC_SHA1' OR algorithm_raw = 'HMAC_SHA224' OR algorithm_raw = 'HMAC_SHA256' OR algorithm_raw = 'HMAC_SHA384' OR algorithm_raw = 'HMAC_SHA512' THEN 'symmetric'
WHEN algorithm_raw = 'EC_SIGN_P256_SHA256' OR algorithm_raw = 'EC_SIGN_P384_SHA384' OR algorithm_raw = 'EC_SIGN_SECP256K1_SHA256' OR algorithm_raw = 'EC_SIGN_ED25519' OR algorithm_raw = 'KEM_ECDH_P256' OR algorithm_raw = 'KEM_ECDH_P384' OR algorithm_raw = 'RSA_SIGN_PSS_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_2048' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_3072' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_4096' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA512' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA512' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA512' THEN 'classical-public-key'
WHEN algorithm_raw = 'ML_KEM_768' OR algorithm_raw = 'ML_KEM_1024' OR algorithm_raw = 'PQ_SIGN_ML_DSA_44' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87' OR algorithm_raw = 'PQ_SIGN_ML_DSA_44_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_SLH_DSA_SHA2_128S' OR algorithm_raw = 'PQ_SIGN_HASH_SLH_DSA_SHA2_128S_SHA256' THEN 'pqc'
WHEN algorithm_raw = 'KEM_XWING' THEN 'hybrid'
ELSE 'review' END as crypto_class,
CASE
WHEN algorithm_raw = 'GOOGLE_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'EXTERNAL_SYMMETRIC_ENCRYPTION' OR algorithm_raw = 'AES_256_GCM' OR algorithm_raw = 'AES_256_CBC' OR algorithm_raw = 'AES_256_CTR' OR algorithm_raw = 'AES_256_KWP' OR algorithm_raw = 'ML_KEM_1024' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87' OR algorithm_raw = 'PQ_SIGN_ML_DSA_87_EXTERNAL_MU' THEN 'cnsa-2.0'
WHEN algorithm_raw = 'AES_128_GCM' OR algorithm_raw = 'AES_128_CBC' OR algorithm_raw = 'AES_128_CTR' OR algorithm_raw = 'HMAC_SHA1' OR algorithm_raw = 'HMAC_SHA224' OR algorithm_raw = 'HMAC_SHA256' OR algorithm_raw = 'HMAC_SHA384' OR algorithm_raw = 'HMAC_SHA512' OR algorithm_raw = 'EC_SIGN_P256_SHA256' OR algorithm_raw = 'EC_SIGN_SECP256K1_SHA256' OR algorithm_raw = 'EC_SIGN_ED25519' OR algorithm_raw = 'KEM_ECDH_P256' OR algorithm_raw = 'ML_KEM_768' OR algorithm_raw = 'KEM_XWING' OR algorithm_raw = 'PQ_SIGN_ML_DSA_44' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65' OR algorithm_raw = 'PQ_SIGN_ML_DSA_44_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_ML_DSA_65_EXTERNAL_MU' OR algorithm_raw = 'PQ_SIGN_SLH_DSA_SHA2_128S' OR algorithm_raw = 'PQ_SIGN_HASH_SLH_DSA_SHA2_128S_SHA256' OR algorithm_raw = 'RSA_SIGN_PSS_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_2048_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_2048' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_2048_SHA1' THEN 'not-listed'
WHEN algorithm_raw = 'EC_SIGN_P384_SHA384' OR algorithm_raw = 'KEM_ECDH_P384' OR algorithm_raw = 'RSA_SIGN_PSS_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_3072_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_3072' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_3072_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA256' OR algorithm_raw = 'RSA_SIGN_RAW_PKCS1_4096' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA256' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA1' OR algorithm_raw = 'RSA_SIGN_PSS_4096_SHA512' OR algorithm_raw = 'RSA_SIGN_PKCS1_4096_SHA512' OR algorithm_raw = 'RSA_DECRYPT_OAEP_4096_SHA512' THEN 'cnsa-1.0'
ELSE 'review' END as cnsa_suite
FROM ks;
```

## Notes

Cloud KMS lists keys per key ring and key rings per location, so the query
walks the hierarchy in two steps: the rings step joins the location list to
the key ring list and derives each short key ring id from its resource name,
and the ks step joins that to the key list. The short id has to be a plain
column of the first step because a computed join key is not pushed down as a
request parameter. Locations with no key rings log "error processing response:
unknown key keyRings" to stderr once each; those lines are benign and the
result is complete. The two classification columns answer different questions
and should not be merged. crypto_class says what kind of cryptography the key
is: pqc for the ML-KEM, ML-DSA and SLH-DSA algorithms, hybrid for KEM_XWING
(which the Cloud KMS documentation describes as a hybrid of ML-KEM-768 and
X25519), classical-public-key for RSA, elliptic curve and Edwards curve
algorithms including the KEM_ECDH key agreement algorithms (in scope for
post-quantum migration whatever their size), and symmetric for AES and HMAC.
cnsa_suite says only whether the algorithm and parameter are listed in the
appendix of the NSA Cybersecurity Advisory Immediate Actions to Push Toward
Post-Quantum (PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0,
lists ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and
ECDSA on P-384 and RSA with a 3072-bit minimum modulus; anything else is
not-listed. So the AES-256 algorithms, ML_KEM_1024 and the ML_DSA_87
algorithms are cnsa-2.0; RSA of 3072 or 4096 bits and the P-384 algorithms are
cnsa-1.0; RSA 2048, P-256, secp256k1, Ed25519, AES-128, HMAC, ML_KEM_768,
KEM_XWING, ML_DSA_44, ML_DSA_65 and SLH-DSA are not-listed. The classification
covers the key algorithm and its size or curve only: the digest that is part
of many Google algorithm names (SHA256, SHA512, SHA1) is not judged, although
the same tables list SHA-384 and SHA-512 as hashes.
GOOGLE_SYMMETRIC_ENCRYPTION and EXTERNAL_SYMMETRIC_ENCRYPTION are mapped to
AES-256 per the Cloud KMS algorithms reference; for the external one the key
material is held in an external key manager and Google reports only the
algorithm. Both classifications fail closed: a null algorithm,
CRYPTO_KEY_VERSION_ALGORITHM_UNSPECIFIED or a value this entry does not list
returns review and a null algorithm, never a passing value. The CASE branches
cover the 49 algorithm values in the provider schema other than the
unspecified one. algorithm_raw is the key's version template, which is what
new versions are created with; an existing version made before a template
change can differ and is listed per key by
google.cloudkms.crypto_key_versions. Not visible here: individual key versions
and their states, key material imported into Cloud KMS and how it was
generated, keys held in an external key manager, Google-managed encryption
keys that protect data by default, service account keys and other credentials
(see google/iam/service-account-keys-user-managed), and any key on a host or
inside an application. The walk costs one request per location (several dozen)
plus one per key ring; where the KMS Inventory API is enabled,
google/kmsinventory/crypto-keys-crypto-inventory returns the same columns in
one call. Live verification covered GOOGLE_SYMMETRIC_ENCRYPTION keys only; the
other branches rest on the provider schema and the Cloud KMS algorithms
reference. Verified with stackql v1.2.1028 and google provider v26.08.00446.
An empty result means the project has no Cloud KMS keys.
