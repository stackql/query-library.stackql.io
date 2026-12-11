---
title: ACM certificate key algorithms for cryptographic inventory
description: Inventories ACM certificates of every key type in a region with key algorithm, size or curve, validity dates, status and type, classified as classical public-key with a CNSA suite listing.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [acm]
tags: [aws, acm, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-certificates]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, tls certificate, ssl certificate, certificate manager, key algorithm, RSA, elliptic curve, certificate expiry, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of acm certificates
  - which acm certificates use rsa 2048
  - list acm certificate key algorithms
  - which tls certificates in aws are not post-quantum
  - cnsa check for acm certificates
  - which acm certificates use elliptic curve keys
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["acm:ListCertificates"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose ACM certificates are inventoried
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
    description: Certificate ARN
  - name: location
    type: string
    description: Region the certificate lives in
  - name: subject_name
    type: string
    description: Primary domain name of the certificate
  - name: subject_alternative_names
    type: string
    description: Subject alternative names summary, as returned
  - name: algorithm_raw
    type: string
    description: KeyAlgorithm exactly as the list call reports it, for example RSA-2048 or EC-prime256v1
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA or EC; null when the key algorithm is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA key size in bits; null for elliptic curve keys
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve keys (P-256, P-384, P-521); null otherwise
  - name: not_valid_before
    type: string
    description: Start of validity, UTC ISO 8601
  - name: not_valid_after
    type: string
    description: End of validity, UTC ISO 8601
  - name: state
    type: string
    description: Certificate status, for example ISSUED, PENDING_VALIDATION or EXPIRED
  - name: certificate_type
    type: string
    description: AMAZON_ISSUED, IMPORTED or PRIVATE
  - name: in_use
    type: boolean
    description: true when another AWS service is using the certificate
  - name: crypto_class
    type: string
    description: classical-public-key for every key algorithm ACM documents; review when the key algorithm is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for RSA 3072, RSA 4096 and P-384, not-listed for the other documented algorithms; review when the key algorithm is null or not recognised
cost:
  fan_out: region
  expensive: false
  notes: One ListCertificates call for the region, paginated
related:
  - aws/acm_pca/certificate-authorities-crypto-inventory
  - aws/elbv2/listeners-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Inventories the certificates held in AWS Certificate Manager in one region,
whatever their key type. Each certificate returns the key algorithm ACM
reports next to a normalised algorithm, size and curve, then two separate
classifications: whether the key is classical public-key cryptography, and
whether its algorithm and parameter appear in the CNSA tables published with
the NSA advisory of December 2026.

## Query

```sql
WITH c AS (
SELECT
certificate_arn,
region,
domain_name,
subject_alternative_name_summaries,
key_algorithm,
replace(key_algorithm, '-', '_') as key_alg,
not_before,
not_after,
status,
type,
in_use
FROM aws.acm.certificates
WHERE region = '{{region}}'
AND Includes = '{"keyTypes":["RSA_1024","RSA_2048","RSA_3072","RSA_4096","EC_prime256v1","EC_secp384r1","EC_secp521r1"]}'
)
SELECT
'aws' as provider,
'certificate' as asset_type,
certificate_arn as asset_id,
region as location,
domain_name as subject_name,
subject_alternative_name_summaries as subject_alternative_names,
key_algorithm as algorithm_raw,
CASE
WHEN key_alg = 'RSA_1024' OR key_alg = 'RSA_2048' OR key_alg = 'RSA_3072' OR key_alg = 'RSA_4096' THEN 'RSA'
WHEN key_alg = 'EC_prime256v1' OR key_alg = 'EC_secp384r1' OR key_alg = 'EC_secp521r1' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN key_alg = 'RSA_1024' THEN '1024'
WHEN key_alg = 'RSA_2048' THEN '2048'
WHEN key_alg = 'RSA_3072' THEN '3072'
WHEN key_alg = 'RSA_4096' THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN key_alg = 'EC_prime256v1' THEN 'P-256'
WHEN key_alg = 'EC_secp384r1' THEN 'P-384'
WHEN key_alg = 'EC_secp521r1' THEN 'P-521'
ELSE NULL END as elliptic_curve,
strftime('%Y-%m-%dT%H:%M:%SZ', not_before, 'unixepoch') as not_valid_before,
strftime('%Y-%m-%dT%H:%M:%SZ', not_after, 'unixepoch') as not_valid_after,
status as state,
type as certificate_type,
in_use,
CASE
WHEN key_alg = 'RSA_1024' OR key_alg = 'RSA_2048' OR key_alg = 'RSA_3072' OR key_alg = 'RSA_4096' OR key_alg = 'EC_prime256v1' OR key_alg = 'EC_secp384r1' OR key_alg = 'EC_secp521r1' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN key_alg = 'RSA_3072' OR key_alg = 'RSA_4096' OR key_alg = 'EC_secp384r1' THEN 'cnsa-1.0'
WHEN key_alg = 'RSA_1024' OR key_alg = 'RSA_2048' OR key_alg = 'EC_prime256v1' OR key_alg = 'EC_secp521r1' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM c;
```

## Notes

The Includes predicate matters: the ACM API reference states that default
filtering returns only RSA_1024 and RSA_2048 certificates, so a list call
without it silently omits every elliptic curve, RSA 3072 and RSA 4096
certificate. The predicate is sent as the request's Includes filter with all
seven documented key types. The list call reports the key algorithm with a
hyphen, for example RSA-3072 and EC-secp384r1, while the API reference and the
Includes filter spell the same values with an underscore; the entry reads
either spelling and algorithm_raw keeps the value as returned. The two
classification columns answer different questions and should not be merged.
crypto_class is classical-public-key for every key algorithm ACM documents, so
all of them are in scope for post-quantum migration; a null or unrecognised
value returns review and a null algorithm, never a passing value. cnsa_suite
says only whether the algorithm and parameter are listed in the appendix of
the NSA Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0, lists
ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA
on P-384 and RSA with a 3072-bit minimum modulus; anything else is not-listed.
So RSA_3072, RSA_4096 and EC_secp384r1 are cnsa-1.0, and RSA_1024, RSA_2048,
EC_prime256v1 and EC_secp521r1 are not-listed; P-521 is not-listed because
neither table names it. The classification covers the certificate's own key,
not the signature the issuing CA put on it; the signature algorithm is
returned by DescribeCertificate per certificate, not by the list call. A key
type added to ACM after this entry was written is not in the Includes list and
will not be returned until it is added. Not visible here: certificates
uploaded to IAM, certificates installed directly on instances or in
containers, certificates held by CloudFront in another region (CloudFront uses
us-east-1), private keys of imported certificates and how they were generated,
and the chain above each certificate. The validity dates use the embedded
SQLite backend's strftime; on a PostgreSQL backend use
to_timestamp(not_before) and to_timestamp(not_after). Live verification
covered two imported certificates, RSA 3072 and P-384; the other five key
types rest on the documented list and the same spelling rule. Verified with
stackql v1.2.1028 and aws provider v26.08.00444.
