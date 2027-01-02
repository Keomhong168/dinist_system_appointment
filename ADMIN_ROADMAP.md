# Digital Dental Clinic — Admin Development Master Plan

We will focus on completing the **Admin Management System first**, then move to the Telegram Mini App.

I have reviewed the existing Laravel routes, admin JavaScript files, business services and project status. We will extend the existing implementation and preserve working functionality.

Use ADMIN_CHECKLIST.md for individual items and PROJECT_STATUS.md for verification evidence. The ADM numbers supersede earlier phase numbers. The 16 admin phases were authorized together on 2027-01-02.

---

# 1. Project development strategy

| Stage | Scope | Status |
|---|---|---|
| Stage 1 | Admin planning and requirements | Baseline recorded |
| Stage 2 | Admin development | Implementation pass finished |
| Stage 3 | Admin testing and stabilization | In progress |
| Stage 4 | Telegram Mini App development | ⏸️ Deferred |
| Stage 5 | End-to-end integration | ⬜ Pending |
| Stage 6 | Production deployment | ⬜ Pending |

Existing features will be marked complete after verification.

## Diagram 1 — Development roadmap

```mermaid
flowchart TD
    A[01. System Audit] --> B[02. Authentication and Permissions]
    B --> C[03. Admin Layout and Design System]
    C --> D[04. Clinic Settings]
    D --> E[05. Staff and Dentists]
    E --> F[06. Dental Services]
    F --> G[07. Working Schedules]
    G --> H[08. Patient Management]
    H --> I[09. Appointment Management]
    I --> J[10. Treatment Management]
    J --> K[11. Invoice and Payment]
    K --> L[12. Inventory]
    L --> M[13. Notifications]
    M --> N[14. Reports]
    N --> O[15. Dashboard]
    O --> P[16. Testing and Optimization]
    P --> Q[Telegram Mini App]
```

---

# 2. Proposed Admin navigation structure

This is the proposed sidebar organization for your review.

| Menu | Submenu |
|---|---|
| **Dashboard** | Overview |
| **Appointments** | All Appointments, Calendar, Pending Requests |
| **Patients** | Patient List, Patient Registration |
| **Treatments** | Treatment Records, Treatment History |
| **Finance** | Invoices, Payments, Outstanding Balances |
| **Dental Services** | Service List, Service Categories |
| **Staff Management** | Employees, Dentists, Working Schedules |
| **Inventory** | Products, Stock In, Stock Out, Low Stock |
| **Notifications** | Telegram Notifications, Delivery Logs |
| **Reports** | Appointments, Revenue, Patients, Inventory |
| **Settings** | Clinic Settings, Permissions, Telegram Bot |
| **Account** | My Profile, Change Password, Logout |

We can add, remove or reorganize menus when reviewing each module.

---

# 3. System roles and permissions

Proposed default permissions, subject to your workflow decisions.

| Feature | Super Admin | Receptionist | Dentist |
|---|:---:|:---:|:---:|
| Dashboard | Full | Limited | Limited |
| Appointments | Full | Manage | Assigned |
| Patients | Full | Manage | Assigned |
| Treatment records | Full | Limited | Manage |
| Invoices | Full | Manage | Restricted |
| Payments | Full | Manage | Restricted |
| Dental services | Full | View | View |
| Working schedules | Full | View | Own |
| Staff management | Full | — | — |
| Inventory | Full | Limited | Limited |
| Financial reports | Full | Restricted | — |
| Clinic settings | Full | — | — |
| Permissions | Full | — | — |

We will preserve the existing configurable permission system and review whether additional record-level restrictions are required.

---

# 6. Technical file structure

These are the main existing files we will work with.

| File | Responsibility |
| --- | --- |
| `resources/views/admin.blade.php` | Admin HTML structure |
| `resources/css/admin.css` | Admin styling |
| `resources/js/admin.js` | Main admin application |
| `resources/js/admin-sidebar.js` | Sidebar navigation |
| `resources/js/admin-clinic.js` | Clinic functionality |
| `resources/js/admin-employees.js` | Employee management |
| `resources/js/admin-i18n.js` | Admin translations |
| `resources/js/admin-data.js` | Admin data handling |
| `app/ClinicCatalog.php` | Module definitions |
| `app/ClinicOperations.php` | Clinic business operations |
| `app/AppointmentWorkflow.php` | Appointment business rules |
| `app/ClinicSettings.php` | Clinic settings and permissions |
| `app/Http/Middleware/ClinicAccess.php` | Access control |
| `routes/web.php` | Application routes |
| `database/migrations/` | Database schema |
| `tests/Feature/` | Laravel feature tests |
| `tests/Unit/` | Unit and JavaScript tests |

All paths above are relative to `dinist_system/`.

---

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

# 8. Project tracking documents

I recommend maintaining the following documents directly in your project so future Codex sessions can continue development without losing context.

| Document | Purpose |
|---|---|
| `AGENTS.md` | Permanent development instructions |
| `PROJECT_STATUS.md` | Current progress |
| `ADMIN_ROADMAP.md` | Complete development roadmap |
| `ADMIN_CHECKLIST.md` | Detailed task tracking |
| `ADMIN_WORKFLOW.md` | Approved business workflows |
| `ADMIN_ROUTES.md` | Existing and proposed routes |
| `ADMIN_UI_GUIDELINES.md` | Approved UI standards |

We will update these documents as requirements change.

---

# 9. Current progress tracker

| ID | Module | Review status |
|---|---|---|
| ADM-01 | System audit | SQLite passed, Docker blocked |
| ADM-02 | Authentication | Role and assignment tests passed. Review existing grants |
| ADM-03 | Layout and design system | Reuse implemented. Device checks open |
| ADM-04 | Clinic settings | Configuration extended. USD only |
| ADM-05 | Staff and dentists | Specialization and account checks implemented |
| ADM-06 | Dental services | Service descriptions and eligibility implemented |
| ADM-07 | Working schedules | Slot and closure tests passed |
| ADM-08 | Patients | Profile links implemented. Browser check open |
| ADM-09 | Appointments | Lifecycle tests passed. MySQL race test open |
| ADM-10 | Treatments | Treatment fields and follow-up implemented |
| ADM-11 | Invoices and payments | Itemized invoices tested. Print check open |
| ADM-12 | Inventory | Movement and reversal tests passed |
| ADM-13 | Notifications | Outbox and templates implemented. Live bot pending |
| ADM-14 | Reports | Six reports implemented. Print and export review open |
| ADM-15 | Dashboard | Live totals implemented. Device checks open |
| ADM-16 | Final testing | Automated suite passed. Manual acceptance open |

These statuses track our new review process. Several modules already have existing implementations.

---
