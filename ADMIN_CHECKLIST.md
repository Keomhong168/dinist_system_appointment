# Admin development checklist

A check means implementation or the named automated check is present. Unchecked items require additional work or external verification. See PROJECT_STATUS.md for the environment, test evidence and rollout limitations.

### Evidence and limits

- Browser interactions, layout, language quality, printing and keyboard behavior still require live verification. Component tests cover generated markup only.
- Breaks use split shifts or a dated closure. Operating hours are displayed as clinic information. Weekly shifts and dated closures control availability.
- Telegram processing uses the scheduled database outbox. Delivery is tested with simulated Telegram responses. Khmer messages require a configured Khmer template.
- Reports use posted payments for revenue. Finance amounts use USD. Additional invoice items use the primary service commission rate.
- Concurrent MySQL bookings and retried submissions require further testing. The UI disables repeat submission while saving and the server rejects repeated state transitions.

## ADM-01 — System audit and preparation

**Objective:** Understand the existing system and establish a reliable development baseline.

### Environment

- [ ] Check Docker containers.
- [x] Verify Laravel environment.
- [ ] Verify MySQL connection.
- [x] Check migration status.
- [x] Review existing database relationships.
- [x] Verify existing demo seeders.
- [x] Review uncommitted changes.

### Source code

- [x] Review controllers.
- [x] Review business services.
- [x] Review API routes.
- [x] Review existing admin components.
- [x] Identify duplicate functionality.
- [x] Identify unused school management code.
- [x] Identify incomplete features.

### Testing

- [x] Run Laravel tests.
- [x] Run JavaScript tests.
- [x] Run admin build.
- [x] Run existing Mini App build for regression verification.
- [x] Document existing failures.

**Completion criteria:** We understand what exists, what works and what needs development.

---

## ADM-02 — Authentication and authorization

**Objective:** Ensure staff can securely access only their authorized features.

- [x] Login.
- [x] Logout.
- [x] Session handling.
- [x] Invalid credential handling.
- [x] Disabled account restrictions.
- [x] Super Admin permissions.
- [x] Receptionist permissions.
- [x] Dentist permissions.
- [x] Individual staff permission overrides.
- [x] Backend route authorization.
- [x] Sidebar visibility by permission.
- [x] Protect financial information.
- [x] Test unauthorized requests.

**Completion criteria:** Each account can access only its permitted data and actions.

---

## ADM-03 — Admin layout and design system

**Objective:** Establish reusable UI standards before redesigning individual modules.

### Design system

- [x] Primary and secondary colors.
- [x] Background colors.
- [x] Typography.
- [x] Noto Sans Khmer.
- [x] Spacing standards.
- [x] Border radius.
- [x] Shadows.
- [x] Icon consistency.
- [x] Status colors.

### Reusable components

- [x] Sidebar.
- [x] Top navigation.
- [x] Breadcrumbs.
- [x] Page headers.
- [x] Buttons.
- [x] Form inputs.
- [x] Select dropdowns.
- [x] Date and time pickers.
- [x] Data tables.
- [x] Pagination.
- [x] Search and filters.
- [x] Modals.
- [x] Confirmation dialogs.
- [x] Toast notifications.
- [x] Loading indicators.
- [x] Empty states.
- [x] Error states.

### Responsive layout

- [ ] Desktop.
- [ ] Tablet.
- [ ] Mobile.
- [ ] Keyboard navigation.
- [ ] Khmer and English switching.

**Completion criteria:** All subsequent modules can reuse a consistent interface.

---

## ADM-04 — Clinic settings

**Objective:** Configure the clinic's general operating information.

- [x] Clinic name.
- [x] Clinic logo.
- [x] Phone number.
- [x] Email address.
- [x] Clinic address.
- [x] Timezone.
- [x] Default language.
- [ ] Currency configuration.
- [x] Operating hours.
- [x] Appointment rules.
- [x] Notification preferences.
- [x] Save and update settings.
- [x] Validate configuration changes.

