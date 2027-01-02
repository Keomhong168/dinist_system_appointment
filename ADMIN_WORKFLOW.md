# Clinic workflows

## Implemented rules

1. Register a patient or open a profile. Choose an appointment or access code. A dentist sees patients linked to assigned, non-declined and non-cancelled appointments.
2. Add shifts and use separate shifts around recurring breaks. Schedule exceptions take a date, start, end and reason. Leave the dentist blank for a clinic holiday. Active eligibility links limit a service to the listed dentists. With no active links any active dentist is eligible.
3. Choose the patient, dentist, service and available time. Staff review bookings. Approval rechecks the slot. A declined change keeps the original visit.
4. Check in once on the clinic date. Arrival and treatment start use checked_in_at and started_at while status remains confirmed to reserve the slot. A missed visit can become no_show after its end. Receptionists cannot start or complete treatment.
5. The dentist starts treatment, records findings, procedure and notes, and optionally sets a follow-up date. Completion creates a treatment and invoice in one transaction. Use Book follow-up in treatment history to request a new slot.
6. The primary charge and optional extra items share one dentist and commission rate. Each amount is quantity times unit price. Discounts apply to the invoice. Balances exclude reversed payments. A blank payment reference in supported browsers gets a DINIST reference scoped to the open form to prevent accidental retries. Record payments until the balance reaches zero. Use the payment row to print a receipt.
7. Telegram messages use the clinic language with the base template as fallback. The existing scheduler processes the database outbox. Real sends require a configured test bot. The Postman visit sequence must pause until the scheduled clinic date before check-in.

### Diagram 2 — Appointment workflow

```mermaid
flowchart TD
    A[Create Appointment] --> B[Pending]
    B --> C{Staff Decision}
    C -->|Approve| D[Confirmed]
    C -->|Reject| E[Declined]
    D --> F[Checked In]
    F --> G[In Treatment]
    G --> H[Completed]
    D --> L[Cancellation request]
    L -->|Approved| I[Cancelled]
    L -->|Declined| D
    D --> J[No Show]
    D --> K[Reschedule Request]
    K -->|Approved or declined| D
```

The approved reschedule updates the slot. A declined reschedule keeps the original date and time.

### Diagram 3 — Financial workflow

```mermaid
flowchart TD
    A[Completed Treatment] --> B[Create Invoice]
    B --> C[Calculate Total]
    C --> D[Unpaid]
    D --> E[Record Payment]
    E --> F{Remaining Balance}
    F -->|Greater than zero| G[Partially Paid]
    G --> E
    F -->|Zero| H[Paid]
    H --> I[Payment Receipt]
```

# 7. Development process for every module

To make development faster and easier to review, we will follow the same process for each module.

## Diagram 4 — Development process for every module

```mermaid
flowchart TD
    A[Review Existing Code] --> B[Define Requirements]
    B --> C[Review Business Workflow]
    C --> D[Review Database and Routes]
    D --> E[Propose UI and Technical Changes]
    E --> F{Your Approval}
    F -->|Changes requested| C
    F -->|Approved| G[Implementation]
    G --> H[Automated and Manual Testing]
    H --> I{Tests Passed}
    I -->|No| G
    I -->|Yes| J[Update Documentation]
    J --> K[Next Module]
```

### Definition of Done

Every module must satisfy the following checklist before being marked complete.

- [ ] Business workflow approved.
- [ ] Database structure verified.
- [ ] Backend functionality implemented.
- [ ] Frontend functionality implemented.
- [ ] Real database integration working.
- [ ] Permissions enforced.
- [ ] Khmer and English supported.
- [ ] Loading, empty, error and success states.
- [ ] Responsive UI verified.
- [ ] Automated tests passed.
- [ ] Existing functionality preserved.
- [ ] Documentation updated.

---
