---
title: "Credits, assists, AI Units: why AI consumption units don’t compare"
description: "Every vendor now sells AI in its own unit. A lower price per credit does not mean a cheaper AI. Here is how the main units differ, and the questions that make them comparable."
pubDate: 2026-11-29
track: ai
tags: [AI units, credits, tokens, negotiation]
related:
  metrics:
    - microsoft-copilot-credit
    - salesforce-flex-credit
    - sap-ai-unit
    - servicenow-assist
    - workday-flex-credit
    - azure-openai-token
    - credit
    - token
  offers: [microsoft-copilot-studio, salesforce-agentforce, sap-business-ai, servicenow-ai-native-tiers]
  changes: [2025-05-23-salesforce-agentforce-flex-credits, 2026-04-09-servicenow-ai-native-tiers]
sources:
  - https://azure.microsoft.com/en-us/pricing/details/copilot-studio/
  - https://learn.microsoft.com/en-us/microsoft-copilot-studio/requirements-messages-management
  - https://www.salesforce.com/agentforce/pricing/
  - https://www.salesforce.com/blog/flex-credits/
  - https://learning.sap.com/courses/exploring-sap-cloud-erp/understanding-subscription-licensing_b664e32d-b9fb-487f-8f64-5f19894d3d9f
  - https://www.servicenow.com/community/upgrades-and-patching-forum/servicenow-ai-native-licensing-in-2026-a-practical-guide-to/m-p/3565858
  - https://www.workday.com/en-us/ai-agents/ai-flex-credits.html
  - https://azure.microsoft.com/en-us/pricing/details/cognitive-services/openai-service/
---

A year ago, most AI features were priced per user. Today almost every major vendor sells AI work in a unit of its own: Copilot Credits, Flex Credits, AI Units, assists, tokens. They look alike on a quote. They are not.

## Same word, different meaning

| Unit | Vendor | What one unit buys | Public price | Unused units |
|---|---|---|---|---|
| Copilot Credit | Microsoft | A share of an agent run or advanced AI task, at rates set per feature | $0.01 pay-as-you-go (Copilot Studio) | Prepaid capacity is enforced monthly and does not carry over |
| Flex Credit | Salesforce | Agent actions; Salesforce prices one action at $0.10 | $500 per 100,000 credits | Do not roll over into the next subscription term |
| AI Unit | SAP | Premium AI tasks, each with its own consumption metric | Not public | Bought yearly in blocks of 100; expire after 12 months |
| Assist | ServiceNow | A skill run; heavier, multi-step skills cost more | Not public | Drawn from a pool shared by the whole tenant |
| Flex Credit | Workday | Work completed by AI agents, per Workday’s rates | Not public | Bought annually, with top-ups |
| Token | Azure OpenAI, Vertex AI, Bedrock | Text read and written by a model, priced per million | Varies by model | Pay-as-you-go; reserved capacity is paid whether used or not |

Two units with the same name — Salesforce and Workday both say *Flex Credit* — measure different things. And the same task can cost one unit at one vendor and twenty at another.

## Three traps I see in quotes

**Comparing prices per unit.** A Copilot Credit at one cent and a Flex Credit at half a cent tell you nothing until you know how many of each a given task consumes. The only comparable figure is the **cost per task** — per answered case, per generated document, per agent run.

**Ignoring expiry.** Prepaid pools are usually cheaper per unit, but the discount disappears if part of the pool lapses. With monthly expiry, a pool sized for your peak month wastes capacity every other month. With yearly expiry, an optimistic adoption plan does the same.

**Forgetting who consumes.** Units are often drawn by things nobody sees: an agent retrying a step, summaries triggered automatically, test environments sharing the production pool. ServiceNow’s assist pool, for example, is allocated per tenant, so sub-production work draws from the same allocation as production.

## Five questions that make units comparable

1. *How many units does each of our top three tasks consume, and can that rate change during the term?*
2. *Do unused units expire, when, and can rollover be negotiated?*
3. *Can one pool be used across products, teams and subsidiaries?*
4. *Which reports show consumption by user, agent and feature — and can we export them?*
5. *What happens at the limit: a block, a warning, or automatic overage at a higher rate?*

If a vendor cannot answer the first question, I treat the unit price as provisional.

## Putting a number on it

The [AI Cost Simulator](/simulators/ai) lets you enter your own conversion rate (units per action), compare prepaid and pay-as-you-go, and see how much of a pool would expire. The [AI Units Comparator](/ai/#ai-units-comparator) keeps the definitions, prices and expiry rules side by side, with sources, and the [metrics catalogue](/metrics/?family=ai-consumption) explains each unit in more detail.
