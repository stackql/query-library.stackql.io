---
title: SCPs applying to an AWS account or OU through its OU hierarchy
description: Walks up from an account or OU to the organization root with a recursive CTE and lists the service control policies attached at every level, which together decide what the account can do.
verb: select
status: draft
providers: [aws]
services: [organizations]
tags: [aws, organizations, scp, hierarchy, recursive, security, governance]
keywords: [service control policies, inherited scps, effective scps, policy inheritance, ou ancestry, guardrails, recursive cte, with recursive]
intent_keywords:
  - which scps apply to this aws account
  - what service control policies affect my account
  - show inherited scps for an account
  - why is this action denied by an scp
  - list the ous above this aws account
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["organizations:ListParents", "organizations:ListPoliciesForTarget"]
params:
  - name: target_id
    type: string
    required: true
    pattern: "^([0-9]{12}|ou-[0-9a-z]{4,32}-[a-z0-9]{8,32})$"
    description: Account id (12 digits) or OU id (ou-...) to start the walk from
    example: "824532806693"
outputs:
  - name: depth
    type: integer
    description: Levels above the target, 0 for the target itself; the highest value is the root
  - name: target_type
    type: string
    description: ACCOUNT, ORGANIZATIONAL_UNIT or ROOT
  - name: target_id
    type: string
    description: Account, OU or root id at this level
  - name: policy_id
    type: string
    description: SCP attached directly at this level (p-...), null when none is attached
  - name: policy_name
    type: string
    description: SCP name, e.g. FullAWSAccess
  - name: aws_managed
    type: boolean
    description: True for AWS managed policies such as FullAWSAccess
  - name: policy_arn
    type: string
    description: SCP ARN
cost:
  fan_out: none
  expensive: false
  notes: One ListParents call per level below the root and one ListPoliciesForTarget call per level
related:
  - aws/organizations/org-tree
---

Lists the service control policies (SCPs) that govern one account or OU, level
by level from the root down to the target. ListPoliciesForTarget returns only
the policies attached directly to a target, not those inherited from the OUs
above it, so the query walks up the hierarchy with a recursive CTE and lists
the policies attached at each level. AWS allows an action for an account only
when an SCP allows it at every level from the root through each OU to the
account, and any SCP on that path can deny it, so these rows are the complete
input to SCP evaluation. Requires StackQL v1.2.1028 or later.

## Query

```sql
WITH RECURSIVE lineage(target_id, target_type, depth) AS (
SELECT '{{target_id}}' AS target_id,
CASE WHEN substr('{{target_id}}', 1, 3) = 'ou-' THEN 'ORGANIZATIONAL_UNIT' ELSE 'ACCOUNT' END AS target_type,
0 AS depth
UNION ALL
SELECT p.id, p.type, l.depth + 1
FROM lineage AS l
JOIN aws.organizations.parents AS p ON p.child_id = l.target_id
WHERE p.region = 'us-east-1' AND l.target_type <> 'ROOT'
)
SELECT
l.depth,
l.target_type,
l.target_id,
pol.id AS policy_id,
pol.name AS policy_name,
pol.aws_managed,
pol.arn AS policy_arn
FROM lineage AS l
LEFT JOIN aws.organizations.policies_for_targets AS pol
ON pol.target_id = l.target_id AND pol.filter = 'SERVICE_CONTROL_POLICY' AND pol.region = 'us-east-1'
ORDER BY l.depth DESC, pol.name;
```

## Variation: ancestry only

Reading the CTE alone lists the OUs between the target and the root, using
only organizations:ListParents:

```sql
WITH RECURSIVE lineage(target_id, target_type, depth) AS (
SELECT '{{target_id}}' AS target_id,
CASE WHEN substr('{{target_id}}', 1, 3) = 'ou-' THEN 'ORGANIZATIONAL_UNIT' ELSE 'ACCOUNT' END AS target_type,
0 AS depth
UNION ALL
SELECT p.id, p.type, l.depth + 1
FROM lineage AS l
JOIN aws.organizations.parents AS p ON p.child_id = l.target_id
WHERE p.region = 'us-east-1' AND l.target_type <> 'ROOT'
)
SELECT depth, target_type, target_id
FROM lineage
ORDER BY depth;
```

## Notes

The condition l.target_type <> 'ROOT' in the recursive term ends the walk:
ListParents rejects a root id with HTTP 400 (INVALID_PATTERN:CHILD_ID), and
the condition stops StackQL sending that request. SCPs do not affect users or
roles in the management account, so for the management account id the rows
describe policies that are attached but not enforced. When SCPs are enabled,
AWS attaches the AWS managed FullAWSAccess SCP to every root, OU and account
by default. If the SCP policy type is not enabled on the root (the
policy_types column of aws.organizations.roots does not list it), every policy
column is null. Both operations can only be called from the management
account or a delegated administrator. Organizations is served from us-east-1,
so region = 'us-east-1' is endpoint routing, not a filter. Through the
stackql MCP server, run_select_query classifies WITH RECURSIVE as unknown:
read_only mode refuses it, safe and delete_safe ask for approval, and
full_access runs it. Read a policy's JSON document with SELECT content FROM
aws.organizations.policies WHERE policy_id = '<policy_id>' AND region =
'us-east-1', which needs organizations:DescribePolicy.
