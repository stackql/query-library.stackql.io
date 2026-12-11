---
title: Azure SSH public key algorithms for cryptographic inventory
description: Inventories the SSH public key resources in a subscription with key type and RSA size derived from the public key, classified as classical public-key with a CNSA suite listing.
verb: select
status: draft
providers: [azure]
services: [compute]
tags: [azure, compute, security, identity, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ssh keys, ssh public key, RSA, ed25519, virtual machine access, key size, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of azure ssh public keys
  - which azure ssh keys are rsa
  - list azure ssh public key resources and their key types
  - which azure ssh keys are not post-quantum
  - cnsa check for azure ssh keys
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: ["Microsoft.Compute/sshPublicKeys/read"]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Subscription whose SSH public key resources are inventoried
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: provider
    type: string
    description: Always azure; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Resource id of the SSH public key
  - name: location
    type: string
    description: Azure region of the resource
  - name: name
    type: string
    description: SSH public key resource name
  - name: algorithm_raw
    type: string
    description: Key type prefix of the public key, for example ssh-rsa or ssh-ed25519
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA, DSA, EdDSA or EC; null when the key type is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA modulus size in bits (2048, 3072 or 4096) derived from the public key; null for other key types and for an RSA key of any other size
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve and Edwards keys (P-256, P-384, P-521, Ed25519); null otherwise
  - name: crypto_class
    type: string
    description: classical-public-key for every recognised SSH key type; review when the key type is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for RSA 3072 or 4096 and ECDSA P-384, not-listed for the other recognised types; review when the type or RSA size cannot be determined
cost:
  fan_out: subscription
  expensive: false
  notes: One SSH public keys list call for the subscription, paginated
related:
  - azure/key_vault/keys-crypto-inventory
  - aws/ec2/key-pairs-crypto-inventory
  - github/users/org-member-ssh-keys-crypto-inventory
---

Inventories the SSH public key resources stored in one Azure subscription -
the keys offered when a Linux virtual machine is created. Each key returns the
type read from its public key, then two separate classifications: whether it
is classical public-key cryptography, and whether its algorithm and size
appear in the CNSA tables published with the NSA advisory of December 2026.

## Query

```sql
SELECT
'azure' as provider,
'related-crypto-material' as asset_type,
id as asset_id,
location,
name,
substr(public_key, 1, instr(public_key, ' ') - 1) as algorithm_raw,
CASE
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' THEN 'RSA'
WHEN substr(public_key, 1, 8) = 'ssh-dss ' THEN 'DSA'
WHEN substr(public_key, 1, 12) = 'ssh-ed25519 ' OR substr(public_key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' THEN 'EdDSA'
WHEN substr(public_key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp384 ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(public_key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 373 THEN '2048'
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 545 THEN '3072'
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 717 THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN substr(public_key, 1, 12) = 'ssh-ed25519 ' OR substr(public_key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' THEN 'Ed25519'
WHEN substr(public_key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(public_key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'P-256'
WHEN substr(public_key, 1, 20) = 'ecdsa-sha2-nistp384 ' THEN 'P-384'
WHEN substr(public_key, 1, 20) = 'ecdsa-sha2-nistp521 ' THEN 'P-521'
ELSE NULL END as elliptic_curve,
CASE
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' OR substr(public_key, 1, 8) = 'ssh-dss ' OR substr(public_key, 1, 12) = 'ssh-ed25519 ' OR substr(public_key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp384 ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(public_key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN substr(public_key, 1, 20) = 'ecdsa-sha2-nistp384 ' THEN 'cnsa-1.0'
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' AND (instr(substr(public_key, 9) || ' ', ' ') = 545 OR instr(substr(public_key, 9) || ' ', ' ') = 717) THEN 'cnsa-1.0'
WHEN substr(public_key, 1, 8) = 'ssh-rsa ' AND instr(substr(public_key, 9) || ' ', ' ') = 373 THEN 'not-listed'
WHEN substr(public_key, 1, 8) = 'ssh-dss ' OR substr(public_key, 1, 12) = 'ssh-ed25519 ' OR substr(public_key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(public_key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(public_key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM azure.compute.ssh_public_keys
WHERE subscription_id = '{{subscription_id}}';
```

## Notes

The API does not state a key's type or size, so both are read from the public
key string: the type is the prefix before the first space, and an RSA modulus
size is derived from the length of the encoded key (372, 544 and 716 base64
characters for 2048, 3072 and 4096 bits with the standard exponent 65537),
measured up to the first space so a trailing comment does not matter. An RSA
key of any other length keeps a null parameter_set_identifier and a cnsa_suite
of review. The two verdict columns answer different questions and should not
be merged. crypto_class is classical-public-key for every SSH key type this
entry recognises (RSA, DSA, ECDSA, Ed25519 and the security key variants), so
all of them are in scope for post-quantum migration; a null key or a type it
does not recognise returns review, never a passing value. cnsa_suite says only
whether the algorithm and parameter are listed in the appendix of the NSA
Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0, lists
ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA
on P-384 and RSA with a 3072-bit minimum modulus; anything else is not-listed.
So ECDSA on P-384 and RSA of 3072 bits or more are cnsa-1.0 and the other
recognised types are not-listed. A public key stored with a trailing line
break after the encoded key and no comment measures one character long and
falls to review, which is the safe direction. An SSH public key resource is a
stored key, not proof of use: it does not show which virtual machines were
created with it. Not visible here: keys supplied inline when a virtual machine
was created (they sit in each machine's OS profile), keys added to
authorized_keys files afterwards, Microsoft Entra ID login to virtual
machines, and where the private key is held. Status is draft: there are no
Azure credentials in the verification environment, so the query was planned by
stackql, which resolved every selected column against the provider schema, but
stopped at authentication and has never been executed; the values the CASE
branches on come from the provider schema. The key parsing is the same
expression the EC2 key pair and GitHub entries use, which was verified live
against RSA 2048 and Ed25519 keys. Written against stackql v1.2.1028 and azure
provider v26.07.00420.
