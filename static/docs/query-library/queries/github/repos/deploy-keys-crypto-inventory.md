---
title: Repository deploy key algorithms across an organization
description: Inventories the deploy keys on every repository of an organization with key type, RSA size derived from the public key, write access, creator and last use, classified as classical public-key with a CNSA suite listing.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [github]
services: [repos]
tags: [github, repos, security, identity, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ssh keys, deploy key, RSA, ed25519, ecdsa, repository access, read-only key, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of github deploy keys
  - which deploy keys in my org are rsa
  - list deploy keys across all repositories
  - which repositories have deploy keys with write access
  - which github deploy keys are not post-quantum
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: org
    type: identifier
    required: true
    description: Organization whose repositories are checked for deploy keys
    example: stackql
outputs:
  - name: provider
    type: string
    description: Always github; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Deploy key id
  - name: owner
    type: string
    description: Repository the deploy key is attached to
  - name: algorithm_raw
    type: string
    description: Key type prefix of the public key, for example ssh-ed25519, ssh-rsa or ecdsa-sha2-nistp256
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA, DSA, EdDSA or EC; null when the key type is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA modulus size in bits (2048, 3072 or 4096) derived from the public key; null for other key types and for an RSA key of any other size
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve and Edwards keys (P-256, P-384, P-521, Ed25519); null otherwise
  - name: title
    type: string
    description: Title given to the deploy key
  - name: read_only
    type: boolean
    description: true when the key can only read the repository
  - name: verified
    type: boolean
    description: Whether the key is verified
  - name: added_by
    type: string
    description: Login of the user who added the key
  - name: last_used
    type: string
    description: Time the key was last used; null when never used or not recorded
  - name: creation_date
    type: string
    description: Time the key was added in UTC
  - name: crypto_class
    type: string
    description: classical-public-key for every recognised SSH key type; review when the key type is not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for RSA 3072 or 4096 and ECDSA P-384, not-listed for the other recognised types; review when the type or RSA size cannot be determined
cost:
  fan_out: none
  expensive: false
  notes: One repository list call for the organization plus one deploy keys call per repository
related:
  - github/users/org-member-ssh-keys-crypto-inventory
  - github/users/org-member-ssh-signing-keys-crypto-inventory
  - github/repos/org-repos-list
---

Inventories the deploy keys attached to the repositories of one organization -
the SSH keys that give a server or pipeline access to a single repository.
Each key returns the type read from its public key, then two separate
classifications: whether it is classical public-key cryptography, and whether
its algorithm and size appear in the CNSA tables published with the NSA
advisory of December 2026.

## Query

```sql
SELECT
'github' as provider,
'related-crypto-material' as asset_type,
k.id as asset_id,
r.name as owner,
substr(k.key, 1, instr(k.key, ' ') - 1) as algorithm_raw,
CASE
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' THEN 'RSA'
WHEN substr(k.key, 1, 8) = 'ssh-dss ' THEN 'DSA'
WHEN substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' THEN 'EdDSA'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 373 THEN '2048'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 545 THEN '3072'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 717 THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' THEN 'Ed25519'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'P-256'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' THEN 'P-384'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' THEN 'P-521'
ELSE NULL END as elliptic_curve,
k.title,
k.read_only,
k.verified,
k.added_by,
k.last_used,
k.created_at as creation_date,
CASE
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' OR substr(k.key, 1, 8) = 'ssh-dss ' OR substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' THEN 'cnsa-1.0'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND (instr(substr(k.key, 9) || ' ', ' ') = 545 OR instr(substr(k.key, 9) || ' ', ' ') = 717) THEN 'cnsa-1.0'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 373 THEN 'not-listed'
WHEN substr(k.key, 1, 8) = 'ssh-dss ' OR substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM github.repos.repos r
INNER JOIN github.repos.deploy_keys k ON k.repo = r.name AND k.owner = '{{org}}'
WHERE r.org = '{{org}}';
```

## Notes

The join makes one repository list call for the organization and then one
deploy keys call per repository, so a large organization costs one request per
repository. Repositories where the token is not allowed to list deploy keys
contribute no rows, so run it with a token that administers the repositories.
The API does not state a key's type or size, so both are read from the public
key string: the type is the prefix before the first space, and an RSA modulus
size is derived from the length of the encoded key (372, 544 and 716 base64
characters for 2048, 3072 and 4096 bits with the standard exponent 65537),
measured up to the first space so a trailing comment does not matter. An RSA
key of any other length keeps a null parameter_set_identifier and a cnsa_suite
of review. The two classification columns answer different questions and
should not be merged. crypto_class is classical-public-key for every key type
GitHub documents (RSA, ECDSA, Ed25519 and their security key variants), so all
of them are in scope for post-quantum migration; a type this entry does not
recognise returns review, never a passing value. cnsa_suite says only whether
the algorithm and parameter are listed in the appendix of the NSA
Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0, lists
ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA
on P-384 and RSA with a 3072-bit minimum modulus; anything else is not-listed.
So ECDSA on P-384 and RSA of 3072 bits or more are cnsa-1.0 and the other
recognised types are not-listed; the advisory names DSA, EdDSA and elliptic
curves other than P-384 or P-521 among its examples to check for, and P-521 is
not-listed because neither table names it. Not visible here: the SSH and
signing keys of members (see the related entries), GitHub App and OAuth
credentials, personal access tokens, Actions secrets, and where the private
half of a deploy key is stored. Live verification covered one read-only
ed25519 deploy key; the RSA and ECDSA branches were checked offline against
generated keys, and the member SSH keys entry runs the same expressions and
returned an RSA 4096 key live. Verified with stackql v1.2.1028 and github
provider v26.08.00448.
