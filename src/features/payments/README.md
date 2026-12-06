# Payments

Tracks what each campaign costs and what each contributor is owed. Money still moves outside LaunchBridge, as the [proposal](../../../ProjectProposal.md) planned (for example by e-Transfer). LaunchBridge keeps the ledger: the agreed pay, its parts, and whether the work was approved and paid.

| Inputs | Outputs | Acceptance criteria |
| --- | --- | --- |
| Builder session, campaign ID, currency, up to five parts with amounts | The pay plan, and a budget: each part per contributor and for every slot, contributor pay, a 10% platform fee, and the total | Only the owner can set pay. Pay is fixed once a contributor is accepted. A fixed-pay campaign rejects quotes. |
| An acceptance inside recruitment's transaction | A reserved payout with a snapshot of the parts, the amount, and the fee | The accepted quote is the pay when the applicant sent one; otherwise the campaign's fixed pay. An unpaid campaign reserves nothing. A failed acceptance reserves nothing. |
| Builder session, payout ID, optional reference | The payout marked paid | Only approved work can be paid. Two simultaneous clicks record one payment. |
| Builder or contributor session | Payouts with status, and paid, owed, and reserved totals per currency | Builders see their campaigns' payouts and fees. Contributors see only their own earnings. |

A payout is `reserved` from acceptance, `due` once delivery approves the work, and `paid` once the builder records the payment. The status is derived from the collaboration, so delivery's review transaction needs no payment code.

Start with [the contract](contract.ts). [`reservePayout`](payouts.ts) runs inside `decideApplication` right after the collaboration opens, so a slot and its pay commit together and a double booking cannot overspend the budget. The [double-booking lab](../recruitment/demo/double-booking.ts) shows what happens to the reserved pay without the campaign lock.

The seed gives `builder-1@example.test` one paid and one owed tester on Receipt Relay. Palette Bench takes quotes instead of fixed pay.
