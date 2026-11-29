---
title: "Microsoft’s new Copilot pricing: what buyers should check before 2027"
description: "Copilot is moving to a two-layer model: a per-user licence for everyday AI and Copilot Credits for everything heavier. Here is what changes, when, and the five settings I would review before renewal."
pubDate: 2026-11-29
track: ai
tags: [Microsoft, Copilot, usage-based billing, renewals]
related:
  changes:
    - 2026-09-25-microsoft-copilot-everyday-advanced-ai
    - 2026-12-01-microsoft-copilot-no-base-subscription
    - 2027-01-01-microsoft-copilot-business-ubb-default
  offers: [microsoft-365-copilot, microsoft-365-copilot-business]
  metrics: [microsoft-copilot-credit, microsoft-per-user-subscription]
sources:
  - https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/evolution-of-the-copilot-pricing-model/4559416
  - https://mc.merill.net/message/MC1479276
  - https://learn.microsoft.com/en-us/partner-center/announcements/2026-october
  - https://learn.microsoft.com/en-us/partner-center/announcements/2026-november
  - https://azure.microsoft.com/en-us/pricing/details/copilot-studio/
  - https://www.microsoft.com/en-us/microsoft-365/copilot/enterprise
---

For two years, Microsoft 365 Copilot was easy to budget: a price per user per month, signed for a year. That simplicity is going away. Three announcements published between September and November 2026 change how Copilot is bought and billed, and most of the impact will show up at your next renewal rather than on the day of the announcement.

## Two layers instead of one

On September 25, 2026, Microsoft described a split between **everyday AI** and **advanced AI**.

- Everyday AI stays inside the Copilot user subscription licence, priced per user per month. Microsoft says this includes model selection, and that usage is subject to fair-use limits that most people should never reach.
- Advanced AI — long-running agents, Cowork, Code, Autopilot, new experiences in SharePoint and frontier models — runs on **usage-based billing in Copilot Credits**.

Two details matter more than the headline. First, the per-user licence is still required to use the credit-billed features: credits come on top, they do not replace the licence. Second, for enterprise tenants, usage-based billing stays off until an administrator creates a spending policy. Nothing is billed before that.

The list price of the licence itself does not change with this announcement: Microsoft 365 Copilot is shown at $30 per user per month on an annual commitment paid yearly, or $31.50 paid monthly.

## No base subscription needed from December 1

The second change is about how Copilot is sold. From December 1, 2026, new Microsoft 365 Copilot and Copilot Business offers can be bought without a qualifying Microsoft 365 base subscription, at the same price as today. The current offers were renamed “(add-on)” in October and reach end of sale in the CSP channel on December 1; existing customers can keep renewing them.

For buyers, this opens a door that was closed: licensing Copilot for people who are not on a Microsoft 365 suite. It also means new product identifiers, so quotes and renewal paths for add-on subscriptions deserve a second look.

## The default that deserves your attention

The third change is the one I would put on every SMB checklist. For **new Copilot Business purchases through CSP**, Microsoft will switch usage-based billing **on by default**, with pay-as-you-go as the default billing method and a **default spending limit of 4,000 Copilot Credits per user per month**. Administrators can change that limit.

The rollout was first planned for December 1, 2026. On November 3, Microsoft moved it to its fiscal Q3, which runs from January to March 2027.

To size that default: at the published pay-as-you-go rate for Copilot Credits in Copilot Studio, $0.01 per credit, 4,000 credits represent up to **$40 per user per month** — more than the licence itself. Not every user will consume that much, and the rate that applies to your agreement may differ, but the order of magnitude explains why the setting matters.

## Five things I would review before renewing

1. **Who can consume credits.** Spending policies are set per tenant and per group, with user-level caps inside groups. Decide which groups get access to advanced AI before it is switched on, not after the first invoice.
2. **The default limit.** If you buy Copilot Business through a partner, check whether the 4,000-credit default applies to your tenant and lower it to a level you can defend.
3. **What users see at the limit.** Microsoft lets you choose between a warning, a request flow or no prompt at all. A request flow keeps spending visible to the people who own the budget.
4. **Reporting.** Ask for consumption by scenario and by user. Credits that cannot be traced back to a use case are hard to justify at renewal.
5. **Price protection.** With part of the spend becoming variable, a cap on unit-price increases matters as much as the per-user price.

## How to estimate it

You can model these choices in the [AI Cost Simulator](/simulators/ai?vendor=microsoft-365-copilot): it compares per-user licences, prepaid credits, pay-as-you-go and a hybrid model side by side. Microsoft does not publish how many credits each advanced task consumes, so that one value has to come from your own usage reports or pilot.

The underlying changes, with every source, are in the tracker:
[the everyday / advanced split](/changes/2026-09-25-microsoft-copilot-everyday-advanced-ai/),
[purchases without a base subscription](/changes/2026-12-01-microsoft-copilot-no-base-subscription/) and
[the Copilot Business default](/changes/2027-01-01-microsoft-copilot-business-ubb-default/).
