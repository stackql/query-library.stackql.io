---
title: EC2 key pair algorithms for cryptographic inventory
description: Inventories the EC2 key pairs in a region with key type, RSA key size derived from the public key, fingerprint and creation time, classified as classical public-key with a CNSA suite listing.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [aws]
services: [ec2]
tags: [aws, ec2, security, cspm, compliance, inventory, identity, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ssh keys, key pair, RSA, ed25519, key size, instance access, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of ec2 key pairs
  - which ec2 key pairs are rsa 2048
  - list ec2 key pair algorithms and key sizes
  - which ssh key pairs in aws are not post-quantum
  - do we have ed25519 or rsa key pairs in ec2
  - cnsa check for ec2 key pairs
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["ec2:DescribeKeyPairs"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose EC2 key pairs are inventoried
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
    description: Key pair id
  - name: location
    type: string
    description: Region the key pair is registered in
  - name: key_name
    type: string
    description: Key pair name
  - name: algorithm_raw
    type: string
    description: KeyType exactly as EC2 reports it - rsa or ed25519
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA or EdDSA; null when the key type is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA modulus size in bits (2048, 3072 or 4096) derived from the public key; null for ed25519 and for an RSA key of any other size
  - name: elliptic_curve
    type: string
    description: Ed25519 for ed25519 key pairs; null otherwise
  - name: key_fingerprint
    type: string
    description: Fingerprint EC2 reports for the key pair
  - name: creation_date
    type: string
    description: Time the key pair was created or imported, in UTC
  - name: crypto_class
    type: string
    description: classical-public-key for rsa and ed25519; review when the key type is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for RSA 3072 or 4096, not-listed for RSA 2048 and ed25519; review when the type or RSA size cannot be determined
cost:
  fan_out: region
  expensive: false
  notes: One DescribeKeyPairs call for the region
related:
  - aws/kms/keys-crypto-inventory
  - github/users/org-member-ssh-keys-crypto-inventory
  - aws/ec2/regions-enabled
---

Inventories the EC2 key pairs registered in one region - the SSH keys injected
into instances at launch. Each key pair returns the key type EC2 reports and,
for RSA, the modulus size read from the public key, then two separate
classifications: whether the key is classical public-key cryptography, and
whether its algorithm and size appear in the CNSA tables published with the
NSA advisory of December 2026.

## Query

```sql
SELECT
'aws' as provider,
'related-crypto-material' as asset_type,
key_pair_id as asset_id,
region as location,
key_name,
key_type as algorithm_raw,
CASE
WHEN key_type = 'rsa' THEN 'RSA'
WHEN key_type = 'ed25519' THEN 'EdDSA'
ELSE NULL END as algorithm,
CASE
WHEN key_type = 'rsa' AND substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 373 THEN '2048'
WHEN key_type = 'rsa' AND substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 545 THEN '3072'
WHEN key_type = 'rsa' AND substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 717 THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN key_type = 'ed25519' THEN 'Ed25519'
ELSE NULL END as elliptic_curve,
key_fingerprint,
create_time as creation_date,
CASE
WHEN key_type = 'rsa' OR key_type = 'ed25519' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN key_type = 'ed25519' THEN 'not-listed'
WHEN key_type = 'rsa' AND substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 373 THEN 'not-listed'
WHEN key_type = 'rsa' AND substr(public_key, 1, 8) = 'ssh-rsa ' AND (instr(substr(public_key, 9) || ' ', ' ') = 545 OR instr(substr(public_key, 9) || ' ', ' ') = 717) THEN 'cnsa-1.0'
ELSE 'review' END as cnsa_suite
FROM aws.ec2.key_pairs
WHERE region = '{{region}}'
AND IncludePublicKey = 'true';
```

## Notes

DescribeKeyPairs returns the key type but not the key size, and returns the
public key only when asked, so the query sets IncludePublicKey and derives an
RSA modulus size from the length of the encoded key: 372, 544 and 716 base64
characters for 2048, 3072 and 4096 bits with the standard exponent 65537,
measured up to the first space after the ssh-rsa prefix so the trailing key
name does not matter. An RSA key of any other length keeps a null
parameter_set_identifier and a cnsa_suite of review. The two classification
columns answer different questions and should not be merged. crypto_class is
classical-public-key for both key types EC2 documents, rsa and ed25519, so
every key pair is in scope for post-quantum migration whatever its size; a key
type this entry does not recognise returns review, never a passing value.
cnsa_suite says only whether the algorithm and parameter are listed in the
appendix of the NSA Cybersecurity Advisory Immediate Actions to Push Toward
Post-Quantum (PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0,
lists ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and
ECDSA on P-384 and RSA with a 3072-bit minimum modulus; anything else is
not-listed. So an RSA 3072 or 4096 key pair is cnsa-1.0, and RSA 2048 and
ed25519 are not-listed. EdDSA is one of the algorithms the advisory gives as
examples of what an inventory should look for. Live verification covered RSA
2048, RSA 4096 and ed25519 key pairs; the RSA 3072 branch rests on the
encoding arithmetic, checked offline against a generated key. A key pair is a
registration, not proof of use: it does not show which instances were launched
with the key (that is the key_name attribute of each instance), keys added to
an instance's authorized_keys file after launch, EC2 Instance Connect or
Session Manager access, or where the private key is held. To sweep several
regions replace the region predicate with region IN (...). Verified with
stackql v1.2.1028 and aws provider v26.08.00444. An empty result means the
region has no key pairs.
