---
title: RDS instance server certificate authorities
description: Inventories RDS DB instances in a region with the certificate authority that signs each instance's server certificate, the CA key algorithm and size, and the certificate details RDS reports.
verb: select
status: draft
providers: [aws]
services: [rds]
tags: [aws, rds, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-certificates]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, rds ca, certificate authority, database tls, server certificate, rds-ca-rsa2048-g1, ca rotation, RSA, ECC, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which certificate authority does each rds instance use
  - crypto inventory of rds database certificates
  - which rds instances are still on the rsa 2048 ca
  - list rds instances by ca certificate identifier
  - when does my rds instance certificate expire
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["rds:DescribeDBInstances"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose RDS DB instances are inventoried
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
    description: DB instance ARN
  - name: location
    type: string
    description: Region the DB instance lives in
  - name: db_instance_identifier
    type: string
    description: DB instance identifier
  - name: engine
    type: string
    description: Database engine
  - name: engine_version
    type: string
    description: Database engine version
  - name: issuer_name
    type: string
    description: Identifier of the CA that signs the instance's server certificate, for example rds-ca-rsa2048-g1
  - name: algorithm
    type: string
    description: Algorithm of the issuing CA's key per the RDS documentation - RSA or EC; null when the identifier is not recognised
  - name: parameter_set_identifier
    type: string
    description: Key size of the issuing CA's key in bits - 2048, 4096 or 384; null when the identifier is not recognised
  - name: certificate_details
    type: string
    description: Details of the instance's server certificate as returned, including its CA identifier and expiry
  - name: crypto_class
    type: string
    description: classical-public-key for the three documented CAs; review when the CA identifier is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for the RSA 4096 CA, not-listed for the RSA 2048 CA, review for the ECC 384 CA (curve not named) and for any identifier not recognised
cost:
  fan_out: region
  expensive: false
  notes: One DescribeDBInstances call for the region, paginated
related:
  - aws/rds/ca-certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
  - aws/acm/certificates-crypto-inventory
---

Inventories the RDS DB instances in one region with the certificate authority
behind each instance's TLS server certificate. The classification describes
the key of that issuing CA, which is what RDS exposes; it is the database half
of a TLS certificate inventory.

## Query

```sql
SELECT
'aws' as provider,
'certificate' as asset_type,
db_instance_arn as asset_id,
region as location,
db_instance_identifier,
engine,
engine_version,
ca_certificate_identifier as issuer_name,
CASE
WHEN ca_certificate_identifier = 'rds-ca-rsa2048-g1' OR ca_certificate_identifier = 'rds-ca-rsa4096-g1' THEN 'RSA'
WHEN ca_certificate_identifier = 'rds-ca-ecc384-g1' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN ca_certificate_identifier = 'rds-ca-rsa2048-g1' THEN '2048'
WHEN ca_certificate_identifier = 'rds-ca-rsa4096-g1' THEN '4096'
WHEN ca_certificate_identifier = 'rds-ca-ecc384-g1' THEN '384'
ELSE NULL END as parameter_set_identifier,
certificate_details,
CASE
WHEN ca_certificate_identifier = 'rds-ca-rsa2048-g1' OR ca_certificate_identifier = 'rds-ca-rsa4096-g1' OR ca_certificate_identifier = 'rds-ca-ecc384-g1' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN ca_certificate_identifier = 'rds-ca-rsa4096-g1' THEN 'cnsa-1.0'
WHEN ca_certificate_identifier = 'rds-ca-rsa2048-g1' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM aws.rds.db_instances
WHERE region = '{{region}}';
```

## Notes

The RDS API returns a CA identifier and validity dates but no algorithm field,
so the algorithm is taken from the identifier using the RDS documentation,
which describes rds-ca-rsa2048-g1 as a certificate authority with an RSA 2048
private key, rds-ca-rsa4096-g1 as RSA 4096 and rds-ca-ecc384-g1 as ECC 384.
All three are classical-public-key. cnsa_suite says only whether the algorithm
and parameter are listed in the appendix of the NSA Cybersecurity Advisory
Immediate Actions to Push Toward Post-Quantum (PP-26-4956, version 1.0,
December 2026): Table I, CNSA 2.0, lists ML-KEM-1024, ML-DSA-87 and AES-256;
Table II, CNSA 1.0, lists ECDH and ECDSA on P-384 and RSA with a 3072-bit
minimum modulus; anything else is not-listed. So rds-ca-rsa4096-g1 is cnsa-1.0
and rds-ca-rsa2048-g1 is not-listed. rds-ca-ecc384-g1 is review, not cnsa-1.0:
the documentation gives the key as ECC 384 without naming the curve, and the
table lists P-384 specifically. Any identifier this entry does not list,
including a retired or future CA, returns review and a null algorithm. The
classifications describe the CA that signs the instance's server certificate,
not the server certificate's own key, which the control plane does not report.
certificate_details is returned as the API gives it and holds the CA
identifier and the expiry of the instance's current server certificate. Not
visible here: the TLS versions and cipher suites the engine accepts and
whether clients must use TLS (engine parameters such as rds.force_ssl or
require_secure_transport), Aurora cluster-level settings, storage encryption
keys (see aws/kms/keys-crypto-inventory), and certificates on self-managed
databases. Status is draft: the query executed cleanly with zero rows because
the verification account has no DB instances, so no CA identifier was observed
on an instance; the same identifiers were observed in the CA catalogue entry.
Run with stackql v1.2.1028 and aws provider v26.08.00444.