**Completion criteria:** Other modules can consistently use clinic configuration.

---

## ADM-05 — Staff and dentist management

**Objective:** Manage employee accounts and dentist information.

- [x] Staff list.
- [x] Register employee.
- [x] View employee details.
- [x] Edit employee information.
- [x] Assign role.
- [x] Assign custom permissions.
- [x] Activate or deactivate account.
- [x] Reset password.
- [x] Dentist information.
- [x] Dentist specialization.
- [x] Search and filter.
- [x] Pagination.
- [x] Prevent invalid account changes.

**Completion criteria:** Administrators can manage staff and make dentists available for appointments.

---

## ADM-06 — Dental service management

**Objective:** Define services available for booking and treatment.

- [x] Service list.
- [x] Create service.
- [x] Edit service.
- [x] Service details.
- [x] Service categories.
- [x] Service description.
- [x] Treatment duration.
- [x] Service price.
- [x] Eligible dentists.
- [x] Activate or deactivate service.
- [x] Search and filter.
- [x] Preserve historical treatment and invoice information.

**Completion criteria:** Active services have valid prices and durations and can be used for appointments.

---

## ADM-07 — Working schedules

**Objective:** Manage dentist availability.

- [x] Weekly working schedules.
- [x] Working days.
- [x] Start and end times.
- [x] Break times.
- [x] Dentist leave.
- [x] Clinic holidays.
- [x] Unavailable time slots.
- [x] Schedule conflict validation.
- [x] Service duration calculations.
- [x] Available appointment slots.
- [x] Double-booking prevention.

**Completion criteria:** The system calculates valid appointment slots according to clinic and dentist availability.

---

## ADM-08 — Patient management

**Objective:** Manage patient registration and patient information.

### Patient registration

- [x] Generate patient ID.
- [x] Full name.
- [x] Gender.
- [x] Date of birth.
- [x] Phone number.
- [x] Address.
- [x] Profile photo.
- [x] Relevant medical information.
- [x] Duplicate patient detection.

### Patient management

- [x] Patient list.
- [x] Search and filter.
- [x] View patient profile.
- [x] Update patient information.
- [x] Appointment history.
- [x] Treatment history.
- [x] Invoice history.
- [x] Outstanding balance.
- [x] Generate Telegram access code.
- [x] Regenerate expired access code.
- [x] Telegram connection status.

**Completion criteria:** Staff can register a patient and access their authorized records from one location.

---

## ADM-09 — Appointment management

**Priority: Highest business priority**

### Diagram 2 — Proposed appointment workflow

```mermaid
flowchart TD
    A[Create Appointment] --> B[Pending]
    B --> C{Staff Decision}
    C -->|Approve| D[Confirmed]
    C -->|Reject| E[Rejected]
    D --> F[Checked In]
    F --> G[In Treatment]
    G --> H[Completed]
    D --> I[Cancelled]
    D --> J[No Show]
    D --> K[Reschedule Request]
    K --> C
```

The diagram is the original proposal. See ADMIN_WORKFLOW.md for the implemented transitions and timestamps.

### Appointment features

- [x] Appointment list.
- [x] Calendar view.
- [x] Daily appointments.
- [x] Create appointment.
- [x] Select patient.
- [x] Select dental service.
- [x] Select dentist.
- [x] Select available date.
- [x] Select available time.
- [x] Calculate end time automatically.
- [x] Prevent double booking.
- [x] Appointment details.
- [x] Confirm appointment.
- [x] Reject appointment.
- [x] Reschedule appointment.
- [x] Cancel appointment.
- [x] Patient check-in.
- [x] Mark no-show.
- [x] Complete appointment.
- [x] Appointment history.
- [x] Notification integration.

**Completion criteria:** Staff can manage the complete appointment lifecycle without scheduling conflicts.

---

## ADM-10 — Treatment management

**Objective:** Allow dentists to record treatment information.

