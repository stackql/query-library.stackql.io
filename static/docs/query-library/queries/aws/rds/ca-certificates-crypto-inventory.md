---
title: RDS certificate authorities with key algorithm and validity
description: Lists the certificate authorities RDS offers in a region for database server certificates, with each CA's key algorithm and size, validity period and whether it is the account default override.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [rds]
tags: [aws, rds, security, cspm, compliance, encryption, reference, crypto-inventory, crypto-certificates]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, rds ca, certificate authority, database tls, rds-ca-rsa2048-g1, rds-ca-ecc384-g1, server certificate, RSA, ECC, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which certificate authorities does rds offer
  - what key algorithm do the rds certificate authorities use
  - crypto inventory of rds certificate authorities
  - when do the rds ca certificates expire
  - is the rds ca rsa 2048 or rsa 4096
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["rds:DescribeCertificates"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose RDS certificate authorities are listed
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
    description: Region the catalogue was read from
  - name: certificate_identifier
    type: string
    description: CA identifier, the value an instance's ca_certificate_identifier refers to
  - name: certificate_type
    type: string
    description: Certificate type as reported, CA for these entries
  - name: algorithm
    type: string
    description: Algorithm of the CA key per the RDS documentation - RSA or EC; null when the identifier is not recognised
  - name: parameter_set_identifier
    type: string
    description: Key size of the CA key in bits - 2048, 4096 or 384; null when the identifier is not recognised
  - name: thumbprint
    type: string
    description: Thumbprint of the CA certificate
  - name: not_valid_before
    type: string
    description: Start of the CA certificate's validity
  - name: not_valid_after
    type: string
    description: End of the CA certificate's validity
  - name: customer_override
    type: boolean
    description: Whether this CA is set as the account's default override for new instances
  - name: customer_override_valid_till
    type: string
    description: Expiry of the override; null when there is none
  - name: crypto_class
    type: string
    description: classical-public-key for the three documented CAs; review when the identifier is not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for the RSA 4096 CA, not-listed for the RSA 2048 CA, review for the ECC 384 CA (curve not named) and for any identifier not recognised
cost:
  fan_out: none
  expensive: false
  notes: One DescribeCertificates call; the catalogue is AWS-defined per region
related:
  - aws/rds/db-instances-crypto-inventory
  - aws/acm/certificates-crypto-inventory
  - aws/kms/keys-crypto-inventory
---

Lists the certificate authorities Amazon RDS offers in a region for signing
database server certificates, with the key algorithm behind each one. This is
the lookup behind any database TLS inventory: an instance carries only a CA
identifier, and this result says what that identifier means and when the CA
expires.

## Query

```sql
SELECT
'aws' as provider,
'certificate' as asset_type,
certificate_arn as asset_id,
region as location,
certificate_identifier,
certificate_type,
CASE
WHEN certificate_identifier = 'rds-ca-rsa2048-g1' OR certificate_identifier = 'rds-ca-rsa4096-g1' THEN 'RSA'
WHEN certificate_identifier = 'rds-ca-ecc384-g1' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN certificate_identifier = 'rds-ca-rsa2048-g1' THEN '2048'
WHEN certificate_identifier = 'rds-ca-rsa4096-g1' THEN '4096'
WHEN certificate_identifier = 'rds-ca-ecc384-g1' THEN '384'
ELSE NULL END as parameter_set_identifier,
thumbprint,
valid_from as not_valid_before,
valid_till as not_valid_after,
customer_override,
customer_override_valid_till,
CASE
WHEN certificate_identifier = 'rds-ca-rsa2048-g1' OR certificate_identifier = 'rds-ca-rsa4096-g1' OR certificate_identifier = 'rds-ca-ecc384-g1' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN certificate_identifier = 'rds-ca-rsa4096-g1' THEN 'cnsa-1.0'
WHEN certificate_identifier = 'rds-ca-rsa2048-g1' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM aws.rds.certificates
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
documentation also gives the signing hash of each CA (SHA384 for the RSA 4096
and ECC 384 CAs, SHA256 for RSA 2048, or SHA384 in the AWS GovCloud Regions);
it is not returned here. This is the catalogue of CAs on offer, not the CAs
your databases use - see aws/rds/db-instances-crypto-inventory for that. Not
visible here: the DB server certificate each instance presents and its own
key, the TLS versions and cipher suites a database engine accepts (engine
parameters), whether clients are required to use TLS, and Aurora, Redshift or
DocumentDB settings. Live verification covered the three CAs the region
offers: rds-ca-rsa2048-g1, rds-ca-rsa4096-g1 and rds-ca-ecc384-g1. Verified
with stackql v1.2.1028 and aws provider v26.08.00444.
