# 5. Technical route map

I checked the existing routes in `dinist_system/routes/web.php`.

We will reuse these routes wherever appropriate.

| Method | Existing route | Purpose |
| --- | --- | --- |
| GET | `/login` | Login screen |
| POST | `/login` | Authenticate staff |
| POST | `/logout` | Logout |
| GET | `/admin` | Admin application |
| GET | `/admin/clinic/bootstrap` | Initial admin data |
| GET | `/admin/clinic/summary` | Dashboard statistics |
| GET | `/admin/clinic/modules/{module}` | List module records |
| POST | `/admin/clinic/modules/{module}` | Create record |
| PUT | `/admin/clinic/modules/{module}/{record}` | Update record |
| POST | `/admin/clinic/modules/{module}/{record}/actions` | Module actions |
| Resource | `/admin/employees` | Employee management |
| GET | `/admin/appointments` | Appointment list |
| POST | `/admin/appointments` | Create appointment |
| POST | `/admin/appointments/{appointment}/decision` | Appointment decision |
| POST | `/admin/appointments/{appointment}/complete` | Complete appointment |
| POST | `/admin/appointments/{appointment}/requests` | Appointment changes |
| GET | `/admin/notification-logs` | Notification history |
| POST | `/admin/notification-logs/{notification}/retry` | Retry notification |
| POST | `/admin/clinic/configure-bot` | Configure Telegram |
| POST | `/admin/clinic/test-bot` | Test Telegram |

## Implemented extensions

| Method | Route | Purpose |
|---|---|---|
| GET | `/admin/appointments/availability` | Select doctor_id, service_id and appointment_date. Include appointment_id only for the visit being moved. |
| POST | `/admin/appointments/{appointment}/check-in` | Record arrival once on the clinic date |
| POST | `/admin/appointments/{appointment}/start` | Start a checked-in visit linked to a patient and service |
| POST | `/admin/appointments/{appointment}/no-show` | Mark an unattended visit after its scheduled end |
| GET | `/admin/clinic/patient-photo/{patient}` | Assigned patient photo |
| GET | `/admin/notification-logs/{notification}/attempts` | Delivery attempt history |

The existing module endpoints handle service-dentists and closures. For read-only reports use GET /admin/clinic/modules/{module} with from, to and period=day or month. The balance report lists active invoices issued within the range with their current balances.

| Report | Scope |
|---|---|
| visit-report | Appointments by date and status |
| registration-report | Patients by registration date and status |
| treatment-report | Active treatments by dentist |
| payment-report | Posted payments by method |
| balance-report | Current positive balances |
| stock-report | Posted movements by material and type |

## Verified staff route inventory

Generated from Laravel route:list on 2027-01-02.

| Method | URI | Handler |
|---|---|---|
| GET | `/admin` | ViewController |
| GET | `/admin/appointments` | AppointmentController@index |
| POST | `/admin/appointments` | AppointmentController@store |
| GET | `/admin/appointments/availability` | AppointmentController@availability |
| POST | `/admin/appointments/{appointment}/check-in` | AppointmentController@checkIn |
| POST | `/admin/appointments/{appointment}/complete` | AppointmentController@complete |
| POST | `/admin/appointments/{appointment}/decision` | AppointmentController@decide |
| POST | `/admin/appointments/{appointment}/no-show` | AppointmentController@noShow |
| POST | `/admin/appointments/{appointment}/requests` | AppointmentController@requestChange |
| POST | `/admin/appointments/{appointment}/start` | AppointmentController@start |
| GET | `/admin/clinic/bootstrap` | ClinicModuleController@bootstrap |
| POST | `/admin/clinic/configure-bot` | ClinicModuleController@configureBot |
| GET | `/admin/clinic/modules/{module}` | ClinicModuleController@index |
| POST | `/admin/clinic/modules/{module}` | ClinicModuleController@store |
| PUT | `/admin/clinic/modules/{module}/{record}` | ClinicModuleController@update |
| POST | `/admin/clinic/modules/{module}/{record}/actions` | ClinicModuleController@action |
| GET | `/admin/clinic/patient-photo/{patient}` | ClinicModuleController@photo |
| GET | `/admin/clinic/summary` | ClinicModuleController@summary |
| POST | `/admin/clinic/test-bot` | ClinicModuleController@testBot |
| GET | `/admin/employees` | EmployeeController@index |
| POST | `/admin/employees` | EmployeeController@store |
| GET | `/admin/employees/{employee}` | EmployeeController@show |
| PUT / PATCH | `/admin/employees/{employee}` | EmployeeController@update |
| DELETE | `/admin/employees/{employee}` | EmployeeController@destroy |
| GET | `/admin/notification-logs` | AppointmentController@logs |
| GET | `/admin/notification-logs/{notification}/attempts` | AppointmentController@attempts |
| POST | `/admin/notification-logs/{notification}/retry` | AppointmentController@retry |
| GET | `/login` | SessionController@create |
| POST | `/login` | SessionController@store |
| POST | `/logout` | SessionController@destroy |