- [x] Today's assigned patients.
- [x] View patient information.
- [x] View previous treatment history.
- [x] Record examination details.
- [x] Record diagnosis.
- [x] Record treatment performed.
- [x] Select dental services.
- [x] Record treatment notes.
- [x] Record treatment costs.
- [x] Schedule follow-up appointment.
- [x] Complete treatment.
- [x] Connect treatment to invoice.
- [x] Restrict access to authorized staff.

**Completion criteria:** Treatment records are connected to the correct patient, dentist and appointment.

---

## ADM-11 — Invoice and payment management

**Objective:** Manage billing and patient payments.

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

### Invoice

- [x] Invoice list.
- [x] Generate invoice number.
- [x] Select patient.
- [x] Link treatment.
- [x] Invoice items.
- [x] Quantity and unit price.
- [x] Discount.
- [x] Calculate total.
- [x] Calculate remaining balance.
- [x] View invoice.
- [x] Print invoice.
- [x] Invoice status.

### Payment

- [x] Record payment.
- [x] Cash payment.
- [x] Bank transfer.
- [x] Partial payment.
- [x] Full payment.
- [x] Payment history.
- [x] Generate receipt.
- [x] Prevent unintended overpayment.
- [x] Verify financial permissions.

**Completion criteria:** Invoice totals, payment history and patient balances remain consistent.

---

## ADM-12 — Inventory management

- [x] Inventory item list.
- [x] Add inventory item.
- [x] Edit inventory item.
- [x] Item categories.
- [x] Measurement units.
- [x] Stock in.
- [x] Stock out.
- [x] Current quantity.
- [x] Minimum stock level.
- [x] Low-stock alerts.
- [x] Stock movement history.
- [x] Prevent invalid stock quantities.

**Completion criteria:** Staff can track dental supplies and stock movements.

---

## ADM-13 — Telegram notifications

This phase covers the Admin side of Telegram integration. Patient UI development remains deferred.

- [x] Telegram Bot configuration.
- [ ] Test bot connection.
- [x] Appointment confirmation notification.
- [x] Appointment rejection notification.
- [x] Reschedule notification.
- [x] Cancellation notification.
- [x] Appointment reminders.
- [x] Notification templates.
- [x] Khmer and English messages.
- [x] Notification logs.
- [x] Failed notification retry.
- [x] Queue processing.
- [x] Scheduled notification processing.

---

## ADM-14 — Reports

- [x] Daily appointment report.
- [x] Monthly appointment report.
- [x] Appointment status report.
- [x] Patient registration report.
- [x] Treatment report.
- [x] Revenue report.
- [x] Payment report.
- [x] Outstanding balance report.
- [x] Inventory report.
- [x] Date range filters.
- [ ] Print and export options.
- [x] Report permission restrictions.

---

## ADM-15 — Dashboard

The dashboard uses the live summary endpoint. Cross-device verification is pending.

### Dashboard content

- [x] Today's appointments.
- [x] Quick appointment actions.
- [x] Pending appointment requests.
- [x] Total patients.
- [x] Today's completed appointments.
- [x] Upcoming appointments.
- [x] Today's revenue.
- [x] Outstanding balances.
- [x] Appointment chart.
- [x] Revenue chart.
- [x] Low-stock alerts.
- [x] Recent activities.
- [x] Date filters.
- [x] Role-based dashboard information.

**Completion criteria:** Every dashboard figure comes from verified database records and respects staff permissions.

---

## ADM-16 — Final Admin testing and optimization

- [x] Functional testing.
- [x] Permission testing.
- [x] Database integrity testing.
- [x] Business workflow testing.
- [x] Input validation.
- [ ] Duplicate submission prevention.
- [ ] Concurrent booking testing.
- [ ] Khmer translation review.
- [ ] English translation review.
- [ ] Responsive testing.
- [ ] Accessibility testing.
- [ ] Performance review.
- [x] Remove obsolete code.
- [x] Run complete automated tests.
- [x] Production build verification.
- [x] Update technical documentation.

---
