export default function DateTimeDisplay({ currentTime }) {
  const options = {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };

  const formatted = currentTime.toLocaleDateString("en-US", options);

  return (
    <div className="date-time-display">
      <h3>📅 Date & Time</h3>
      <div className="datetime-content">
        <p className="day-name">{currentTime.toLocaleDateString("en-US", { weekday: "long" })}</p>
        <p className="full-date">{formatted}</p>
      </div>
    </div>
  );
}
