---
title: "Per-core licensing in 2026: the minimums that change the bill"
description: "Windows Server, SQL Server, Oracle and VMware all license cores, but each with its own minimums, packs and factors. Four worked examples from published prices and rules."
pubDate: 2026-11-29
track: software
tags: [per-core licensing, virtualization, Windows Server, SQL Server, Oracle, VMware]
related:
  metrics:
    - microsoft-per-core-windows-server
    - microsoft-sql-per-core
    - oracle-processor
    - broadcom-per-core
    - core
  offers: [windows-server-2025, sql-server-2022, oracle-database-enterprise-edition, vmware-cloud-foundation]
  changes: [2023-12-11-broadcom-vmware-subscription-only]
sources:
  - https://www.microsoft.com/licensing/terms/productoffering/WindowsServerStandardDatacenterEssentials/EAEAS
  - https://www.microsoft.com/en-us/windows-server/pricing
  - https://www.microsoft.com/licensing/terms/productoffering/SQLServer/EAEAS
  - https://www.microsoft.com/en-us/sql-server/sql-server-2022-pricing
  - https://www.oracle.com/a/ocom/docs/corporate/pricing/technology-price-list-070617.pdf
  - https://knowledge.broadcom.com/external/article/313548/counting-cores-for-vmware-cloud-foundati.html
---

“Per core” sounds like the simplest metric there is: count the cores, multiply by a price. In practice, the number on the invoice is set less by your cores than by the rules around them — minimums per processor, minimums per server, pack sizes and, at Oracle, a factor applied to every core. Here are four examples built only from published prices and licensing terms.

## 1. Windows Server: when Datacenter becomes cheaper

Windows Server 2025 Standard and Datacenter are licensed on every physical core of the host, with **at least 8 core licences per processor and 16 per server**, sold in 16-core packs. The suggested prices are $1,176 for 16 Standard core licences and $6,771 for Datacenter.

The difference is virtualisation. A fully licensed host covers two virtual machines with Standard; to run more, you license the same cores again for each additional pair. Datacenter allows unlimited virtual machines.

Take two hosts, each with two 8-core processors and six virtual machines:

- **Standard:** 16 core licences per host, licensed three times for six VMs → 6 packs → **$7,056**.
- **Datacenter:** one 16-core pack per host → 2 packs → **$13,542**.

Standard wins here. On a 16-core host, the crossover comes at **11 virtual machines**: six Standard packs ($7,056) then cost more than one Datacenter pack ($6,771).

## 2. SQL Server: license the host or the VMs?

SQL Server per-core licences come in 2-core packs, with **a minimum of 4 core licences per physical processor** — and, when you license virtual machines individually, **4 per virtual machine**. A container counts as a virtual machine. Enterprise edition lists at $15,123 per 2-core pack.

Two hosts with two 12-core processors each, running five 4-vCPU virtual machines per host:

- **License the hosts:** 48 cores → 24 packs → **$362,952**.
- **License each VM:** 10 VMs × 4 cores → 20 packs → **$302,460**.

The answer flips as soon as virtual machines become denser or larger. The minimum per VM also means a 2-vCPU machine costs the same as a 4-vCPU one.

## 3. Oracle: the core factor and the rounding

Oracle’s Processor metric multiplies the total number of cores by a **core processor licensing factor** from Oracle’s Core Factor Table, then rounds up. Oracle’s own price list gives the example of 6 cores with a factor of 0.25: 1.5, rounded up to **2 Processor licences**. Processors not listed in the table use a factor of 1.

At $47,500 per Processor licence for Database Enterprise Edition, plus $10,450 a year for support, the rounding alone is worth checking: cores are aggregated across the server before the factor is applied, and every fraction becomes a full licence.

## 4. VMware: 16 cores per CPU

VMware Cloud Foundation and vSphere Foundation are now sold as subscriptions per physical core, and Broadcom’s documentation states that **at least 16 cores must be licensed per CPU**, even when a processor has fewer. A host with two 8-core CPUs is therefore licensed as 32 cores.

Third parties have also reported a minimum quantity per order. I did not find it in Broadcom’s published documentation when writing this, so if a quote applies one, I would ask for the clause in writing.

## What I take from these examples

- Count licences the way the vendor counts them, not the way your inventory tool shows cores.
- Model both options — whole host and per VM — before every hardware refresh.
- Re-check after consolidation: fewer, larger hosts can lower the bill, or raise it if minimums no longer bite.

All four cases can be reproduced, with your own numbers, in the [core-based licensing module](/simulators/software?preset=ws-standard#cores) of the Software Cost Simulator. The rules behind each metric are detailed in the [metrics catalogue](/metrics/core/).
