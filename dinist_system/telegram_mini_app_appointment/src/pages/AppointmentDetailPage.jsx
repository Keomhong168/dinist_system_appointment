import InfoRow from "../components/common/InfoRow";
import PageHeader from "../components/layout/PageHeader";

export default function AppointmentDetailPage({ onBack }) {
  return (
    <main className="patient-dashboard subpage">
      <PageHeader
        title="Appointment Details"
        subtitle="Booking #APT-1024"
        onBack={onBack}
      />
      <section className="card detail-hero">
        <span className="status-pill">
          <i /> Confirmed
        </span>
        <h2>Dental Cleaning</h2>
        <p>Routine cleaning and oral health check</p>
      </section>
      <section className="card details-list">
        <InfoRow icon="calendar" label="Date" value="Friday, October 16" />
        <InfoRow icon="clock" label="Time" value="10:30 AM • 45 minutes" />
        <InfoRow icon="user" label="Dentist" value="Dr. Sokha Lim" />
        <InfoRow
          icon="tooth"
          label="Location"
          value="Room 204 • DentalCare Central"
        />
      </section>
      <section className="card note-card">
        <h3>Before your visit</h3>
        <p>
          Please arrive 10 minutes early. Bring your patient card and let us
          know if your medication has changed.
        </p>
      </section>
      <div className="sticky-actions">
        <button className="secondary-button" type="button">
          Cancel Visit
        </button>
        <button className="primary-button" type="button">
          Reschedule
        </button>
      </div>
    </main>
  );
}
