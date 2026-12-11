---
title: Private CA key and signing algorithms for cryptographic inventory
description: Inventories AWS Private CA certificate authorities in a region with key algorithm, signing algorithm, subject, validity, status and type, classified as post-quantum or classical public-key with a CNSA suite listing.
verb: select
status: draft
providers: [aws]
services: [acm_pca]
tags: [aws, acm_pca, security, cspm, compliance, encryption, inventory, identity, crypto-inventory, crypto-certificates]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, private ca, certificate authority, root ca, subordinate ca, pki, ML-DSA, signing algorithm, RSA, elliptic curve, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of aws private certificate authorities
  - which private cas use rsa 2048
  - list aws private ca key algorithms
  - do we have any post-quantum certificate authorities in aws
  - cnsa check for aws private ca
  - what signing algorithm does my private ca use
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["acm-pca:ListCertificateAuthorities"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose private certificate authorities are inventoried
    example: us-east-1
outputs:
  - name: provider
    type: string
    description: Always aws; lets results stack with other families
  - name: asset_type
    type: string
    description: Always certificate, the CycloneDX CBOM asset type for certificates
  - name: asset_id
    type: string
    description: Certificate authority ARN
  - name: location
    type: string
    description: Region the certificate authority lives in
  - name: subject_name
    type: string
    description: Subject of the CA certificate, as returned
  - name: algorithm_raw
    type: string
    description: KeyAlgorithm exactly as reported, for example RSA_2048, EC_secp384r1 or ML_DSA_65
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA, EC, ML-DSA or SM2; null when the key algorithm is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA key size in bits or the ML-DSA parameter set; null for elliptic curve and SM2 keys
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve keys (P-256, P-384, P-521); null otherwise
  - name: signature_algorithm_raw
    type: string
    description: SigningAlgorithm the CA uses to sign certificates, exactly as reported
  - name: not_valid_before
    type: string
    description: Start of the CA certificate's validity, as returned
  - name: not_valid_after
    type: string
    description: End of the CA certificate's validity, as returned
  - name: state
    type: string
    description: CA status, for example ACTIVE, DISABLED or PENDING_CERTIFICATE
  - name: ca_type
    type: string
    description: ROOT or SUBORDINATE
  - name: usage_mode
    type: string
    description: GENERAL_PURPOSE or SHORT_LIVED_CERTIFICATE
  - name: key_storage_security_standard
    type: string
    description: Security standard of the module holding the CA key, as reported
  - name: crypto_class
    type: string
    description: pqc for ML-DSA keys, classical-public-key for RSA, elliptic curve and SM2 keys; review when the key algorithm is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-2.0 for ML_DSA_87, cnsa-1.0 for RSA 3072, RSA 4096 and P-384, not-listed for the other documented algorithms; review when the key algorithm is null or not recognised
cost:
  fan_out: region
  expensive: false
  notes: One ListCertificateAuthorities call for the region, paginated
related:
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
  - aws/rds/ca-certificates-crypto-inventory
---

Inventories the certificate authorities in AWS Private CA in one region. A CA
key signs the certificates the CA issues, so its algorithm belongs in the
inventory next to the keys of those certificates. Each CA returns its key and
signing algorithms as reported next to a normalised algorithm, then two
separate classifications: post-quantum or classical public-key, and its
listing in the CNSA tables published with the NSA advisory of December 2026.

## Query

```sql
SELECT
'aws' as provider,
'certificate' as asset_type,
arn as asset_id,
region as location,
json_extract(certificate_authority_configuration, '$.Subject') as subject_name,
json_extract(certificate_authority_configuration, '$.KeyAlgorithm') as algorithm_raw,
CASE
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_2048' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_3072' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_4096' THEN 'RSA'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_prime256v1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp384r1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp521r1' THEN 'EC'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_44' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_65' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_87' THEN 'ML-DSA'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'SM2' THEN 'SM2'
ELSE NULL END as algorithm,
CASE
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_2048' THEN '2048'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_3072' THEN '3072'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_4096' THEN '4096'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_44' THEN '44'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_65' THEN '65'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_87' THEN '87'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_prime256v1' THEN 'P-256'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp384r1' THEN 'P-384'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp521r1' THEN 'P-521'
ELSE NULL END as elliptic_curve,
json_extract(certificate_authority_configuration, '$.SigningAlgorithm') as signature_algorithm_raw,
not_before as not_valid_before,
not_after as not_valid_after,
status as state,
type as ca_type,
usage_mode,
key_storage_security_standard,
CASE
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_44' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_65' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_87' THEN 'pqc'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_2048' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_3072' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_4096' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_prime256v1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp384r1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp521r1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'SM2' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_87' THEN 'cnsa-2.0'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_3072' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_4096' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp384r1' THEN 'cnsa-1.0'
WHEN json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'RSA_2048' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_prime256v1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'EC_secp521r1' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_44' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'ML_DSA_65' OR json_extract(certificate_authority_configuration, '$.KeyAlgorithm') = 'SM2' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM aws.acm_pca.certificate_authorities
WHERE region = '{{region}}';
```

## Notes

The key and signing algorithms sit inside the
certificate_authority_configuration object, so they are read with
json_extract. The two classification columns answer different questions and
should not be merged. crypto_class is pqc for the ML_DSA key algorithms and
classical-public-key for RSA, elliptic curve and SM2, which are in scope for
post-quantum migration whatever their size; a null or unrecognised value
returns review and a null algorithm, never a passing value. cnsa_suite says
only whether the algorithm and parameter are listed in the appendix of the NSA
Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0, lists
ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA
on P-384 and RSA with a 3072-bit minimum modulus; anything else is not-listed.
So ML_DSA_87 is cnsa-2.0, RSA_3072, RSA_4096 and EC_secp384r1 are cnsa-1.0,
and RSA_2048, EC_prime256v1, EC_secp521r1, ML_DSA_44, ML_DSA_65 and SM2 are
not-listed. The classification covers the CA key; the hash in
signature_algorithm_raw is reported and not judged. The key algorithm values
are the ten in the provider schema for this resource. Not visible here: the
certificates each CA has issued and their keys, CAs run outside AWS Private CA
(on instances, in CloudHSM or on premises), the parent that signed a
subordinate CA when it is external, and revocation configuration. Status is
draft: the query executed cleanly with zero rows because the verification
account has no private CAs, so the JSON paths and the key algorithm values
rest on the provider schema and were not observed. Run with stackql v1.2.1028
and aws provider v26.08.00444.
